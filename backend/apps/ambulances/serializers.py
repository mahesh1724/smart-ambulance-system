from rest_framework import serializers
from .models import Ambulance


class AmbulanceSerializer(serializers.ModelSerializer):
    driver_name = serializers.CharField(source="driver.full_name", read_only=True)
    driver_employee_code = serializers.CharField(
        source="driver.employee_code",
        read_only=True,
    )
    driver_phone = serializers.CharField(
        source="driver.phone",
        read_only=True,
    )

    class Meta:
        model = Ambulance
        fields = [
            "id",
            "vehicle_number",
            "device_id",
            "driver",
            "driver_name",
            "driver_employee_code",
            "driver_phone",
            "ambulance_type",
            "status",
            "current_lat",
            "current_lng",
            "last_ping_at",
            "notes",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "driver_name",
            "driver_employee_code",
            "driver_phone",
            "last_ping_at",
            "created_at",
            "updated_at",
        ]


class PublicAmbulanceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Ambulance
        fields = [
            "id",
            "vehicle_number",
            "ambulance_type",
            "status",
            "current_lat",
            "current_lng",
            "last_ping_at",
        ]

        read_only_fields = fields