from django.contrib import admin
from .models import TrafficSignal


@admin.register(TrafficSignal)
class TrafficSignalAdmin(admin.ModelAdmin):
    list_display = ("junction_name", "road_label", "police_user", "control_mode", "is_active")
    list_filter = ("control_mode", "is_active")
    search_fields = ("junction_name", "road_label")