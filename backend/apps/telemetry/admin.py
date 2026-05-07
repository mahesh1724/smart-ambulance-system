from django.contrib import admin
from .models import AmbulanceTelemetry


@admin.register(AmbulanceTelemetry)
class AmbulanceTelemetryAdmin(admin.ModelAdmin):
    list_display = ("ambulance", "trip", "lat", "lng", "speed_kph", "recorded_at", "received_at")
    list_filter = ("ambulance",)
    search_fields = ("ambulance__vehicle_number",)
    readonly_fields = ("id", "received_at")