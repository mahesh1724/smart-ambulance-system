from rest_framework import serializers

from apps.users.models import CustomUser
from .models import Hospital, HospitalHoldHistory


class HospitalHoldHistorySerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(
        source="created_by.full_name",
        read_only=True,
    )

    created_by_employee_code = serializers.CharField(
        source="created_by.employee_code",
        read_only=True,
    )

    action_display = serializers.CharField(
        source="get_action_display",
        read_only=True,
    )

    class Meta:
        model = HospitalHoldHistory
        fields = [
            "id",
            "action",
            "action_display",
            "reason",
            "created_by",
            "created_by_name",
            "created_by_employee_code",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "action_display",
            "created_by",
            "created_by_name",
            "created_by_employee_code",
            "created_at",
        ]


class HospitalSerializer(serializers.ModelSerializer):
    hold_by_name = serializers.CharField(
        source="hold_by.full_name",
        read_only=True,
    )

    hold_by_employee_code = serializers.CharField(
        source="hold_by.employee_code",
        read_only=True,
    )

    hold_removed_by_name = serializers.CharField(
        source="hold_removed_by.full_name",
        read_only=True,
    )

    hold_removed_by_employee_code = serializers.CharField(
        source="hold_removed_by.employee_code",
        read_only=True,
    )

    hold_history = HospitalHoldHistorySerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = Hospital
        fields = [
            "id",
            "hospital_code",
            "name",
            "address",
            "contact_phone",
            "emergency_contact_name",
            "lat",
            "lng",
            "trauma_ready",
            "emergency_beds_available",
            "status",
            "integration_mode",
            "is_on_hold",
            "hold_reason",
            "hold_started_at",
            "hold_ended_at",
            "hold_by",
            "hold_by_name",
            "hold_by_employee_code",
            "hold_removed_by",
            "hold_removed_by_name",
            "hold_removed_by_employee_code",
            "hold_history",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "hospital_code",
            "is_on_hold",
            "hold_started_at",
            "hold_ended_at",
            "hold_by",
            "hold_by_name",
            "hold_by_employee_code",
            "hold_removed_by",
            "hold_removed_by_name",
            "hold_removed_by_employee_code",
            "hold_history",
            "created_at",
            "updated_at",
        ]


class HospitalStaffCreateSerializer(serializers.Serializer):
    password = serializers.CharField(max_length=128, write_only=True)
    full_name = serializers.CharField(max_length=120)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20)

    def validate_email(self, value):
        value = value.strip().lower()

        if CustomUser.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "A user with this email already exists."
            )

        return value

    def validate_phone(self, value):
        value = str(value).strip()

        if not value.isdigit() or len(value) != 10:
            raise serializers.ValidationError(
                "Staff phone number must be exactly 10 digits."
            )

        if CustomUser.objects.filter(phone=value).exists():
            raise serializers.ValidationError(
                "A user with this phone number already exists."
            )

        return value


class HospitalWithStaffCreateSerializer(serializers.Serializer):
    hospital = HospitalSerializer()
    staff = HospitalStaffCreateSerializer()

    def validate_hospital(self, value):
        hospital_name = value.get("name", "").strip()

        if Hospital.objects.filter(name__iexact=hospital_name).exists():
            raise serializers.ValidationError(
                {"name": "A hospital with this name already exists."}
            )

        return value

    def create(self, validated_data):
        hospital_data = validated_data["hospital"]
        staff_data = validated_data["staff"]

        hospital_data.pop("is_on_hold", None)
        hospital_data.pop("hold_reason", None)
        hospital_data.pop("hold_started_at", None)
        hospital_data.pop("hold_ended_at", None)
        hospital_data.pop("hold_by", None)
        hospital_data.pop("hold_removed_by", None)
        hospital_data.pop("hold_history", None)

        hospital_data.pop("hold_by_name", None)
        hospital_data.pop("hold_by_employee_code", None)
        hospital_data.pop("hold_removed_by_name", None)
        hospital_data.pop("hold_removed_by_employee_code", None)

        hospital = Hospital.objects.create(**hospital_data)

        staff_user = CustomUser(
            full_name=staff_data["full_name"],
            email=staff_data["email"],
            phone=staff_data["phone"],
            role=CustomUser.ROLE_HOSPITAL,
            linked_entity_id=hospital.id,
            is_active=True,
            is_staff=False,
            is_superuser=False,
        )

        staff_user.set_password(staff_data["password"])
        staff_user.save()

        return hospital, staff_user, staff_data["password"]