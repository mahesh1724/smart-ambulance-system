from rest_framework import serializers
from .models import SystemLog


class SystemLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(
        source="actor_user.full_name",
        read_only=True,
    )

    actor_employee_code = serializers.CharField(
        source="actor_user.employee_code",
        read_only=True,
    )

    class Meta:
        model = SystemLog
        fields = [
            "id",
            "actor_user",
            "actor_name",
            "actor_employee_code",
            "entity_type",
            "entity_id",
            "action",
            "log_level",
            "details_json",
            "ip_address",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "actor_name",
            "actor_employee_code",
            "created_at",
        ]