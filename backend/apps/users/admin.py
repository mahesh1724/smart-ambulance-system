from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import CustomUser, DriverProfile


@admin.register(CustomUser)
class CustomUserAdmin(UserAdmin):
    list_display = (
        "username",
        "full_name",
        "email",
        "phone",
        "role",
        "is_active",
        "is_staff",
        "is_superuser",
    )

    list_filter = (
        "role",
        "is_active",
        "is_staff",
        "is_superuser",
    )

    search_fields = (
        "username",
        "full_name",
        "email",
        "phone",
    )

    ordering = ("username",)

    fieldsets = UserAdmin.fieldsets + (
        (
            "Extra Information",
            {
                "fields": (
                    "full_name",
                    "phone",
                    "role",
                    "linked_entity_id",
                )
            },
        ),
    )

    add_fieldsets = UserAdmin.add_fieldsets + (
        (
            "Extra Information",
            {
                "fields": (
                    "full_name",
                    "email",
                    "phone",
                    "role",
                    "linked_entity_id",
                )
            },
        ),
    )


@admin.register(DriverProfile)
class DriverProfileAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "aadhaar_number",
        "pan_card_number",
        "native_location",
        "created_at",
    )

    search_fields = (
        "user__username",
        "user__full_name",
        "aadhaar_number",
        "pan_card_number",
        "native_location",
    )

    list_filter = ("native_location",)