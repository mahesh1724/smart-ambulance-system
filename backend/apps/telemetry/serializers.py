from rest_framework import serializers
from .models import AmbulanceTelemetry


class AmbulanceTelemetrySerializer(serializers.ModelSerializer):
    ambulance_number = serializers.CharField(
        source="ambulance.vehicle_number",
        read_only=True,
    )

    class Meta:
        model = AmbulanceTelemetry
        fields = [
            "id",
            "ambulance",
            "ambulance_number",
            "trip",
            "lat",
            "lng",
            "speed_kph",
            "heading_deg",
            "recorded_at",
            "received_at",
        ]

        read_only_fields = [
            "id",
            "received_at",
        ]