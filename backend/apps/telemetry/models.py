import uuid
from django.db import models
from apps.ambulances.models import Ambulance
from apps.trips.models import EmergencyTrip


class AmbulanceTelemetry(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    ambulance = models.ForeignKey(
        Ambulance,
        on_delete=models.CASCADE,
        related_name="telemetry_records"
    )

    trip = models.ForeignKey(
        EmergencyTrip,
        on_delete=models.CASCADE,
        related_name="telemetry_records",
        null=True,
        blank=True
    )

    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lng = models.DecimalField(max_digits=9, decimal_places=6)

    speed_kph = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    heading_deg = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)

    recorded_at = models.DateTimeField()
    received_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.ambulance.vehicle_number} - {self.recorded_at}"