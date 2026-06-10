from rest_framework import serializers
from .models import ContactMessage


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = [
            "id",
            "user",
            "user_type",
            "user_identifier",
            "full_name",
            "contact_number",
            "subject",
            "message",
            "lat",
            "lng",
            "status",
            "admin_note",
            "read_at",
            "resolved_at",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "user",
            "status",
            "admin_note",
            "read_at",
            "resolved_at",
            "created_at",
            "updated_at",
        ]


class ContactMessageStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            ContactMessage.STATUS_READ,
            ContactMessage.STATUS_RESOLVED,
        ]
    )

    admin_note = serializers.CharField(
        required=False,
        allow_blank=True,
    )