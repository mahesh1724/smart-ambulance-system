from django.contrib import admin
from .models import AmbulanceBooking


@admin.register(AmbulanceBooking)
class AmbulanceBookingAdmin(admin.ModelAdmin):
    list_display = [
        "booking_code",
        "patient_profile",
        "destination_hospital",
        "ambulance",
        "driver",
        "status",
        "ambulance_distance_km",
        "created_at",
    ]

    list_filter = [
        "status",
        "destination_hospital",
        "created_at",
    ]

    search_fields = [
        "booking_code",
        "patient_profile__patient_code",
        "patient_profile__full_name",
        "patient_profile__phone",
        "destination_hospital__name",
        "ambulance__vehicle_number",
        "driver__employee_code",
        "driver__full_name",
    ]

    readonly_fields = [
        "id",
        "booking_code",
        "created_at",
        "updated_at",
    ]