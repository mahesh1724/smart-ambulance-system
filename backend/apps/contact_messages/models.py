import uuid
from django.db import models
from django.conf import settings


class ContactMessage(models.Model):
    USER_TYPE_ADMIN = "admin"
    USER_TYPE_DISPATCHER = "dispatcher"
    USER_TYPE_DRIVER = "driver"
    USER_TYPE_HOSPITAL = "hospital"
    USER_TYPE_POLICE = "police"
    USER_TYPE_PUBLIC = "public"
    USER_TYPE_UNKNOWN = "unknown"

    USER_TYPE_CHOICES = [
        (USER_TYPE_ADMIN, "Admin"),
        (USER_TYPE_DISPATCHER, "Dispatcher"),
        (USER_TYPE_DRIVER, "Driver"),
        (USER_TYPE_HOSPITAL, "Hospital"),
        (USER_TYPE_POLICE, "Police"),
        (USER_TYPE_PUBLIC, "Public Patient"),
        (USER_TYPE_UNKNOWN, "Unknown"),
    ]

    STATUS_NEW = "new"
    STATUS_READ = "read"
    STATUS_RESOLVED = "resolved"

    STATUS_CHOICES = [
        (STATUS_NEW, "New"),
        (STATUS_READ, "Read"),
        (STATUS_RESOLVED, "Resolved"),
    ]

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    # For staff users
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="contact_messages",
    )

    # For public patients or manual fallback
    user_type = models.CharField(
        max_length=30,
        choices=USER_TYPE_CHOICES,
        default=USER_TYPE_UNKNOWN,
    )

    user_identifier = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        help_text="Employee ID or Patient ID",
    )

    full_name = models.CharField(
        max_length=160,
        null=True,
        blank=True,
    )

    contact_number = models.CharField(
        max_length=30,
        null=True,
        blank=True,
    )

    subject = models.CharField(
        max_length=180,
        null=True,
        blank=True,
    )

    message = models.TextField()

    lat = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
    )

    lng = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_NEW,
    )

    admin_note = models.TextField(
        null=True,
        blank=True,
    )

    read_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user_type} - {self.user_identifier or self.full_name}"