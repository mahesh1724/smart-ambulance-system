import uuid
from django.db import models


class Hospital(models.Model):
    STATUS_ACTIVE = "active"
    STATUS_FULL = "full"
    STATUS_INACTIVE = "inactive"

    STATUS_CHOICES = [
        (STATUS_ACTIVE, "Active"),
        (STATUS_FULL, "Full"),
        (STATUS_INACTIVE, "Inactive"),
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

    # Public-friendly unique hospital ID
    # Example: HOSP-0001, HOSP-0002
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
        default=STATUS_ACTIVE
    )

    integration_mode = models.CharField(
        max_length=20,
        choices=INTEGRATION_CHOICES,
        default=INTEGRATION_DASHBOARD
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def generate_hospital_code(self):
        """
        Generates public-friendly hospital code like HOSP-0001.
        Safe for normal project usage.
        """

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

    def save(self, *args, **kwargs):
        if not self.hospital_code:
            self.hospital_code = self.generate_hospital_code()

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.hospital_code} - {self.name}" if self.hospital_code else self.name