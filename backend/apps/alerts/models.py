import uuid
from django.db import models
from django.conf import settings
from apps.trips.models import EmergencyTrip
from apps.signals.models import TrafficSignal


class SignalAlert(models.Model):
    PRIORITY_CRITICAL = "critical"
    PRIORITY_HIGH = "high"
    PRIORITY_NORMAL = "normal"

    PRIORITY_CHOICES = [
        (PRIORITY_CRITICAL, "Critical"),
        (PRIORITY_HIGH, "High"),
        (PRIORITY_NORMAL, "Normal"),
    ]

    STATUS_PENDING = "pending"
    STATUS_ACKNOWLEDGED = "acknowledged"
    STATUS_CLEARED = "cleared"
    STATUS_SKIPPED = "skipped"
    STATUS_FAILED = "failed"

    ALERT_STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_ACKNOWLEDGED, "Acknowledged"),
        (STATUS_CLEARED, "Cleared"),
        (STATUS_SKIPPED, "Skipped"),
        (STATUS_FAILED, "Failed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    trip = models.ForeignKey(
        EmergencyTrip,
        on_delete=models.CASCADE,
        related_name="signal_alerts"
    )

    signal = models.ForeignKey(
        TrafficSignal,
        on_delete=models.CASCADE,
        related_name="alerts"
    )

    sent_to_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="signal_alerts"
    )

    eta_seconds = models.IntegerField()

    priority_level = models.CharField(
        max_length=20,
        choices=PRIORITY_CHOICES,
        default=PRIORITY_HIGH
    )

    alert_status = models.CharField(
        max_length=20,
        choices=ALERT_STATUS_CHOICES,
        default=STATUS_PENDING
    )

    sent_at = models.DateTimeField(auto_now_add=True)
    acknowledged_at = models.DateTimeField(null=True, blank=True)
    cleared_at = models.DateTimeField(null=True, blank=True)

    remarks = models.TextField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.signal.junction_name} - {self.alert_status}"