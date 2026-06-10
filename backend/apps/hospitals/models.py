import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


class Hospital(models.Model):
    STATUS_ACTIVE = "active"
    STATUS_FULL = "full"
    STATUS_INACTIVE = "inactive"
    STATUS_ON_HOLD = "on_hold"

    STATUS_CHOICES = [
        (STATUS_ACTIVE, "Active"),
        (STATUS_FULL, "Full"),
        (STATUS_INACTIVE, "Inactive"),
        (STATUS_ON_HOLD, "On Hold"),
    ]

    INTEGRATION_DASHBOARD = "dashboard"
    INTEGRATION_WEBHOOK = "webhook"
    INTEGRATION_FUTURE_HIS = "future_his"

    INTEGRATION_CHOICES = [
        (INTEGRATION_DASHBOARD, "Dashboard"),
        (INTEGRATION_WEBHOOK, "Webhook"),
        (INTEGRATION_FUTURE_HIS, "Future HIS"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    hospital_code = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True,
        editable=False,
    )

    name = models.CharField(max_length=160)
    address = models.TextField()
    contact_phone = models.CharField(max_length=20)
    emergency_contact_name = models.CharField(max_length=120, null=True, blank=True)

    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lng = models.DecimalField(max_digits=9, decimal_places=6)

    trauma_ready = models.BooleanField(default=False)
    emergency_beds_available = models.IntegerField(default=0)

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_ACTIVE,
    )

    integration_mode = models.CharField(
        max_length=20,
        choices=INTEGRATION_CHOICES,
        default=INTEGRATION_DASHBOARD,
    )

    is_on_hold = models.BooleanField(default=False)
    hold_reason = models.TextField(null=True, blank=True)
    hold_started_at = models.DateTimeField(null=True, blank=True)
    hold_ended_at = models.DateTimeField(null=True, blank=True)

    hold_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="hospital_holds_created",
    )

    hold_removed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="hospital_holds_removed",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def generate_hospital_code(self):
        last_hospital = (
            Hospital.objects.exclude(hospital_code__isnull=True)
            .exclude(hospital_code="")
            .order_by("-created_at")
            .first()
        )

        if not last_hospital or not last_hospital.hospital_code:
            next_number = 1
        else:
            try:
                last_number = int(last_hospital.hospital_code.replace("HOSP-", ""))
                next_number = last_number + 1
            except ValueError:
                next_number = Hospital.objects.count() + 1

        return f"HOSP-{next_number:04d}"

    def put_on_hold(self, user=None, reason=""):
        self.is_on_hold = True
        self.status = self.STATUS_ON_HOLD
        self.hold_reason = reason or ""
        self.hold_started_at = timezone.now()
        self.hold_ended_at = None
        self.hold_by = user
        self.hold_removed_by = None

        self.save(
            update_fields=[
                "is_on_hold",
                "status",
                "hold_reason",
                "hold_started_at",
                "hold_ended_at",
                "hold_by",
                "hold_removed_by",
                "updated_at",
            ]
        )

    def remove_hold(self, user=None):
        self.is_on_hold = False
        self.status = self.STATUS_ACTIVE
        self.hold_ended_at = timezone.now()
        self.hold_removed_by = user

        self.save(
            update_fields=[
                "is_on_hold",
                "status",
                "hold_ended_at",
                "hold_removed_by",
                "updated_at",
            ]
        )

    def save(self, *args, **kwargs):
        if not self.hospital_code:
            self.hospital_code = self.generate_hospital_code()

        if self.status == self.STATUS_ON_HOLD:
            self.is_on_hold = True

        if self.is_on_hold:
            self.status = self.STATUS_ON_HOLD

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.hospital_code} - {self.name}" if self.hospital_code else self.name


class HospitalHoldHistory(models.Model):
    ACTION_PUT_ON_HOLD = "put_on_hold"
    ACTION_REMOVE_HOLD = "remove_hold"

    ACTION_CHOICES = [
        (ACTION_PUT_ON_HOLD, "Put On Hold"),
        (ACTION_REMOVE_HOLD, "Remove Hold"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    hospital = models.ForeignKey(
        Hospital,
        on_delete=models.CASCADE,
        related_name="hold_history",
    )

    action = models.CharField(
        max_length=30,
        choices=ACTION_CHOICES,
    )

    reason = models.TextField(null=True, blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="hospital_hold_history_actions",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.hospital.name} - {self.action}"