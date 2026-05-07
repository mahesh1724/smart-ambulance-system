import uuid
from django.conf import settings
from django.db import models

from apps.ambulances.models import Ambulance
from apps.hospitals.models import Hospital
from apps.public_profiles.models import PublicProfile
from apps.trips.models import EmergencyTrip


class AmbulanceBooking(models.Model):
    STATUS_REQUESTED = "requested"
    STATUS_ASSIGNED = "assigned"
    STATUS_DRIVER_EN_ROUTE = "driver_en_route"
    STATUS_REACHED_PATIENT = "reached_patient"
    STATUS_TRIP_STARTED = "trip_started"
    STATUS_COMPLETED = "completed"
    STATUS_CANCELLED_BY_ADMIN = "cancelled_by_admin"
    STATUS_FAILED = "failed"

    STATUS_CHOICES = [
        (STATUS_REQUESTED, "Requested"),
        (STATUS_ASSIGNED, "Assigned"),
        (STATUS_DRIVER_EN_ROUTE, "Driver En Route"),
        (STATUS_REACHED_PATIENT, "Reached Patient"),
        (STATUS_TRIP_STARTED, "Trip Started"),
        (STATUS_COMPLETED, "Completed"),
        (STATUS_CANCELLED_BY_ADMIN, "Cancelled By Admin"),
        (STATUS_FAILED, "Failed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    booking_code = models.CharField(
        max_length=30,
        unique=True,
        null=True,
        blank=True,
        editable=False,
    )

    patient_profile = models.ForeignKey(
        PublicProfile,
        on_delete=models.CASCADE,
        related_name="ambulance_bookings",
    )

    destination_hospital = models.ForeignKey(
        Hospital,
        on_delete=models.CASCADE,
        related_name="ambulance_bookings",
    )

    ambulance = models.ForeignKey(
        Ambulance,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="bookings",
    )

    driver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="driver_bookings",
    )

    emergency_trip = models.ForeignKey(
        EmergencyTrip,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="source_bookings",
    )

    pickup_address = models.TextField()
    pickup_lat = models.DecimalField(max_digits=10, decimal_places=7)
    pickup_lng = models.DecimalField(max_digits=10, decimal_places=7)

    ambulance_distance_km = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=30,
        choices=STATUS_CHOICES,
        default=STATUS_REQUESTED,
    )

    requested_at = models.DateTimeField(auto_now_add=True)
    assigned_at = models.DateTimeField(null=True, blank=True)
    driver_en_route_at = models.DateTimeField(null=True, blank=True)
    reached_patient_at = models.DateTimeField(null=True, blank=True)
    trip_started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    notes = models.TextField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def generate_booking_code(self):
        last_booking = (
            AmbulanceBooking.objects.exclude(booking_code__isnull=True)
            .exclude(booking_code="")
            .order_by("-created_at")
            .first()
        )

        if not last_booking or not last_booking.booking_code:
            next_number = 1
        else:
            try:
                last_number = int(last_booking.booking_code.replace("BOOK-", ""))
                next_number = last_number + 1
            except ValueError:
                next_number = AmbulanceBooking.objects.count() + 1

        return f"BOOK-{next_number:04d}"

    def save(self, *args, **kwargs):
        if not self.booking_code:
            self.booking_code = self.generate_booking_code()

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.booking_code} - {self.patient_profile.patient_code}"