from django.contrib import admin
from .models import SignalAlert


@admin.register(SignalAlert)
class SignalAlertAdmin(admin.ModelAdmin):
    list_display = (
        "signal",
        "trip",
        "sent_to_user",
        "priority_level",
        "alert_status",
        "eta_seconds",
        "sent_at",
    )

    list_filter = (
        "priority_level",
        "alert_status",
    )

    search_fields = (
        "signal__junction_name",
        "sent_to_user__employee_code",
        "sent_to_user__full_name",
    )

    readonly_fields = (
        "id",
        "sent_at",
        "created_at",
    )