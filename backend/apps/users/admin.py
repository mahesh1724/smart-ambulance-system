from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import CustomUser, DriverProfile


@admin.register(CustomUser)
class CustomUserAdmin(UserAdmin):
    list_display = (
        "employee_code",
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
        "employee_code",
        "full_name",
        "email",
        "phone",
    )

    ordering = ("employee_code",)

    fieldsets = (
        (
            None,
            {
                "fields": (
                    "employee_code",
                    "password",
                )
            },
        ),
        (
            "Personal Information",
            {
                "fields": (
                    "full_name",
                    "email",
                    "phone",
                    "profile_picture",
                    "profile_picture_locked",
                )
            },
        ),
        (
            "Role Information",
            {
                "fields": (
                    "role",
                    "linked_entity_id",
                    "created_by",
                )
            },
        ),
        (
            "Permissions",
            {
                "fields": (
                    "is_active",
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
        (
            "Important Dates",
            {
                "fields": (
                    "last_login",
                    "date_joined",
                )
            },
        ),
    )

    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": (
                    "employee_code",
                    "full_name",
                    "email",
                    "phone",
                    "role",
                    "linked_entity_id",
                    "password1",
                    "password2",
                    "is_active",
                    "is_staff",
                    "is_superuser",
                ),
            },
        ),
    )

    readonly_fields = (
        "employee_code",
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
        "user__employee_code",
        "user__full_name",
        "aadhaar_number",
        "pan_card_number",
        "native_location",
    )

    list_filter = ("native_location",)