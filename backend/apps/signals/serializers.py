from rest_framework import serializers

from apps.users.models import CustomUser
from .models import TrafficSignal


class TrafficSignalSerializer(serializers.ModelSerializer):
    police_name = serializers.CharField(
        source="police_user.full_name",
        read_only=True,
    )

    police_employee_code = serializers.CharField(
        source="police_user.employee_code",
        read_only=True,
    )

    police_phone = serializers.CharField(
        source="police_user.phone",
        read_only=True,
    )

    police_is_on_duty = serializers.BooleanField(
        source="police_user.police_is_on_duty",
        read_only=True,
    )

    police_duty_officer_name = serializers.CharField(
        source="police_user.police_duty_officer_name",
        read_only=True,
    )

    police_duty_lat = serializers.DecimalField(
        source="police_user.police_duty_lat",
        max_digits=10,
        decimal_places=7,
        read_only=True,
    )

    police_duty_lng = serializers.DecimalField(
        source="police_user.police_duty_lng",
        max_digits=10,
        decimal_places=7,
        read_only=True,
    )

    police_last_location_at = serializers.DateTimeField(
        source="police_user.police_last_location_at",
        read_only=True,
    )

    class Meta:
        model = TrafficSignal
        fields = [
            "id",
            "junction_name",
            "road_label",
            "lat",
            "lng",

            "police_user",
            "police_name",
            "police_employee_code",
            "police_phone",
            "police_is_on_duty",
            "police_duty_officer_name",
            "police_duty_lat",
            "police_duty_lng",
            "police_last_location_at",

            "control_mode",
            "controller_endpoint",
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "police_name",
            "police_employee_code",
            "police_phone",
            "police_is_on_duty",
            "police_duty_officer_name",
            "police_duty_lat",
            "police_duty_lng",
            "police_last_location_at",
            "created_at",
            "updated_at",
        ]

    def validate_police_user(self, police_user):
        if not police_user:
            return police_user

        if police_user.role != CustomUser.ROLE_POLICE:
            raise serializers.ValidationError(
                "Selected user must be a traffic police user."
            )

        existing_signal = TrafficSignal.objects.filter(
            police_user=police_user
        )

        if self.instance:
            existing_signal = existing_signal.exclude(id=self.instance.id)

        if existing_signal.exists():
            assigned_signal = existing_signal.first()

            raise serializers.ValidationError(
                (
                    f"This police user is already assigned to "
                    f"{assigned_signal.junction_name}. "
                    "One police user can be assigned to only one traffic signal."
                )
            )

        return police_user