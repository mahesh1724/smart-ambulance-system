from django.contrib import admin
from .models import ContactMessage


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = [
        "user_type",
        "user_identifier",
        "full_name",
        "contact_number",
        "status",
        "created_at",
    ]

    list_filter = [
        "user_type",
        "status",
        "created_at",
    ]

    search_fields = [
        "user_identifier",
        "full_name",
        "contact_number",
        "message",
    ]

    readonly_fields = [
        "id",
        "created_at",
        "updated_at",
        "read_at",
        "resolved_at",
    ]