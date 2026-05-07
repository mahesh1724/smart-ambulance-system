from django.contrib import admin
from .models import Hospital


@admin.register(Hospital)
class HospitalAdmin(admin.ModelAdmin):
    list_display = ("name", "contact_phone", "trauma_ready", "emergency_beds_available", "status")
    list_filter = ("trauma_ready", "status")
    search_fields = ("name", "address", "contact_phone")