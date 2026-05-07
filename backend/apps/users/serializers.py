from apps.users.email_utils import send_staff_credentials_email
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.ambulances.models import Ambulance
from .models import CustomUser, DriverProfile

class EmployeeCodeTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Allows login using:
    - employee_code + password
    - username + password

    Frontend can still send field name as 'username'.
    Example:
    {
        "username": "DRV-0001",
        "password": "User@12345"
    }
    """

    def validate(self, attrs):
        login_value = attrs.get("username", "").strip()

        user = (
            CustomUser.objects.filter(employee_code__iexact=login_value).first()
            or CustomUser.objects.filter(username__iexact=login_value).first()
        )

        if not user:
            raise serializers.ValidationError(
                {"detail": "No account found with this Employee ID or username."}
            )

        attrs["username"] = user.username

        data = super().validate(attrs)

        data["user"] = {
            "id": str(user.id),
            "employee_code": user.employee_code,
            "username": user.username,
            "full_name": user.full_name,
            "role": user.role,
            "is_superuser": user.is_superuser,
        }

        return data


class UserProfileSerializer(serializers.ModelSerializer):
    assigned_ambulance = serializers.SerializerMethodField()
    driver_profile = serializers.SerializerMethodField()
    police_profile = serializers.SerializerMethodField()
    profile_picture_url = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "employee_code",
            "username",
            "full_name",
            "email",
            "phone",
            "role",
            "linked_entity_id",
            "is_active",
            "is_staff",
            "is_superuser",
            "profile_picture_url",
            "profile_picture_locked",
            "assigned_ambulance",
            "driver_profile",
            "police_profile",
        ]

        read_only_fields = [
            "id",
            "employee_code",
            "profile_picture_url",
            "assigned_ambulance",
            "driver_profile",
            "police_profile",
        ]

    def get_profile_picture_url(self, obj):
        request = self.context.get("request")

        if not obj.profile_picture:
            return None

        if request:
            return request.build_absolute_uri(obj.profile_picture.url)

        return obj.profile_picture.url

    def get_police_profile(self, obj):
        if obj.role != CustomUser.ROLE_POLICE:
            return None

        return {
            "police_duty_officer_name": obj.police_duty_officer_name,
            "police_is_on_duty": obj.police_is_on_duty,
            "police_duty_lat": obj.police_duty_lat,
            "police_duty_lng": obj.police_duty_lng,
            "police_duty_started_at": obj.police_duty_started_at,
            "police_duty_stopped_at": obj.police_duty_stopped_at,
            "police_last_location_at": obj.police_last_location_at,
            "is_police_available_for_alerts": obj.is_police_available_for_alerts,
        }

    def get_driver_profile(self, obj):
        if obj.role != CustomUser.ROLE_DRIVER:
            return None

        profile = getattr(obj, "driver_profile", None)

        if not profile:
            return None

        video_url = None
        request = self.context.get("request")

        if profile.face_verification_video:
            if request:
                video_url = request.build_absolute_uri(
                    profile.face_verification_video.url
                )
            else:
                video_url = profile.face_verification_video.url

        reviewed_by = None

        if profile.face_verification_reviewed_by:
            reviewed_by = {
                "id": str(profile.face_verification_reviewed_by.id),
                "employee_code": profile.face_verification_reviewed_by.employee_code,
                "username": profile.face_verification_reviewed_by.username,
                "full_name": profile.face_verification_reviewed_by.full_name,
                "role": profile.face_verification_reviewed_by.role,
            }

        return {
            "aadhaar_number": profile.aadhaar_number,
            "address": profile.address,
            "pan_card_number": profile.pan_card_number,
            "native_location": profile.native_location,

            "aadhaar_verified": profile.aadhaar_verified,
            "aadhaar_verified_name": profile.aadhaar_verified_name,
            "aadhaar_verified_at": profile.aadhaar_verified_at,
            "aadhaar_mobile_otp_verified": profile.aadhaar_mobile_otp_verified,
            "aadhaar_mobile_otp_verified_at": profile.aadhaar_mobile_otp_verified_at,

            "face_verification_video_url": video_url,
            "face_verification_driver_name": profile.face_verification_driver_name,
            "face_verification_status": profile.face_verification_status,
            "face_verification_submitted_at": profile.face_verification_submitted_at,
            "face_verification_reviewed_at": profile.face_verification_reviewed_at,
            "face_verification_reviewed_by": reviewed_by,
            "face_verification_remarks": profile.face_verification_remarks,

            "is_fully_verified_for_trips": profile.is_fully_verified_for_trips,

            "is_on_duty": profile.is_on_duty,
            "duty_started_at": profile.duty_started_at,
            "duty_stopped_at": profile.duty_stopped_at,
            "last_duty_lat": profile.last_duty_lat,
            "last_duty_lng": profile.last_duty_lng,
            "last_duty_location_at": profile.last_duty_location_at,
        }

    def get_assigned_ambulance(self, obj):
        ambulance = Ambulance.objects.filter(driver=obj).first()

        if not ambulance:
            return None

        return {
            "id": str(ambulance.id),
            "vehicle_number": ambulance.vehicle_number,
            "device_id": ambulance.device_id,
            "ambulance_type": ambulance.ambulance_type,
            "status": ambulance.status,
            "current_lat": ambulance.current_lat,
            "current_lng": ambulance.current_lng,
        }


class UserManagementSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False)

    aadhaar_number = serializers.CharField(write_only=True, required=False)
    address = serializers.CharField(write_only=True, required=False)
    pan_card_number = serializers.CharField(write_only=True, required=False)
    native_location = serializers.CharField(write_only=True, required=False)

    ambulance_vehicle_number = serializers.CharField(write_only=True, required=False)
    ambulance_type = serializers.CharField(write_only=True, required=False)
    ambulance_device_id = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        allow_null=True,
    )

    driver_profile = serializers.SerializerMethodField()
    police_profile = serializers.SerializerMethodField()
    assigned_ambulance = serializers.SerializerMethodField()
    profile_picture_url = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "employee_code",
            "username",
            "password",
            "full_name",
            "email",
            "phone",
            "role",
            "linked_entity_id",
            "is_active",
            "is_staff",
            "is_superuser",
            "profile_picture_url",
            "profile_picture_locked",

            "police_duty_officer_name",
            "police_is_on_duty",
            "police_duty_lat",
            "police_duty_lng",
            "police_duty_started_at",
            "police_duty_stopped_at",
            "police_last_location_at",

            "created_at",
            "updated_at",

            "aadhaar_number",
            "address",
            "pan_card_number",
            "native_location",

            "ambulance_vehicle_number",
            "ambulance_type",
            "ambulance_device_id",

            "driver_profile",
            "police_profile",
            "assigned_ambulance",
        ]

        read_only_fields = [
            "id",
            "employee_code",
            "profile_picture_url",
            "profile_picture_locked",

            "police_is_on_duty",
            "police_duty_lat",
            "police_duty_lng",
            "police_duty_started_at",
            "police_duty_stopped_at",
            "police_last_location_at",

            "created_at",
            "updated_at",
            "driver_profile",
            "police_profile",
            "assigned_ambulance",
        ]

    def get_profile_picture_url(self, obj):
        request = self.context.get("request")

        if not obj.profile_picture:
            return None

        if request:
            return request.build_absolute_uri(obj.profile_picture.url)

        return obj.profile_picture.url

    def get_police_profile(self, obj):
        if obj.role != CustomUser.ROLE_POLICE:
            return None

        return {
            "police_duty_officer_name": obj.police_duty_officer_name,
            "police_is_on_duty": obj.police_is_on_duty,
            "police_duty_lat": obj.police_duty_lat,
            "police_duty_lng": obj.police_duty_lng,
            "police_duty_started_at": obj.police_duty_started_at,
            "police_duty_stopped_at": obj.police_duty_stopped_at,
            "police_last_location_at": obj.police_last_location_at,
            "is_police_available_for_alerts": obj.is_police_available_for_alerts,
        }

    def get_driver_profile(self, obj):
        if obj.role != CustomUser.ROLE_DRIVER:
            return None

        profile = getattr(obj, "driver_profile", None)

        if not profile:
            return None

        video_url = None
        request = self.context.get("request")

        if profile.face_verification_video:
            if request:
                video_url = request.build_absolute_uri(
                    profile.face_verification_video.url
                )
            else:
                video_url = profile.face_verification_video.url

        reviewed_by = None

        if profile.face_verification_reviewed_by:
            reviewed_by = {
                "id": str(profile.face_verification_reviewed_by.id),
                "employee_code": profile.face_verification_reviewed_by.employee_code,
                "username": profile.face_verification_reviewed_by.username,
                "full_name": profile.face_verification_reviewed_by.full_name,
                "role": profile.face_verification_reviewed_by.role,
            }

        return {
            "aadhaar_number": profile.aadhaar_number,
            "address": profile.address,
            "pan_card_number": profile.pan_card_number,
            "native_location": profile.native_location,

            "aadhaar_verified": profile.aadhaar_verified,
            "aadhaar_verified_name": profile.aadhaar_verified_name,
            "aadhaar_verified_at": profile.aadhaar_verified_at,

            "face_verification_video_url": video_url,
            "face_verification_driver_name": profile.face_verification_driver_name,
            "face_verification_status": profile.face_verification_status,
            "face_verification_submitted_at": profile.face_verification_submitted_at,
            "face_verification_reviewed_at": profile.face_verification_reviewed_at,
            "face_verification_reviewed_by": reviewed_by,
            "face_verification_remarks": profile.face_verification_remarks,

            "is_fully_verified_for_trips": profile.is_fully_verified_for_trips,

            "is_on_duty": profile.is_on_duty,
            "duty_started_at": profile.duty_started_at,
            "duty_stopped_at": profile.duty_stopped_at,
            "last_duty_lat": profile.last_duty_lat,
            "last_duty_lng": profile.last_duty_lng,
            "last_duty_location_at": profile.last_duty_location_at,
        }

    def get_assigned_ambulance(self, obj):
        ambulance = Ambulance.objects.filter(driver=obj).first()

        if not ambulance:
            return None

        return {
            "id": str(ambulance.id),
            "vehicle_number": ambulance.vehicle_number,
            "device_id": ambulance.device_id,
            "ambulance_type": ambulance.ambulance_type,
            "status": ambulance.status,
            "current_lat": ambulance.current_lat,
            "current_lng": ambulance.current_lng,
        }

    def validate(self, attrs):
        role = attrs.get("role")

        if role == CustomUser.ROLE_DRIVER:
            required_driver_fields = [
                "username",
                "password",
                "full_name",
                "phone",
                "aadhaar_number",
                "address",
                "pan_card_number",
                "native_location",
                "ambulance_vehicle_number",
                "ambulance_type",
            ]

            missing_fields = []

            for field in required_driver_fields:
                if not attrs.get(field):
                    missing_fields.append(field)

            if missing_fields:
                raise serializers.ValidationError(
                    {
                        "driver_required_fields": (
                            "These fields are mandatory for driver: "
                            + ", ".join(missing_fields)
                        )
                    }
                )

            aadhaar_number = attrs.get("aadhaar_number")
            pan_card_number = attrs.get("pan_card_number")
            phone = attrs.get("phone")
            ambulance_vehicle_number = attrs.get("ambulance_vehicle_number")

            if aadhaar_number and (
                not aadhaar_number.isdigit() or len(aadhaar_number) != 12
            ):
                raise serializers.ValidationError(
                    {"aadhaar_number": "Aadhaar number must be exactly 12 digits."}
                )

            if phone and (not phone.isdigit() or len(phone) != 10):
                raise serializers.ValidationError(
                    {"phone": "Contact number must be exactly 10 digits."}
                )

            if pan_card_number:
                pan_card_number = pan_card_number.upper()

                if len(pan_card_number) != 10:
                    raise serializers.ValidationError(
                        {
                            "pan_card_number": (
                                "PAN card number must be exactly 10 characters."
                            )
                        }
                    )

            if Ambulance.objects.filter(
                vehicle_number__iexact=ambulance_vehicle_number
            ).exists():
                raise serializers.ValidationError(
                    {
                        "ambulance_vehicle_number": (
                            "This ambulance vehicle number already exists."
                        )
                    }
                )

        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        raw_password = password or "User@12345"

        aadhaar_number = validated_data.pop("aadhaar_number", None)
        address = validated_data.pop("address", None)
        pan_card_number = validated_data.pop("pan_card_number", None)
        native_location = validated_data.pop("native_location", None)

        ambulance_vehicle_number = validated_data.pop(
            "ambulance_vehicle_number",
            None,
        )
        ambulance_type = validated_data.pop("ambulance_type", None)
        ambulance_device_id = validated_data.pop("ambulance_device_id", None)

        validated_data.pop("police_is_on_duty", None)
        validated_data.pop("police_duty_lat", None)
        validated_data.pop("police_duty_lng", None)
        validated_data.pop("police_duty_started_at", None)
        validated_data.pop("police_duty_stopped_at", None)
        validated_data.pop("police_last_location_at", None)

        user = CustomUser(**validated_data)
        user.set_password(raw_password)
        user.save()

        if user.role == CustomUser.ROLE_DRIVER:
            DriverProfile.objects.create(
                user=user,
                aadhaar_number=aadhaar_number,
                address=address,
                pan_card_number=pan_card_number.upper(),
                native_location=native_location,
            )

            Ambulance.objects.create(
                vehicle_number=ambulance_vehicle_number.upper(),
                device_id=ambulance_device_id or None,
                driver=user,
                ambulance_type=ambulance_type,
                status=Ambulance.STATUS_AVAILABLE,
            )

        send_staff_credentials_email(user, raw_password)

        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)

        validated_data.pop("employee_code", None)

        validated_data.pop("aadhaar_number", None)
        validated_data.pop("address", None)
        validated_data.pop("pan_card_number", None)
        validated_data.pop("native_location", None)

        validated_data.pop("ambulance_vehicle_number", None)
        validated_data.pop("ambulance_type", None)
        validated_data.pop("ambulance_device_id", None)

        validated_data.pop("police_is_on_duty", None)
        validated_data.pop("police_duty_lat", None)
        validated_data.pop("police_duty_lng", None)
        validated_data.pop("police_duty_started_at", None)
        validated_data.pop("police_duty_stopped_at", None)
        validated_data.pop("police_last_location_at", None)

        for key, value in validated_data.items():
            setattr(instance, key, value)

        if password:
            instance.set_password(password)

        instance.save()
        return instance

class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, required=True)
    new_password = serializers.CharField(write_only=True, required=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, required=True)

    def validate(self, attrs):
        old_password = attrs.get("old_password")
        new_password = attrs.get("new_password")
        confirm_password = attrs.get("confirm_password")

        user = self.context["request"].user

        if not user.check_password(old_password):
            raise serializers.ValidationError(
                {"old_password": ["Old password is incorrect."]}
            )

        if new_password != confirm_password:
            raise serializers.ValidationError(
                {
                    "confirm_password": [
                        "New password and confirm password do not match."
                    ]
                }
            )

        if old_password == new_password:
            raise serializers.ValidationError(
                {"new_password": ["New password cannot be same as old password."]}
            )

        return attrs