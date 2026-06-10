from django.contrib import admin
from .models import EmergencyTrip, TripRouteSignal


@admin.register(EmergencyTrip)
class EmergencyTripAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "ambulance",
        "destination_hospital",
        "severity",
        "status",
        "estimated_arrival_minutes",
        "created_at",
    )

    list_filter = (
        "severity",
        "status",
    )

    search_fields = (
        "ambulance__vehicle_number",
        "pickup_address",
        "destination_hospital__name",
    )

    readonly_fields = (
        "id",
        "created_at",
        "updated_at",
    )


@admin.register(TripRouteSignal)
class TripRouteSignalAdmin(admin.ModelAdmin):
    list_display = (
        "trip",
        "signal",
        "police_user",
        "sequence_order",
        "distance_from_pickup_km",
        "status",
        "alert_created",
        "created_at",
    )

    list_filter = (
        "status",
        "alert_created",
    )

    search_fields = (
        "trip__ambulance__vehicle_number",
        "signal__junction_name",
        "police_user__employee_code",
        "police_user__full_name",
    )

    readonly_fields = (
        "id",
        "created_at",
        "activated_at",
        "cleared_at",
        "crossed_at",
    )