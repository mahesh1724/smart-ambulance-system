from rest_framework import serializers

from apps.users.models import CustomUser
from .models import Hospital


class HospitalSerializer(serializers.ModelSerializer):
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
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "hospital_code",
            "created_at",
            "updated_at",
        ]


class HospitalStaffCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(max_length=128, write_only=True)
    full_name = serializers.CharField(max_length=120)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20)

    def validate_username(self, value):
        value = value.strip()

        if CustomUser.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(
                "A user with this username already exists."
            )

        return value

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

        hospital = Hospital.objects.create(**hospital_data)

        staff_user = CustomUser(
            username=staff_data["username"],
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