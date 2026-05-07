from rest_framework import serializers

from .models import PublicProfile


class PublicProfileSerializer(serializers.ModelSerializer):
    profile_photo_url = serializers.SerializerMethodField()

    password = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=False,
        min_length=4,
        style={"input_type": "password"},
    )

    class Meta:
        model = PublicProfile
        fields = [
            "id",
            "patient_code",

            "full_name",
            "phone",
            "phone_verified",

            "password",

            "profile_photo",
            "profile_photo_url",

            "aadhaar_demo_id",

            "address",
            "street",
            "city",
            "district",
            "state",
            "pincode",
            "lat",
            "lng",

            "emergency_contact_name",
            "emergency_contact_phone",

            "is_profile_completed",
            "is_active",

            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "patient_code",
            "phone_verified",
            "profile_photo_url",
            "is_profile_completed",
            "created_at",
            "updated_at",
        ]

        extra_kwargs = {
            "profile_photo": {"required": False, "allow_null": True},
            "aadhaar_demo_id": {"required": False, "allow_blank": True, "allow_null": True},
            "address": {"required": False, "allow_blank": True, "allow_null": True},
            "street": {"required": False, "allow_blank": True, "allow_null": True},
            "city": {"required": False, "allow_blank": True, "allow_null": True},
            "district": {"required": False, "allow_blank": True, "allow_null": True},
            "state": {"required": False, "allow_blank": True, "allow_null": True},
            "pincode": {"required": False, "allow_blank": True, "allow_null": True},
            "emergency_contact_name": {
                "required": False,
                "allow_blank": True,
                "allow_null": True,
            },
            "emergency_contact_phone": {
                "required": False,
                "allow_blank": True,
                "allow_null": True,
            },
        }

    def get_profile_photo_url(self, obj):
        request = self.context.get("request")

        if obj.profile_photo:
            if request:
                return request.build_absolute_uri(obj.profile_photo.url)

            return obj.profile_photo.url

        return None

    def validate_phone(self, value):
        value = str(value).strip().replace(" ", "")

        if len(value) < 10:
            raise serializers.ValidationError(
                "Phone number must contain at least 10 digits."
            )

        queryset = PublicProfile.objects.filter(phone=value)

        if self.instance:
            queryset = queryset.exclude(id=self.instance.id)

        if queryset.exists():
            raise serializers.ValidationError(
                "A public/patient profile with this phone number already exists."
            )

        return value

    def validate_emergency_contact_phone(self, value):
        if value:
            value = str(value).strip().replace(" ", "")

            if len(value) < 10:
                raise serializers.ValidationError(
                    "Emergency contact phone must contain at least 10 digits."
                )

        return value

    def validate_lat(self, value):
        if value is None:
            return value

        if value < -90 or value > 90:
            raise serializers.ValidationError(
                "Latitude must be between -90 and 90."
            )

        return value

    def validate_lng(self, value):
        if value is None:
            return value

        if value < -180 or value > 180:
            raise serializers.ValidationError(
                "Longitude must be between -180 and 180."
            )

        return value

    def create(self, validated_data):
        password = validated_data.pop("password", None)

        profile = PublicProfile(**validated_data)

        if password:
            profile.set_password(password)

        profile.save()

        return profile

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)

        for field, value in validated_data.items():
            setattr(instance, field, value)

        if password:
            instance.set_password(password)

        instance.save()

        return instance


class PublicProfileLoginSerializer(serializers.Serializer):
    patient_code = serializers.CharField()
    password = serializers.CharField(
        write_only=True,
        style={"input_type": "password"},
    )

    def validate_patient_code(self, value):
        return str(value).strip().upper()

    def validate_password(self, value):
        value = str(value).strip()

        if not value:
            raise serializers.ValidationError("Password is required.")

        return value