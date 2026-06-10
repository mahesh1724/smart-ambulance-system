from django.contrib import admin
from .models import SystemLog


@admin.register(SystemLog)
class SystemLogAdmin(admin.ModelAdmin):
    list_display = (
        "entity_type",
        "action",
        "log_level",
        "actor_user",
        "created_at",
    )

    list_filter = (
        "log_level",
        "entity_type",
    )

    search_fields = (
        "entity_type",
        "action",
        "actor_user__employee_code",
        "actor_user__full_name",
    )

    readonly_fields = (
        "id",
        "created_at",
    )