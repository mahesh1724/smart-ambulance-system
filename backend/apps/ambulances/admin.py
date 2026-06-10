from django.contrib import admin
from .models import Ambulance


@admin.register(Ambulance)
class AmbulanceAdmin(admin.ModelAdmin):
    list_display = (
        "vehicle_number",
        "ambulance_type",
        "status",
        "driver",
        "current_lat",
        "current_lng",
        "last_ping_at",
    )

    list_filter = (
        "ambulance_type",
        "status",
    )

    search_fields = (
        "vehicle_number",
        "device_id",
        "driver__employee_code",
        "driver__full_name",
    )