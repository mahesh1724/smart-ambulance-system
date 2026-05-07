import uuid
from django.db import models
from django.conf import settings


class TrafficSignal(models.Model):
    MODE_MANUAL = "manual"
    MODE_ASSISTED = "assisted"
    MODE_AUTOMATIC = "automatic"

    CONTROL_MODE_CHOICES = [
        (MODE_MANUAL, "Manual"),
        (MODE_ASSISTED, "Assisted"),
        (MODE_AUTOMATIC, "Automatic"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    junction_name = models.CharField(max_length=160)
    road_label = models.CharField(max_length=160, null=True, blank=True)

    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lng = models.DecimalField(max_digits=9, decimal_places=6)

    police_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_signals"
    )

    control_mode = models.CharField(
        max_length=20,
        choices=CONTROL_MODE_CHOICES,
        default=MODE_MANUAL
    )

    controller_endpoint = models.CharField(max_length=255, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.junction_name