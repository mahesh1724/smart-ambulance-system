import uuid
from django.db import models
from django.conf import settings

from apps.ambulances.models import Ambulance
from apps.hospitals.models import Hospital
from apps.signals.models import TrafficSignal


class EmergencyTrip(models.Model):
    STATUS_CREATED = "created"
    STATUS_EN_ROUTE_PICKUP = "en_route_pickup"
    STATUS_EN_ROUTE_HOSPITAL = "en_route_hospital"
    STATUS_ARRIVED = "arrived"
    STATUS_CLOSED = "closed"
    STATUS_CANCELLED = "cancelled"

    STATUS_CHOICES = [
        (STATUS_CREATED, "Created"),
        (STATUS_EN_ROUTE_PICKUP, "En Route Pickup"),
        (STATUS_EN_ROUTE_HOSPITAL, "En Route Hospital"),
        (STATUS_ARRIVED, "Arrived"),
        (STATUS_CLOSED, "Closed"),
        (STATUS_CANCELLED, "Cancelled"),
    ]

    SEVERITY_CRITICAL = "critical"
    SEVERITY_SERIOUS = "serious"
    SEVERITY_NORMAL = "normal"

    SEVERITY_CHOICES = [
        (SEVERITY_CRITICAL, "Critical"),
        (SEVERITY_SERIOUS, "Serious"),
        (SEVERITY_NORMAL, "Normal"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    ambulance = models.ForeignKey(
        Ambulance,
        on_delete=models.CASCADE,
        related_name="trips"
    )

    created_by_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_trips"
    )

    patient_reference = models.CharField(max_length=100, null=True, blank=True)

    severity = models.CharField(
        max_length=20,
        choices=SEVERITY_CHOICES,
        default=SEVERITY_SERIOUS
    )

    pickup_address = models.TextField()
    pickup_lat = models.DecimalField(max_digits=9, decimal_places=6)
    pickup_lng = models.DecimalField(max_digits=9, decimal_places=6)

    destination_hospital = models.ForeignKey(
        Hospital,
        on_delete=models.CASCADE,
        related_name="incoming_trips"
    )

    hospital_bed_reserved = models.BooleanField(default=False)

    route_polyline = models.TextField(null=True, blank=True)
    route_distance_km = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True
    )

    estimated_arrival_minutes = models.PositiveIntegerField(null=True, blank=True)

    status = models.CharField(
        max_length=30,
        choices=STATUS_CHOICES,
        default=STATUS_CREATED
    )

    started_at = models.DateTimeField(null=True, blank=True)
    arrived_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.ambulance.vehicle_number} → {self.destination_hospital.name}"


class TripRouteSignal(models.Model):
    STATUS_UPCOMING = "upcoming"
    STATUS_ACTIVE = "active"
    STATUS_CLEARED = "cleared"
    STATUS_CROSSED = "crossed"
    STATUS_SKIPPED = "skipped"
    STATUS_FAILED = "failed"

    STATUS_CHOICES = [
        (STATUS_UPCOMING, "Upcoming"),
        (STATUS_ACTIVE, "Active"),
        (STATUS_CLEARED, "Cleared"),
        (STATUS_CROSSED, "Crossed"),
        (STATUS_SKIPPED, "Skipped"),
        (STATUS_FAILED, "Failed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    trip = models.ForeignKey(
        EmergencyTrip,
        on_delete=models.CASCADE,
        related_name="route_signals"
    )

    signal = models.ForeignKey(
        TrafficSignal,
        on_delete=models.CASCADE,
        related_name="trip_route_signals"
    )

    police_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="route_signal_assignments"
    )

    sequence_order = models.PositiveIntegerField(default=1)

    distance_from_pickup_km = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_UPCOMING
    )

    alert_created = models.BooleanField(default=False)

    activated_at = models.DateTimeField(null=True, blank=True)
    cleared_at = models.DateTimeField(null=True, blank=True)
    crossed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("trip", "signal")
        ordering = ["sequence_order", "created_at"]

    def __str__(self):
        return f"{self.trip} - {self.signal.junction_name} - {self.status}"