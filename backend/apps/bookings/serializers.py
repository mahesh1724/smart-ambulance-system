from rest_framework import serializers

from .models import AmbulanceBooking


class AmbulanceBookingSerializer(serializers.ModelSerializer):
    patient_code = serializers.CharField(
        source="patient_profile.patient_code",
        read_only=True,
    )
    patient_name = serializers.CharField(
        source="patient_profile.full_name",
        read_only=True,
    )
    patient_phone = serializers.CharField(
        source="patient_profile.phone",
        read_only=True,
    )
    patient_emergency_contact_name = serializers.CharField(
        source="patient_profile.emergency_contact_name",
        read_only=True,
    )
    patient_emergency_contact_phone = serializers.CharField(
        source="patient_profile.emergency_contact_phone",
        read_only=True,
    )

    hospital_code = serializers.CharField(
        source="destination_hospital.hospital_code",
        read_only=True,
    )
    hospital_name = serializers.CharField(
        source="destination_hospital.name",
        read_only=True,
    )
    hospital_address = serializers.CharField(
        source="destination_hospital.address",
        read_only=True,
    )
    hospital_lat = serializers.DecimalField(
        source="destination_hospital.lat",
        max_digits=9,
        decimal_places=6,
        read_only=True,
    )
    hospital_lng = serializers.DecimalField(
        source="destination_hospital.lng",
        max_digits=9,
        decimal_places=6,
        read_only=True,
    )
    hospital_emergency_beds_available = serializers.IntegerField(
        source="destination_hospital.emergency_beds_available",
        read_only=True,
    )

    ambulance_number = serializers.CharField(
        source="ambulance.vehicle_number",
        read_only=True,
    )
    ambulance_type = serializers.CharField(
        source="ambulance.ambulance_type",
        read_only=True,
    )
    ambulance_current_lat = serializers.DecimalField(
        source="ambulance.current_lat",
        max_digits=9,
        decimal_places=6,
        read_only=True,
    )
    ambulance_current_lng = serializers.DecimalField(
        source="ambulance.current_lng",
        max_digits=9,
        decimal_places=6,
        read_only=True,
    )

    driver_name = serializers.CharField(
        source="driver.full_name",
        read_only=True,
    )

    driver_employee_code = serializers.CharField(
        source="driver.employee_code",
        read_only=True,
    )

    driver_phone = serializers.CharField(
        source="driver.phone",
        read_only=True,
    )

    class Meta:
        model = AmbulanceBooking
        fields = [
            "id",
            "booking_code",

            "patient_profile",
            "patient_code",
            "patient_name",
            "patient_phone",
            "patient_emergency_contact_name",
            "patient_emergency_contact_phone",

            "destination_hospital",
            "hospital_code",
            "hospital_name",
            "hospital_address",
            "hospital_lat",
            "hospital_lng",
            "hospital_emergency_beds_available",

            "ambulance",
            "ambulance_number",
            "ambulance_type",
            "ambulance_current_lat",
            "ambulance_current_lng",

            "driver",
"driver_name",
"driver_employee_code",
"driver_phone",

            "emergency_trip",

            "pickup_address",
            "pickup_lat",
            "pickup_lng",

            "ambulance_distance_km",
            "status",

            "requested_at",
            "assigned_at",
            "driver_en_route_at",
            "reached_patient_at",
            "trip_started_at",
            "completed_at",
            "cancelled_at",

            "notes",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "booking_code",
            "ambulance",
            "driver",
            "emergency_trip",
            "ambulance_distance_km",
            "status",
            "requested_at",
            "assigned_at",
            "driver_en_route_at",
            "reached_patient_at",
            "trip_started_at",
            "completed_at",
            "cancelled_at",
            "created_at",
            "updated_at",
        ]


class PublicAmbulanceBookingCreateSerializer(serializers.Serializer):
    patient_profile = serializers.UUIDField()
    destination_hospital = serializers.UUIDField()

    pickup_address = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    pickup_lat = serializers.DecimalField(
        max_digits=10,
        decimal_places=7,
        required=False,
        allow_null=True,
    )
    pickup_lng = serializers.DecimalField(
        max_digits=10,
        decimal_places=7,
        required=False,
        allow_null=True,
    )