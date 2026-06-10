from apps.users.email_utils import send_staff_credentials_email
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.ambulances.models import Ambulance
from .models import (
    CustomUser,
    DriverProfile,
    UserActivityLog,
    UserDailyActivity,
)


class EmployeeCodeTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        login_value = attrs.get("username", "").strip()

        user = (
            CustomUser.objects.filter(employee_code__iexact=login_value).first()
            or CustomUser.objects.filter(username__iexact=login_value).first()
        )

        if not user:
            raise serializers.ValidationError(
                {"detail": "No account found with this Employee ID."}
            )

        attrs["username"] = user.username

        data = super().validate(attrs)

        data["user"] = {
            "id": str(user.id),
            "employee_code": user.employee_code,
            "full_name": user.full_name,
            "role": user.role,
            "is_superuser": user.is_superuser,
        }

        return data


class UserProfileSerializer(serializers.ModelSerializer):
    department_name = serializers.SerializerMethodField()
    assigned_ambulance = serializers.SerializerMethodField()
    driver_profile = serializers.SerializerMethodField()
    police_profile = serializers.SerializerMethodField()
    profile_picture_url = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "employee_code",
            "full_name",
            "email",
            "phone",
            "role",
            "department_name",
            "linked_entity_id",
            "created_by",
            "created_by_name",
            "is_active",
            "is_staff",
            "is_superuser",
            "profile_picture_url",
            "profile_picture_locked",
            "last_seen_at",
            "assigned_ambulance",
            "driver_profile",
            "police_profile",
        ]

        read_only_fields = [
            "id",
            "employee_code",
            "created_by",
            "created_by_name",
            "profile_picture_url",
            "assigned_ambulance",
            "driver_profile",
            "police_profile",
            "last_seen_at",
        ]

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.full_name or obj.created_by.employee_code
        return None

    def get_department_name(self, obj):
        if obj.department:
            return obj.department.name
        return None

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
    department_name = serializers.SerializerMethodField()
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
    created_by_name = serializers.SerializerMethodField()
    created_drivers_count = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "employee_code",
            "password",
            "full_name",
            "email",
            "phone",
            "role",
            "department_name",
            "linked_entity_id",
            "created_by",
            "created_by_name",
            "created_drivers_count",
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
            "last_seen_at",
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
            "created_by",
            "created_by_name",
            "created_drivers_count",
            "profile_picture_url",
            "profile_picture_locked",
            "police_is_on_duty",
            "police_duty_lat",
            "police_duty_lng",
            "police_duty_started_at",
            "police_duty_stopped_at",
            "police_last_location_at",
            "last_seen_at",
            "created_at",
            "updated_at",
            "driver_profile",
            "police_profile",
            "assigned_ambulance",
        ]

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.full_name or obj.created_by.employee_code
        return None

    def get_created_drivers_count(self, obj):
        if obj.role != CustomUser.ROLE_HEAD_AMBULANCES:
            return 0

        return CustomUser.objects.filter(
            role=CustomUser.ROLE_DRIVER,
            created_by=obj,
        ).count()

    def get_department_name(self, obj):
        if obj.department:
            return obj.department.name
        return None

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

    def validate(self, attrs):
        role = attrs.get("role")

        department_roles = [
            CustomUser.ROLE_HEAD_HOSPITALS,
            CustomUser.ROLE_HEAD_AMBULANCES,
            CustomUser.ROLE_HEAD_POLICE,
            CustomUser.ROLE_HEAD_STAFF,
        ]

        if role in department_roles:
            required_fields = [

                "password",
                "full_name",
                "phone",
            ]

            missing_fields = []

            for field in required_fields:
                if not attrs.get(field):
                    missing_fields.append(field)

            if missing_fields:
                raise serializers.ValidationError(
                    {
                        "required_fields": (
                            "These fields are mandatory: "
                            + ", ".join(missing_fields)
                        )
                    }
                )

        if role == CustomUser.ROLE_DRIVER:
            required_driver_fields = [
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


            email = attrs.get("email")
            phone = str(attrs.get("phone", "")).strip()
            aadhaar_number = str(attrs.get("aadhaar_number", "")).strip()
            pan_card_number = str(attrs.get("pan_card_number", "")).strip().upper()
            ambulance_vehicle_number = str(
                attrs.get("ambulance_vehicle_number", "")
            ).strip().upper()
            ambulance_device_id = attrs.get("ambulance_device_id")





            if email and CustomUser.objects.filter(email__iexact=email).exists():
                raise serializers.ValidationError(
                    {"email": "This email already exists."}
                )

            if phone and CustomUser.objects.filter(phone=phone).exists():
                raise serializers.ValidationError(
                    {"phone": "This phone number already exists."}
                )

            if not aadhaar_number.isdigit() or len(aadhaar_number) != 12:
                raise serializers.ValidationError(
                    {"aadhaar_number": "Aadhaar number must be exactly 12 digits."}
                )

            if DriverProfile.objects.filter(aadhaar_number=aadhaar_number).exists():
                raise serializers.ValidationError(
                    {"aadhaar_number": "This Aadhaar number already exists."}
                )

            if not phone.isdigit() or len(phone) != 10:
                raise serializers.ValidationError(
                    {"phone": "Contact number must be exactly 10 digits."}
                )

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

            if ambulance_device_id:
                if Ambulance.objects.filter(
                    device_id__iexact=ambulance_device_id
                ).exists():
                    raise serializers.ValidationError(
                        {"ambulance_device_id": "This device ID already exists."}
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

        validated_data.pop("username", None)

        user = CustomUser(**validated_data)
        user.set_password(raw_password)
        user.save()

        if user.role == CustomUser.ROLE_DRIVER:
            DriverProfile.objects.create(
                user=user,
                aadhaar_number=str(aadhaar_number).strip(),
                address=address,
                pan_card_number=str(pan_card_number).strip().upper(),
                native_location=native_location,
            )

            Ambulance.objects.create(
                vehicle_number=str(ambulance_vehicle_number).strip().upper(),
                device_id=ambulance_device_id or None,
                driver=user,
                ambulance_type=ambulance_type,
                status=Ambulance.STATUS_AVAILABLE,
            )

        try:
            send_staff_credentials_email(user, raw_password)
        except Exception as error:
            print("Credential email sending failed:", error)

        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)

        validated_data.pop("employee_code", None)
        validated_data.pop("username", None)
        validated_data.pop("created_by", None)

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


class UserActivityLogSerializer(serializers.ModelSerializer):
    user_employee_code = serializers.CharField(
        source="user.employee_code",
        read_only=True,
    )
    user_full_name = serializers.CharField(
        source="user.full_name",
        read_only=True,
    )

    class Meta:
        model = UserActivityLog
        fields = [
            "id",
            "user",
            "user_employee_code",
            "user_full_name",
            "action_type",
            "action_label",
            "page_path",
            "page_name",
            "object_type",
            "object_id",
            "object_label",
            "time_spent_seconds",
            "metadata",
            "session_id",
            "ip_address",
            "user_agent",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "user",
            "user_employee_code",
            "user_full_name",
            "ip_address",
            "user_agent",
            "created_at",
        ]


class UserDailyActivitySerializer(serializers.ModelSerializer):
    user_employee_code = serializers.CharField(
        source="user.employee_code",
        read_only=True,
    )
    user_full_name = serializers.CharField(
        source="user.full_name",
        read_only=True,
    )

    class Meta:
        model = UserDailyActivity
        fields = [
            "id",
            "user",
            "user_employee_code",
            "user_full_name",
            "activity_date",
            "total_time_seconds",
            "page_visit_count",
            "action_count",
            "drivers_created_count",
            "bulk_upload_count",
            "driver_profile_view_count",
            "emergency_trips_view_count",
            "most_visited_page",
            "last_active_at",
            "page_time_summary",
            "action_summary",
            "created_at",
            "updated_at",
        ]


class HeadAmbulanceListSerializer(serializers.ModelSerializer):
    profile_picture_url = serializers.SerializerMethodField()
    created_drivers_count = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "employee_code",
            "full_name",
            "email",
            "phone",
            "role",
            "is_active",
            "profile_picture_url",
            "last_seen_at",
            "created_at",
            "created_drivers_count",
        ]

    def get_profile_picture_url(self, obj):
        request = self.context.get("request")

        if not obj.profile_picture:
            return None

        if request:
            return request.build_absolute_uri(obj.profile_picture.url)

        return obj.profile_picture.url

    def get_created_drivers_count(self, obj):
        return CustomUser.objects.filter(
            role=CustomUser.ROLE_DRIVER,
            created_by=obj,
        ).count()


class HeadAmbulanceDetailSerializer(serializers.ModelSerializer):
    profile_picture_url = serializers.SerializerMethodField()
    created_drivers_count = serializers.SerializerMethodField()
    created_drivers = serializers.SerializerMethodField()
    recent_activity_logs = serializers.SerializerMethodField()
    daily_activities = serializers.SerializerMethodField()
    total_time_spent_seconds = serializers.SerializerMethodField()
    most_visited_page = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "employee_code",

            "full_name",
            "email",
            "phone",
            "role",
            "linked_entity_id",
            "department",
            "is_active",
            "is_staff",
            "is_superuser",
            "profile_picture_url",
            "profile_picture_locked",
            "last_seen_at",
            "created_at",
            "updated_at",
            "created_drivers_count",
            "created_drivers",
            "total_time_spent_seconds",
            "most_visited_page",
            "daily_activities",
            "recent_activity_logs",
        ]

    def get_profile_picture_url(self, obj):
        request = self.context.get("request")

        if not obj.profile_picture:
            return None

        if request:
            return request.build_absolute_uri(obj.profile_picture.url)

        return obj.profile_picture.url

    def get_created_drivers_count(self, obj):
        return CustomUser.objects.filter(
            role=CustomUser.ROLE_DRIVER,
            created_by=obj,
        ).count()

    def get_created_drivers(self, obj):
        drivers = (
            CustomUser.objects.filter(
                role=CustomUser.ROLE_DRIVER,
                created_by=obj,
            )
            .order_by("-created_at")[:20]
        )

        return UserManagementSerializer(
            drivers,
            many=True,
            context=self.context,
        ).data

    def get_recent_activity_logs(self, obj):
        logs = obj.activity_logs.all().order_by("-created_at")[:30]

        return UserActivityLogSerializer(
            logs,
            many=True,
            context=self.context,
        ).data

    def get_daily_activities(self, obj):
        activities = obj.daily_activities.all().order_by("-activity_date")[:15]

        return UserDailyActivitySerializer(
            activities,
            many=True,
            context=self.context,
        ).data

    def get_total_time_spent_seconds(self, obj):
        total = 0

        for activity in obj.daily_activities.all():
            total += activity.total_time_seconds or 0

        return total

    def get_most_visited_page(self, obj):
        latest_activity = obj.daily_activities.exclude(
            most_visited_page__isnull=True,
        ).exclude(
            most_visited_page="",
        ).order_by("-activity_date").first()

        if latest_activity:
            return latest_activity.most_visited_page

        return None

    class HeadPoliceListSerializer(serializers.ModelSerializer):
        profile_picture_url = serializers.SerializerMethodField()
        created_police_count = serializers.SerializerMethodField()
        created_signals_count = serializers.SerializerMethodField()

        class Meta:
            model = CustomUser
            fields = [
                "id",
                "employee_code",

                "full_name",
                "email",
                "phone",
                "role",
                "is_active",
                "profile_picture_url",
                "last_seen_at",
                "created_at",
                "created_police_count",
                "created_signals_count",
            ]

        def get_profile_picture_url(self, obj):
            request = self.context.get("request")

            if not obj.profile_picture:
                return None

            if request:
                return request.build_absolute_uri(obj.profile_picture.url)

            return obj.profile_picture.url

        def get_created_police_count(self, obj):
            return CustomUser.objects.filter(
                role=CustomUser.ROLE_POLICE,
                created_by=obj,
            ).count()

        def get_created_signals_count(self, obj):
            try:
                from apps.signals.models import TrafficSignal

                return TrafficSignal.objects.filter(
                    created_by=obj,
                ).count()
            except Exception:
                return 0

    class HeadPoliceDetailSerializer(serializers.ModelSerializer):
        profile_picture_url = serializers.SerializerMethodField()
        created_police_count = serializers.SerializerMethodField()
        created_signals_count = serializers.SerializerMethodField()
        created_police_staff = serializers.SerializerMethodField()
        created_signals = serializers.SerializerMethodField()
        signal_alerts = serializers.SerializerMethodField()
        recent_activity_logs = serializers.SerializerMethodField()
        daily_activities = serializers.SerializerMethodField()
        total_time_spent_seconds = serializers.SerializerMethodField()
        most_visited_page = serializers.SerializerMethodField()

        class Meta:
            model = CustomUser
            fields = [
                "id",
                "employee_code",

                "full_name",
                "email",
                "phone",
                "role",
                "linked_entity_id",
                "department",
                "is_active",
                "is_staff",
                "is_superuser",
                "profile_picture_url",
                "profile_picture_locked",
                "last_seen_at",
                "created_at",
                "updated_at",
                "created_police_count",
                "created_signals_count",
                "created_police_staff",
                "created_signals",
                "signal_alerts",
                "total_time_spent_seconds",
                "most_visited_page",
                "daily_activities",
                "recent_activity_logs",
            ]

        def get_profile_picture_url(self, obj):
            request = self.context.get("request")

            if not obj.profile_picture:
                return None

            if request:
                return request.build_absolute_uri(obj.profile_picture.url)

            return obj.profile_picture.url

        def get_created_police_count(self, obj):
            return CustomUser.objects.filter(
                role=CustomUser.ROLE_POLICE,
                created_by=obj,
            ).count()

        def get_created_signals_count(self, obj):
            try:
                from apps.signals.models import TrafficSignal

                return TrafficSignal.objects.filter(
                    created_by=obj,
                ).count()
            except Exception:
                return 0

        def get_created_police_staff(self, obj):
            police_staff = (
                CustomUser.objects.filter(
                    role=CustomUser.ROLE_POLICE,
                    created_by=obj,
                )
                .order_by("-created_at")[:30]
            )

            return UserManagementSerializer(
                police_staff,
                many=True,
                context=self.context,
            ).data

        def get_created_signals(self, obj):
            try:
                from apps.signals.models import TrafficSignal

                signals = TrafficSignal.objects.filter(
                    created_by=obj,
                ).order_by("-created_at")[:30]

                data = []

                for signal in signals:
                    data.append(
                        {
                            "id": str(signal.id),
                            "junction_name": signal.junction_name,
                            "road_label": signal.road_label,
                            "lat": signal.lat,
                            "lng": signal.lng,
                            "control_mode": signal.control_mode,
                            "is_active": signal.is_active,
                            "police_user": signal.police_user_id,
                            "police_name": (
    signal.police_user.full_name
    if signal.police_user
    else None
),
"police_employee_code": (
    signal.police_user.employee_code
    if signal.police_user
    else None
),
                            "created_at": signal.created_at,
                            "updated_at": signal.updated_at,
                        }
                    )

                return data
            except Exception:
                return []

        def get_signal_alerts(self, obj):
            try:
                from apps.alerts.models import SignalAlert
                from apps.signals.models import TrafficSignal

                police_ids = list(
                    CustomUser.objects.filter(
                        role=CustomUser.ROLE_POLICE,
                        created_by=obj,
                    ).values_list("id", flat=True)
                )

                signal_ids = []

                if any(field.name == "created_by" for field in TrafficSignal._meta.get_fields()):
                    signal_ids = list(
                        TrafficSignal.objects.filter(
                            created_by=obj,
                        ).values_list("id", flat=True)
                    )

                alerts_queryset = SignalAlert.objects.select_related(
                    "trip",
                    "trip__ambulance",
                    "signal",
                    "sent_to_user",
                ).order_by("-created_at")

                if police_ids and signal_ids:
                    alerts_queryset = alerts_queryset.filter(
                        sent_to_user_id__in=police_ids
                    ) | alerts_queryset.filter(
                        signal_id__in=signal_ids
                    )

                elif police_ids:
                    alerts_queryset = alerts_queryset.filter(
                        sent_to_user_id__in=police_ids
                    )

                elif signal_ids:
                    alerts_queryset = alerts_queryset.filter(
                        signal_id__in=signal_ids
                    )

                else:
                    # Demo fallback:
                    # If this Head Police did not create police/signals,
                    # still show police alert history instead of empty table.
                    alerts_queryset = alerts_queryset.filter(
                        sent_to_user__role=CustomUser.ROLE_POLICE
                    )

                alerts = alerts_queryset.distinct().order_by("-created_at")[:100]

                data = []

                for alert in alerts:
                    data.append(
                        {
                            "id": str(alert.id),
                            "trip": str(alert.trip_id) if alert.trip_id else None,
                            "ambulance_number": (
                                alert.trip.ambulance.vehicle_number
                                if alert.trip and alert.trip.ambulance
                                else None
                            ),
                            "signal": str(alert.signal_id) if alert.signal_id else None,
                            "signal_name": (
                                alert.signal.junction_name if alert.signal else None
                            ),
                            "police": alert.sent_to_user_id,
                            "police_name": (
    alert.sent_to_user.full_name
    if alert.sent_to_user
    else None
),
"police_employee_code": (
    alert.sent_to_user.employee_code
    if alert.sent_to_user
    else None
),
                            "priority_level": alert.priority_level,
                            "alert_status": alert.alert_status,
                            "eta_seconds": alert.eta_seconds,
                            "remarks": alert.remarks,
                            "created_at": alert.created_at,
                            "acknowledged_at": alert.acknowledged_at,
                            "cleared_at": alert.cleared_at,
                        }
                    )

                return data

            except Exception as error:
                print("HeadPoliceDetailSerializer get_signal_alerts error:", error)
                return []
        def get_recent_activity_logs(self, obj):
            logs = obj.activity_logs.all().order_by("-created_at")[:30]

            return UserActivityLogSerializer(
                logs,
                many=True,
                context=self.context,
            ).data

        def get_daily_activities(self, obj):
            activities = obj.daily_activities.all().order_by("-activity_date")[:15]

            return UserDailyActivitySerializer(
                activities,
                many=True,
                context=self.context,
            ).data

        def get_total_time_spent_seconds(self, obj):
            total = 0

            for activity in obj.daily_activities.all():
                total += activity.total_time_seconds or 0

            return total

        def get_most_visited_page(self, obj):
            latest_activity = obj.daily_activities.exclude(
                most_visited_page__isnull=True,
            ).exclude(
                most_visited_page="",
            ).order_by("-activity_date").first()

            if latest_activity:
                return latest_activity.most_visited_page

            return None

class HeadPoliceListSerializer(serializers.ModelSerializer):
    profile_picture_url = serializers.SerializerMethodField()
    created_police_count = serializers.SerializerMethodField()
    created_signals_count = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "employee_code",

            "full_name",
            "email",
            "phone",
            "role",
            "is_active",
            "profile_picture_url",
            "last_seen_at",
            "created_at",
            "created_police_count",
            "created_signals_count",
        ]

    def get_profile_picture_url(self, obj):
        request = self.context.get("request")

        if not obj.profile_picture:
            return None

        if request:
            return request.build_absolute_uri(obj.profile_picture.url)

        return obj.profile_picture.url

    def get_created_police_count(self, obj):
        return CustomUser.objects.filter(
            role=CustomUser.ROLE_POLICE,
            created_by=obj,
        ).count()

    def get_created_signals_count(self, obj):
        try:
            from apps.signals.models import TrafficSignal

            if any(field.name == "created_by" for field in TrafficSignal._meta.get_fields()):
                return TrafficSignal.objects.filter(created_by=obj).count()

            return 0
        except Exception:
            return 0


class HeadPoliceDetailSerializer(serializers.ModelSerializer):
    profile_picture_url = serializers.SerializerMethodField()
    created_police_count = serializers.SerializerMethodField()
    created_signals_count = serializers.SerializerMethodField()
    created_police_staff = serializers.SerializerMethodField()
    created_signals = serializers.SerializerMethodField()
    signal_alerts = serializers.SerializerMethodField()
    recent_activity_logs = serializers.SerializerMethodField()
    daily_activities = serializers.SerializerMethodField()
    total_time_spent_seconds = serializers.SerializerMethodField()
    most_visited_page = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "employee_code",

            "full_name",
            "email",
            "phone",
            "role",
            "linked_entity_id",
            "department",
            "is_active",
            "is_staff",
            "is_superuser",
            "profile_picture_url",
            "profile_picture_locked",
            "last_seen_at",
            "created_at",
            "updated_at",
            "created_police_count",
            "created_signals_count",
            "created_police_staff",
            "created_signals",
            "signal_alerts",
            "total_time_spent_seconds",
            "most_visited_page",
            "daily_activities",
            "recent_activity_logs",
        ]

    def get_profile_picture_url(self, obj):
        request = self.context.get("request")

        if not obj.profile_picture:
            return None

        if request:
            return request.build_absolute_uri(obj.profile_picture.url)

        return obj.profile_picture.url

    def get_created_police_count(self, obj):
        return CustomUser.objects.filter(
            role=CustomUser.ROLE_POLICE,
            created_by=obj,
        ).count()

    def get_created_signals_count(self, obj):
        try:
            from apps.signals.models import TrafficSignal

            if any(field.name == "created_by" for field in TrafficSignal._meta.get_fields()):
                return TrafficSignal.objects.filter(created_by=obj).count()

            return 0
        except Exception:
            return 0

    def get_created_police_staff(self, obj):
        police_staff = (
            CustomUser.objects.filter(
                role=CustomUser.ROLE_POLICE,
                created_by=obj,
            )
            .order_by("-created_at")[:30]
        )

        return UserManagementSerializer(
            police_staff,
            many=True,
            context=self.context,
        ).data

    def get_created_signals(self, obj):
        try:
            from apps.signals.models import TrafficSignal

            if any(field.name == "created_by" for field in TrafficSignal._meta.get_fields()):
                signals = TrafficSignal.objects.filter(created_by=obj).order_by("-created_at")[:30]
            else:
                signals = TrafficSignal.objects.none()

            data = []

            for signal in signals:
                data.append(
                    {
                        "id": str(signal.id),
                        "junction_name": signal.junction_name,
                        "road_label": signal.road_label,
                        "lat": signal.lat,
                        "lng": signal.lng,
                        "control_mode": signal.control_mode,
                        "is_active": signal.is_active,
                        "police_user": signal.police_user_id,
                        "police_name": (
                            signal.police_user.full_name
                            if signal.police_user
                            else None
                        ),
                        "created_at": signal.created_at,
                        "updated_at": signal.updated_at,
                    }
                )

            return data
        except Exception:
            return []

    def get_signal_alerts(self, obj):
        try:
            from apps.alerts.models import SignalAlert

            police_ids = CustomUser.objects.filter(
                role=CustomUser.ROLE_POLICE,
                created_by=obj,
            ).values_list("id", flat=True)

            alerts = (
                SignalAlert.objects.filter(
                    sent_to_user_id__in=police_ids,
                )
                .select_related("trip", "trip__ambulance", "signal", "sent_to_user")
                .order_by("-created_at")[:50]
            )

            data = []

            for alert in alerts:
                data.append(
                    {
                        "id": str(alert.id),
                        "trip": str(alert.trip_id) if alert.trip_id else None,
                        "ambulance_number": (
                            alert.trip.ambulance.vehicle_number
                            if alert.trip and alert.trip.ambulance
                            else None
                        ),
                        "signal": str(alert.signal_id) if alert.signal_id else None,
                        "signal_name": (
                            alert.signal.junction_name if alert.signal else None
                        ),
                        "police": alert.sent_to_user_id,
                        "police_name": (
                            alert.sent_to_user.full_name
                            if alert.sent_to_user
                            else None
                        ),
                        "priority_level": alert.priority_level,
                        "alert_status": alert.alert_status,
                        "eta_seconds": alert.eta_seconds,
                        "remarks": alert.remarks,
                        "created_at": alert.created_at,
                        "acknowledged_at": alert.acknowledged_at,
                        "cleared_at": alert.cleared_at,
                    }
                )

            return data
        except Exception:
            return []

    def get_recent_activity_logs(self, obj):
        logs = obj.activity_logs.all().order_by("-created_at")[:30]

        return UserActivityLogSerializer(
            logs,
            many=True,
            context=self.context,
        ).data

    def get_daily_activities(self, obj):
        activities = obj.daily_activities.all().order_by("-activity_date")[:15]

        return UserDailyActivitySerializer(
            activities,
            many=True,
            context=self.context,
        ).data

    def get_total_time_spent_seconds(self, obj):
        total = 0

        for activity in obj.daily_activities.all():
            total += activity.total_time_seconds or 0

        return total

    def get_most_visited_page(self, obj):
        latest_activity = obj.daily_activities.exclude(
            most_visited_page__isnull=True,
        ).exclude(
            most_visited_page="",
        ).order_by("-activity_date").first()

        if latest_activity:
            return latest_activity.most_visited_page

        return None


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