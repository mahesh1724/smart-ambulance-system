from rest_framework import serializers

from apps.public_profiles.models import PublicProfile
from .models import EmergencyTrip, TripRouteSignal


class TripRouteSignalSerializer(serializers.ModelSerializer):
    signal_name = serializers.CharField(
        source="signal.junction_name",
        read_only=True,
    )

    road_label = serializers.CharField(
        source="signal.road_label",
        read_only=True,
    )

    signal_lat = serializers.DecimalField(
        source="signal.lat",
        max_digits=9,
        decimal_places=6,
        read_only=True,
    )

    signal_lng = serializers.DecimalField(
        source="signal.lng",
        max_digits=9,
        decimal_places=6,
        read_only=True,
    )

    police_name = serializers.CharField(
        source="police_user.full_name",
        read_only=True,
    )

    police_employee_code = serializers.CharField(
        source="police_user.employee_code",
        read_only=True,
    )

    signal_status = serializers.SerializerMethodField()

    signal_active = serializers.BooleanField(
        source="signal.is_active",
        read_only=True,
    )

    class Meta:
        model = TripRouteSignal
        fields = [
            "id",
            "trip",
            "signal",
            "signal_name",
            "road_label",
            "signal_lat",
            "signal_lng",
            "police_user",
            "police_name",
            "police_employee_code",
            "signal_status",
            "signal_active",
            "sequence_order",
            "distance_from_pickup_km",
            "status",
            "alert_created",
            "activated_at",
            "cleared_at",
            "crossed_at",
            "created_at",
        ]

    def get_signal_status(self, obj):
        if obj.signal and obj.signal.is_active:
            return "active"

        return "inactive"


class EmergencyTripSerializer(serializers.ModelSerializer):
    ambulance_number = serializers.CharField(
        source="ambulance.vehicle_number",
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

    ambulance_driver_name = serializers.SerializerMethodField()
    ambulance_driver_employee_code = serializers.SerializerMethodField()
    ambulance_driver_phone = serializers.SerializerMethodField()
    ambulance_driver_is_on_duty = serializers.SerializerMethodField()
    ambulance_driver_is_fully_verified = serializers.SerializerMethodField()

    hospital_name = serializers.CharField(
        source="destination_hospital.name",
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

    hospital_status = serializers.CharField(
        source="destination_hospital.status",
        read_only=True,
    )

    created_by_name = serializers.CharField(
        source="created_by_user.full_name",
        read_only=True,
    )

    created_by_employee_code = serializers.CharField(
        source="created_by_user.employee_code",
        read_only=True,
    )

    route_signals = TripRouteSignalSerializer(
        many=True,
        read_only=True,
    )

    # Public patient profile fields.
    # Connected using:
    # EmergencyTrip.patient_reference == PublicProfile.patient_code
    patient_profile_found = serializers.SerializerMethodField()
    patient_profile_id = serializers.SerializerMethodField()
    patient_code = serializers.SerializerMethodField()
    patient_full_name = serializers.SerializerMethodField()
    patient_phone = serializers.SerializerMethodField()
    patient_phone_verified = serializers.SerializerMethodField()
    patient_profile_photo_url = serializers.SerializerMethodField()
    patient_aadhaar_demo_id = serializers.SerializerMethodField()
    patient_address = serializers.SerializerMethodField()
    patient_street = serializers.SerializerMethodField()
    patient_city = serializers.SerializerMethodField()
    patient_district = serializers.SerializerMethodField()
    patient_state = serializers.SerializerMethodField()
    patient_pincode = serializers.SerializerMethodField()

    # These location fields are protected.
    # Only linked hospital staff can see them.
    patient_lat = serializers.SerializerMethodField()
    patient_lng = serializers.SerializerMethodField()
    patient_location_allowed = serializers.SerializerMethodField()

    patient_emergency_contact_name = serializers.SerializerMethodField()
    patient_emergency_contact_phone = serializers.SerializerMethodField()
    patient_profile_completed = serializers.SerializerMethodField()

    class Meta:
        model = EmergencyTrip
        fields = [
            "id",

            "ambulance",
            "ambulance_number",
            "ambulance_current_lat",
            "ambulance_current_lng",
            "ambulance_driver_name",
            "ambulance_driver_employee_code",
            "ambulance_driver_phone",
            "ambulance_driver_is_on_duty",
            "ambulance_driver_is_fully_verified",

            "created_by_user",
            "created_by_name",
            "created_by_employee_code",

            "patient_reference",

            "patient_profile_found",
            "patient_profile_id",
            "patient_code",
            "patient_full_name",
            "patient_phone",
            "patient_phone_verified",
            "patient_profile_photo_url",
            "patient_aadhaar_demo_id",
            "patient_address",
            "patient_street",
            "patient_city",
            "patient_district",
            "patient_state",
            "patient_pincode",
            "patient_lat",
            "patient_lng",
            "patient_location_allowed",
            "patient_emergency_contact_name",
            "patient_emergency_contact_phone",
            "patient_profile_completed",

            "severity",

            "pickup_address",
            "pickup_lat",
            "pickup_lng",

            "destination_hospital",
            "hospital_name",
            "hospital_lat",
            "hospital_lng",
            "hospital_emergency_beds_available",
            "hospital_status",
            "hospital_bed_reserved",

            "route_polyline",
            "route_distance_km",
            "estimated_arrival_minutes",

            "status",
            "started_at",
            "arrived_at",
            "closed_at",

            "created_at",
            "updated_at",

            "route_signals",
        ]

        read_only_fields = [
            "id",
            "created_by_user",
            "created_by_name",
            "created_by_employee_code",
            "ambulance_driver_employee_code",
            "hospital_bed_reserved",
            "hospital_emergency_beds_available",
            "hospital_status",

            "patient_profile_found",
            "patient_profile_id",
            "patient_code",
            "patient_full_name",
            "patient_phone",
            "patient_phone_verified",
            "patient_profile_photo_url",
            "patient_aadhaar_demo_id",
            "patient_address",
            "patient_street",
            "patient_city",
            "patient_district",
            "patient_state",
            "patient_pincode",
            "patient_lat",
            "patient_lng",
            "patient_location_allowed",
            "patient_emergency_contact_name",
            "patient_emergency_contact_phone",
            "patient_profile_completed",

            "started_at",
            "arrived_at",
            "closed_at",
            "created_at",
            "updated_at",
            "route_signals",
        ]

    def get_public_profile(self, obj):
        if hasattr(obj, "_cached_public_profile"):
            return obj._cached_public_profile

        patient_reference = (obj.patient_reference or "").strip().upper()

        if not patient_reference:
            obj._cached_public_profile = None
            return None

        profile = PublicProfile.objects.filter(
            patient_code=patient_reference,
            is_active=True,
        ).first()

        obj._cached_public_profile = profile
        return profile

    def can_show_patient_location(self, obj):
        """
        Patient profile location is sensitive.

        Rule:
        - Admin can see profile details and history, but not patient location.
        - Hospital staff can see patient location only if:
          1. The trip has a valid patient ID.
          2. The hospital staff account is linked to the destination hospital.
          3. The trip is still useful for hospital preparation.
        """

        request = self.context.get("request")

        if not request or not request.user or not request.user.is_authenticated:
            return False

        user = request.user

        if user.role != "hospital":
            return False

        if not user.linked_entity_id:
            return False

        if str(user.linked_entity_id) != str(obj.destination_hospital_id):
            return False

        if not self.get_public_profile(obj):
            return False

        allowed_statuses = [
            EmergencyTrip.STATUS_CREATED,
            EmergencyTrip.STATUS_EN_ROUTE_PICKUP,
            EmergencyTrip.STATUS_EN_ROUTE_HOSPITAL,
            EmergencyTrip.STATUS_ARRIVED,
        ]

        return obj.status in allowed_statuses

    def get_patient_location_allowed(self, obj):
        return self.can_show_patient_location(obj)

    def get_patient_profile_found(self, obj):
        return self.get_public_profile(obj) is not None

    def get_patient_profile_id(self, obj):
        profile = self.get_public_profile(obj)
        return str(profile.id) if profile else None

    def get_patient_code(self, obj):
        profile = self.get_public_profile(obj)
        return profile.patient_code if profile else None

    def get_patient_full_name(self, obj):
        profile = self.get_public_profile(obj)
        return profile.full_name if profile else None

    def get_patient_phone(self, obj):
        profile = self.get_public_profile(obj)
        return profile.phone if profile else None

    def get_patient_phone_verified(self, obj):
        profile = self.get_public_profile(obj)
        return profile.phone_verified if profile else False

    def get_patient_profile_photo_url(self, obj):
        profile = self.get_public_profile(obj)
        request = self.context.get("request")

        if profile and profile.profile_photo:
            if request:
                return request.build_absolute_uri(profile.profile_photo.url)

            return profile.profile_photo.url

        return None

    def get_patient_aadhaar_demo_id(self, obj):
        profile = self.get_public_profile(obj)
        return profile.aadhaar_demo_id if profile else None

    def get_patient_address(self, obj):
        profile = self.get_public_profile(obj)
        return profile.address if profile else None

    def get_patient_street(self, obj):
        profile = self.get_public_profile(obj)
        return profile.street if profile else None

    def get_patient_city(self, obj):
        profile = self.get_public_profile(obj)
        return profile.city if profile else None

    def get_patient_district(self, obj):
        profile = self.get_public_profile(obj)
        return profile.district if profile else None

    def get_patient_state(self, obj):
        profile = self.get_public_profile(obj)
        return profile.state if profile else None

    def get_patient_pincode(self, obj):
        profile = self.get_public_profile(obj)
        return profile.pincode if profile else None

    def get_patient_lat(self, obj):
        if not self.can_show_patient_location(obj):
            return None

        profile = self.get_public_profile(obj)
        return str(profile.lat) if profile and profile.lat is not None else None

    def get_patient_lng(self, obj):
        if not self.can_show_patient_location(obj):
            return None

        profile = self.get_public_profile(obj)
        return str(profile.lng) if profile and profile.lng is not None else None

    def get_patient_emergency_contact_name(self, obj):
        profile = self.get_public_profile(obj)
        return profile.emergency_contact_name if profile else None

    def get_patient_emergency_contact_phone(self, obj):
        profile = self.get_public_profile(obj)
        return profile.emergency_contact_phone if profile else None

    def get_patient_profile_completed(self, obj):
        profile = self.get_public_profile(obj)
        return profile.is_profile_completed if profile else False

    def get_ambulance_driver_name(self, obj):
        if obj.ambulance and obj.ambulance.driver:
            return obj.ambulance.driver.full_name

        return None

    def get_ambulance_driver_employee_code(self, obj):
        if obj.ambulance and obj.ambulance.driver:
            return obj.ambulance.driver.employee_code

        return None

    def get_ambulance_driver_phone(self, obj):
        if obj.ambulance and obj.ambulance.driver:
            return obj.ambulance.driver.phone

        return None

    def get_ambulance_driver_is_on_duty(self, obj):
        if obj.ambulance and obj.ambulance.driver:
            profile = getattr(obj.ambulance.driver, "driver_profile", None)

            if profile:
                return profile.is_on_duty

        return False

    def get_ambulance_driver_is_fully_verified(self, obj):
        if obj.ambulance and obj.ambulance.driver:
            profile = getattr(obj.ambulance.driver, "driver_profile", None)

            if profile:
                return profile.is_fully_verified_for_trips

        return False