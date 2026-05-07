from rest_framework import serializers
from .models import SignalAlert


class SignalAlertSerializer(serializers.ModelSerializer):
    signal_name = serializers.CharField(source="signal.junction_name", read_only=True)
    police_name = serializers.CharField(source="sent_to_user.full_name", read_only=True)
    ambulance_number = serializers.CharField(source="trip.ambulance.vehicle_number", read_only=True)
    trip_status = serializers.CharField(source="trip.status", read_only=True)

    class Meta:
        model = SignalAlert
        fields = [
            "id",
            "trip",
            "trip_status",
            "ambulance_number",
            "signal",
            "signal_name",
            "sent_to_user",
            "police_name",
            "eta_seconds",
            "priority_level",
            "alert_status",
            "sent_at",
            "acknowledged_at",
            "cleared_at",
            "remarks",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "sent_at",
            "acknowledged_at",
            "cleared_at",
            "created_at",
        ]