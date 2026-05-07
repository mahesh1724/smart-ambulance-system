import math
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.ambulances.models import Ambulance
from apps.hospitals.models import Hospital
from apps.public_profiles.models import PublicProfile

from .models import AmbulanceBooking
from .serializers import (
    AmbulanceBookingSerializer,
    PublicAmbulanceBookingCreateSerializer,
)


def calculate_distance_km(lat1, lng1, lat2, lng2):
    earth_radius_km = 6371

    lat1 = math.radians(float(lat1))
    lng1 = math.radians(float(lng1))
    lat2 = math.radians(float(lat2))
    lng2 = math.radians(float(lng2))

    dlat = lat2 - lat1
    dlng = lng2 - lng1

    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    )

    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    return earth_radius_km * c


class AmbulanceBookingViewSet(viewsets.ModelViewSet):
    serializer_class = AmbulanceBookingSerializer

    def get_permissions(self):
        if self.action in ["create"]:
            return [AllowAny()]

        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user

        queryset = (
            AmbulanceBooking.objects.select_related(
                "patient_profile",
                "destination_hospital",
                "ambulance",
                "driver",
                "emergency_trip",
            )
            .all()
            .order_by("-created_at")
        )

        if not user or not user.is_authenticated:
            return AmbulanceBooking.objects.none()

        if user.is_superuser or user.role in ["admin", "dispatcher"]:
            return queryset

        if user.role == "driver":
            return queryset.filter(driver=user)

        if user.role == "hospital":
            if not user.linked_entity_id:
                return AmbulanceBooking.objects.none()

            return queryset.filter(destination_hospital_id=user.linked_entity_id)

        return AmbulanceBooking.objects.none()

    def find_nearest_available_ambulance(self, pickup_lat, pickup_lng):
        available_ambulances = Ambulance.objects.filter(
            status=Ambulance.STATUS_AVAILABLE,
            driver__isnull=False,
            current_lat__isnull=False,
            current_lng__isnull=False,
        ).select_related("driver")

        nearest_ambulance = None
        nearest_distance = None

        for ambulance in available_ambulances:
            driver = ambulance.driver
            driver_profile = getattr(driver, "driver_profile", None)

            if not driver_profile:
                continue

            if not driver_profile.is_on_duty:
                continue

            if not driver_profile.is_fully_verified_for_trips:
                continue

            distance = calculate_distance_km(
                pickup_lat,
                pickup_lng,
                ambulance.current_lat,
                ambulance.current_lng,
            )

            if nearest_distance is None or distance < nearest_distance:
                nearest_distance = distance
                nearest_ambulance = ambulance

        if not nearest_ambulance:
            return None, None

        distance_decimal = Decimal(nearest_distance).quantize(Decimal("0.01"))

        return nearest_ambulance, distance_decimal

    def create(self, request, *args, **kwargs):
        serializer = PublicAmbulanceBookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        patient_profile_id = serializer.validated_data["patient_profile"]
        hospital_id = serializer.validated_data["destination_hospital"]

        patient_profile = PublicProfile.objects.filter(
            id=patient_profile_id,
            is_active=True,
        ).first()

        if not patient_profile:
            return Response(
                {"detail": "Patient profile not found or inactive."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not patient_profile.phone_verified:
            return Response(
                {
                    "detail": (
                        "Please verify your phone number before booking an ambulance."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        destination_hospital = Hospital.objects.filter(
            id=hospital_id,
        ).first()

        if not destination_hospital:
            return Response(
                {"detail": "Selected hospital not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if destination_hospital.status == getattr(
            destination_hospital,
            "STATUS_INACTIVE",
            "inactive",
        ):
            return Response(
                {"detail": "Selected hospital is inactive."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if destination_hospital.emergency_beds_available <= 0:
            return Response(
                {
                    "detail": (
                        "Selected hospital has no emergency beds available. "
                        "Please select another hospital."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        pickup_lat = serializer.validated_data.get("pickup_lat")
        pickup_lng = serializer.validated_data.get("pickup_lng")
        pickup_address = serializer.validated_data.get("pickup_address")

        if pickup_lat is None:
            pickup_lat = patient_profile.lat

        if pickup_lng is None:
            pickup_lng = patient_profile.lng

        if not pickup_address:
            pickup_address = patient_profile.address or "Patient saved location"

        if pickup_lat is None or pickup_lng is None:
            return Response(
                {
                    "detail": (
                        "Pickup latitude and longitude are required. "
                        "Please save your current location or complete your profile."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        active_booking_exists = AmbulanceBooking.objects.filter(
            patient_profile=patient_profile,
            status__in=[
                AmbulanceBooking.STATUS_REQUESTED,
                AmbulanceBooking.STATUS_ASSIGNED,
                AmbulanceBooking.STATUS_DRIVER_EN_ROUTE,
                AmbulanceBooking.STATUS_REACHED_PATIENT,
            ],
        ).exists()

        if active_booking_exists:
            return Response(
                {
                    "detail": (
                        "You already have an active ambulance booking. "
                        "Please wait until it is completed."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            ambulance, distance_km = self.find_nearest_available_ambulance(
                pickup_lat,
                pickup_lng,
            )

            if not ambulance:
                return Response(
                    {
                        "detail": (
                            "No available verified on-duty ambulance driver found near you."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            locked_ambulance = Ambulance.objects.select_for_update().get(
                id=ambulance.id
            )

            if locked_ambulance.status != Ambulance.STATUS_AVAILABLE:
                return Response(
                    {
                        "detail": (
                            "Nearest ambulance was just assigned to another booking. "
                            "Please try again."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            booking = AmbulanceBooking.objects.create(
                patient_profile=patient_profile,
                destination_hospital=destination_hospital,
                ambulance=locked_ambulance,
                driver=locked_ambulance.driver,
                pickup_address=pickup_address,
                pickup_lat=pickup_lat,
                pickup_lng=pickup_lng,
                ambulance_distance_km=distance_km,
                status=AmbulanceBooking.STATUS_ASSIGNED,
                assigned_at=timezone.now(),
            )

            locked_ambulance.status = Ambulance.STATUS_DISPATCHED
            locked_ambulance.save(update_fields=["status", "updated_at"])

        response_serializer = self.get_serializer(booking)

        return Response(
            {
                "message": (
                    "Nearest ambulance assigned successfully. "
                    "Driver will go to your pickup location."
                ),
                "booking": response_serializer.data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["get"], url_path="driver-active")
    def driver_active(self, request):
        user = request.user

        if user.role != "driver" and not user.is_superuser:
            return Response(
                {"detail": "Only drivers can access driver bookings."},
                status=status.HTTP_403_FORBIDDEN,
            )

        bookings = self.get_queryset().filter(
            status__in=[
                AmbulanceBooking.STATUS_ASSIGNED,
                AmbulanceBooking.STATUS_DRIVER_EN_ROUTE,
                AmbulanceBooking.STATUS_REACHED_PATIENT,
            ]
        )

        serializer = self.get_serializer(bookings, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="driver-en-route")
    def driver_en_route(self, request, pk=None):
        booking = self.get_object()
        user = request.user

        if user.role != "driver" and not user.is_superuser:
            return Response(
                {"detail": "Only drivers can update this booking."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not user.is_superuser and booking.driver_id != user.id:
            return Response(
                {"detail": "You can update only your assigned booking."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if booking.status not in [
            AmbulanceBooking.STATUS_ASSIGNED,
            AmbulanceBooking.STATUS_DRIVER_EN_ROUTE,
        ]:
            return Response(
                {"detail": "This booking cannot be marked as driver en route."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        booking.status = AmbulanceBooking.STATUS_DRIVER_EN_ROUTE
        booking.driver_en_route_at = timezone.now()
        booking.save(update_fields=["status", "driver_en_route_at", "updated_at"])

        serializer = self.get_serializer(booking)

        return Response(
            {
                "message": "Driver marked as en route to patient.",
                "booking": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="reached-patient")
    def reached_patient(self, request, pk=None):
        booking = self.get_object()
        user = request.user

        if user.role != "driver" and not user.is_superuser:
            return Response(
                {"detail": "Only drivers can update this booking."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not user.is_superuser and booking.driver_id != user.id:
            return Response(
                {"detail": "You can update only your assigned booking."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if booking.status not in [
            AmbulanceBooking.STATUS_ASSIGNED,
            AmbulanceBooking.STATUS_DRIVER_EN_ROUTE,
            AmbulanceBooking.STATUS_REACHED_PATIENT,
        ]:
            return Response(
                {"detail": "This booking cannot be marked as reached patient."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        booking.status = AmbulanceBooking.STATUS_REACHED_PATIENT
        booking.reached_patient_at = timezone.now()
        booking.save(update_fields=["status", "reached_patient_at", "updated_at"])

        serializer = self.get_serializer(booking)

        return Response(
            {
                "message": (
                    "Patient reached successfully. "
                    "Now create/start emergency trip with pre-filled booking data."
                ),
                "booking": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="mark-trip-started")
    def mark_trip_started(self, request, pk=None):
        booking = self.get_object()
        user = request.user

        if user.role != "driver" and not user.is_superuser:
            return Response(
                {"detail": "Only drivers can update this booking."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not user.is_superuser and booking.driver_id != user.id:
            return Response(
                {"detail": "You can update only your assigned booking."},
                status=status.HTTP_403_FORBIDDEN,
            )

        trip_id = request.data.get("trip_id")

        booking.status = AmbulanceBooking.STATUS_TRIP_STARTED
        booking.trip_started_at = timezone.now()

        if trip_id:
            booking.emergency_trip_id = trip_id

        booking.save(
            update_fields=[
                "status",
                "trip_started_at",
                "emergency_trip",
                "updated_at",
            ]
        )

        serializer = self.get_serializer(booking)

        return Response(
            {
                "message": "Booking marked as trip started.",
                "booking": serializer.data,
            },
            status=status.HTTP_200_OK,
        )