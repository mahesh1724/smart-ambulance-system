from django.contrib import admin
from .models import PublicProfile


@admin.register(PublicProfile)
class PublicProfileAdmin(admin.ModelAdmin):
    list_display = [
        "patient_code",
        "full_name",
        "phone",
        "phone_verified",
        "is_profile_completed",
        "is_active",
        "created_at",
    ]

    search_fields = [
        "patient_code",
        "full_name",
        "phone",
        "aadhaar_demo_id",
        "emergency_contact_phone",
    ]

    list_filter = [
        "phone_verified",
        "is_profile_completed",
        "is_active",
        "state",
        "district",
    ]

    readonly_fields = [
        "id",
        "patient_code",
        "is_profile_completed",
        "created_at",
        "updated_at",
    ]