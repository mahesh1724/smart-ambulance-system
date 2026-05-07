import uuid
from django.db import models
from django.conf import settings


class Ambulance(models.Model):
    TYPE_ALS = "ALS"
    TYPE_BLS = "BLS"
    TYPE_PTV = "PTV"

    AMBULANCE_TYPE_CHOICES = [
        (TYPE_ALS, "Advanced Life Support"),
        (TYPE_BLS, "Basic Life Support"),
        (TYPE_PTV, "Patient Transport Vehicle"),
    ]

    STATUS_AVAILABLE = "available"
    STATUS_DISPATCHED = "dispatched"
    STATUS_MAINTENANCE = "maintenance"
    STATUS_OFFLINE = "offline"

    STATUS_CHOICES = [
        (STATUS_AVAILABLE, "Available"),
        (STATUS_DISPATCHED, "Dispatched"),
        (STATUS_MAINTENANCE, "Maintenance"),
        (STATUS_OFFLINE, "Offline"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    vehicle_number = models.CharField(max_length=30, unique=True)
    device_id = models.CharField(max_length=64, unique=True, null=True, blank=True)

    driver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_ambulances"
    )

    ambulance_type = models.CharField(
        max_length=20,
        choices=AMBULANCE_TYPE_CHOICES,
        default=TYPE_BLS
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_AVAILABLE
    )

    current_lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    current_lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_ping_at = models.DateTimeField(null=True, blank=True)

    notes = models.TextField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.vehicle_number