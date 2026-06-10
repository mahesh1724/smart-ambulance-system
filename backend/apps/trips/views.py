import json
import math
import urllib.parse
import urllib.request
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.signals.models import TrafficSignal
from apps.users.models import DriverProfile

from .models import EmergencyTrip, TripRouteSignal
from .serializers import EmergencyTripSerializer


def calculate_distance_meters(lat1, lng1, lat2, lng2):
    earth_radius = 6371000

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

    return earth_radius * c


def distance_point_to_segment_meters(
    point_lat,
    point_lng,
    start_lat,
    start_lng,
    end_lat,
    end_lng,
):
    point_lat = float(point_lat)
    point_lng = float(point_lng)
    start_lat = float(start_lat)
    start_lng = float(start_lng)
    end_lat = float(end_lat)
    end_lng = float(end_lng)

    mean_lat = math.radians((start_lat + end_lat) / 2)
    meters_per_degree_lat = 111320
    meters_per_degree_lng = 111320 * math.cos(mean_lat)

    px = point_lng * meters_per_degree_lng
    py = point_lat * meters_per_degree_lat

    sx = start_lng * meters_per_degree_lng
    sy = start_lat * meters_per_degree_lat

    ex = end_lng * meters_per_degree_lng
    ey = end_lat * meters_per_degree_lat

    dx = ex - sx
    dy = ey - sy

    if dx == 0 and dy == 0:
        return calculate_distance_meters(
            point_lat,
            point_lng,
            start_lat,
            start_lng,
        )

    t = ((px - sx) * dx + (py - sy) * dy) / (dx * dx + dy * dy)
    t = max(0, min(1, t))

    closest_x = sx + t * dx
    closest_y = sy + t * dy

    return math.sqrt((px - closest_x) ** 2 + (py - closest_y) ** 2)


def distance_point_to_polyline_meters(point_lat, point_lng, route_points):
    if not route_points:
        return None

    if len(route_points) == 1:
        return calculate_distance_meters(
            point_lat,
            point_lng,
            route_points[0][0],
            route_points[0][1],
        )

    min_distance = None

    for index in range(len(route_points) - 1):
        start_lat, start_lng = route_points[index]
        end_lat, end_lng = route_points[index + 1]

        distance = distance_point_to_segment_meters(
            point_lat,
            point_lng,
            start_lat,
            start_lng,
            end_lat,
            end_lng,
        )

        if min_distance is None or distance < min_distance:
            min_distance = distance

    return min_distance


def get_osrm_route(pickup_lat, pickup_lng, hospital_lat, hospital_lng):
    try:
        coordinates = f"{pickup_lng},{pickup_lat};{hospital_lng},{hospital_lat}"

        query = urllib.parse.urlencode(
            {
                "overview": "full",
                "geometries": "geojson",
            }
        )

        url = (
            "https://router.project-osrm.org/route/v1/driving/"
            f"{coordinates}?{query}"
        )

        with urllib.request.urlopen(url, timeout=10) as response:
            data = json.loads(response.read().decode("utf-8"))

        routes = data.get("routes", [])

        if not routes:
            return None

        route = routes[0]
        geometry = route.get("geometry", {})
        coordinates = geometry.get("coordinates", [])

        route_points = []

        for lng, lat in coordinates:
            route_points.append([lat, lng])

        distance_km = Decimal(route.get("distance", 0) / 1000).quantize(
            Decimal("0.01")
        )
        duration_minutes = math.ceil(route.get("duration", 0) / 60)

        return {
            "route_points": route_points,
            "distance_km": distance_km,
            "duration_minutes": duration_minutes,
        }

    except Exception:
        return None


def get_fallback_route(pickup_lat, pickup_lng, hospital_lat, hospital_lng):
    distance_km = Decimal(
        calculate_distance_meters(
            pickup_lat,
            pickup_lng,
            hospital_lat,
            hospital_lng,
        )
        / 1000
    ).quantize(Decimal("0.01"))

    return {
        "route_points": [
            [float(pickup_lat), float(pickup_lng)],
            [float(hospital_lat), float(hospital_lng)],
        ],
        "distance_km": distance_km,
        "duration_minutes": None,
    }


def prepare_trip_route(trip):
    pickup_lat = trip.pickup_lat
    pickup_lng = trip.pickup_lng
    hospital_lat = trip.destination_hospital.lat
    hospital_lng = trip.destination_hospital.lng

    route_data = get_osrm_route(
        pickup_lat,
        pickup_lng,
        hospital_lat,
        hospital_lng,
    )

    if route_data is None:
        route_data = get_fallback_route(
            pickup_lat,
            pickup_lng,
            hospital_lat,
            hospital_lng,
        )

    trip.route_polyline = json.dumps(route_data["route_points"])
    trip.route_distance_km = route_data["distance_km"]

    if route_data["duration_minutes"]:
        trip.estimated_arrival_minutes = route_data["duration_minutes"]

    trip.save(
        update_fields=[
            "route_polyline",
            "route_distance_km",
            "estimated_arrival_minutes",
            "updated_at",
        ]
    )

    return route_data


def create_route_signals_for_trip(trip):
    ROUTE_SIGNAL_DISTANCE_METERS = 5000

    route_data = prepare_trip_route(trip)
    route_points = route_data["route_points"]

    active_signals = TrafficSignal.objects.filter(is_active=True).select_related(
        "police_user"
    )

    matched_signals = []

    for signal in active_signals:
        distance_to_route = distance_point_to_polyline_meters(
            signal.lat,
            signal.lng,
            route_points,
        )

        if (
            distance_to_route is not None
            and distance_to_route <= ROUTE_SIGNAL_DISTANCE_METERS
        ):
            distance_from_pickup = calculate_distance_meters(
                trip.pickup_lat,
                trip.pickup_lng,
                signal.lat,
                signal.lng,
            )

            matched_signals.append(
                {
                    "signal": signal,
                    "distance_to_route": distance_to_route,
                    "distance_from_pickup": distance_from_pickup,
                }
            )

    matched_signals.sort(key=lambda item: item["distance_from_pickup"])

    created_route_signals = []

    for index, item in enumerate(matched_signals, start=1):
        signal = item["signal"]

        distance_from_pickup_km = Decimal(
            item["distance_from_pickup"] / 1000
        ).quantize(Decimal("0.01"))

        route_signal, created = TripRouteSignal.objects.get_or_create(
            trip=trip,
            signal=signal,
            defaults={
                "police_user": signal.police_user,
                "sequence_order": index,
                "distance_from_pickup_km": distance_from_pickup_km,
                "status": TripRouteSignal.STATUS_UPCOMING,
            },
        )

        if created:
            created_route_signals.append(route_signal)
        else:
            route_signal.police_user = signal.police_user
            route_signal.sequence_order = index
            route_signal.distance_from_pickup_km = distance_from_pickup_km
            route_signal.status = TripRouteSignal.STATUS_UPCOMING
            route_signal.alert_created = False

            route_signal.save(
                update_fields=[
                    "police_user",
                    "sequence_order",
                    "distance_from_pickup_km",
                    "status",
                    "alert_created",
                ]
            )

            created_route_signals.append(route_signal)

    return created_route_signals


class EmergencyTripViewSet(viewsets.ModelViewSet):
    serializer_class = EmergencyTripSerializer
    permission_classes = [IsAuthenticated]

    ACTIVE_TRIP_STATUSES = [
        EmergencyTrip.STATUS_CREATED,
        EmergencyTrip.STATUS_EN_ROUTE_PICKUP,
        EmergencyTrip.STATUS_EN_ROUTE_HOSPITAL,
    ]

    LOCKED_TRIP_STATUSES = [
        EmergencyTrip.STATUS_CLOSED,
        EmergencyTrip.STATUS_CANCELLED,
    ]

    STOP_TRACKING_STATUSES = [
        EmergencyTrip.STATUS_ARRIVED,
        EmergencyTrip.STATUS_CLOSED,
        EmergencyTrip.STATUS_CANCELLED,
    ]

    DEPARTMENT_HEAD_ROLES = [
        "head_ambulances",
        "head_hospitals",
        "head_police",
    ]

    def get_queryset(self):
        user = self.request.user

        base_queryset = (
            EmergencyTrip.objects.select_related(
                "ambulance",
                "ambulance__driver",
                "destination_hospital",
                "created_by_user",
            )
            .prefetch_related(
                "route_signals",
                "route_signals__signal",
                "route_signals__police_user",
            )
            .all()
            .order_by("-created_at")
        )

        if user.is_superuser or user.role in [
            "admin",
            "dispatcher",
            "head_ambulances",
            "head_hospitals",
            "head_police",
        ]:
            return base_queryset

        if user.role == "driver":
            return base_queryset.filter(ambulance__driver=user)

        if user.role == "hospital":
            if not user.linked_entity_id:
                return EmergencyTrip.objects.none()

            return base_queryset.filter(destination_hospital_id=user.linked_entity_id)

        if user.role == "police":
            return base_queryset.filter(
                route_signals__police_user=user,
                route_signals__status__in=[
                    TripRouteSignal.STATUS_UPCOMING,
                    TripRouteSignal.STATUS_ACTIVE,
                ],
            ).distinct()

        return EmergencyTrip.objects.none()

    def validate_driver_trip_verification(self, driver_user):
        profile = getattr(driver_user, "driver_profile", None)

        if not profile:
            raise PermissionDenied(
                f"Driver profile not found for {driver_user.full_name}. Please contact admin."
            )

        if not profile.is_on_duty:
            raise PermissionDenied(
                f"Cannot create trip. Driver {driver_user.full_name} is currently off duty."
            )

        if not driver_user.profile_picture:
            raise PermissionDenied(
                f"Cannot create trip. Driver {driver_user.full_name} has not uploaded profile picture."
            )

        if not driver_user.profile_picture_locked:
            raise PermissionDenied(
                f"Cannot create trip. Driver {driver_user.full_name} profile picture upload is not completed."
            )

        if not profile.aadhaar_verified:
            raise PermissionDenied(
                f"Cannot create trip. Driver {driver_user.full_name} Aadhaar name is not verified."
            )

        if not profile.aadhaar_verified_name:
            raise PermissionDenied(
                f"Cannot create trip. Driver {driver_user.full_name} Aadhaar verified name is missing."
            )

        if (
            profile.aadhaar_verified_name.strip().lower()
            != driver_user.full_name.strip().lower()
        ):
            raise PermissionDenied(
                f"Cannot create trip. Driver {driver_user.full_name} Aadhaar verified name does not match registered name."
            )

        if profile.face_verification_status != DriverProfile.VIDEO_STATUS_APPROVED:
            if profile.face_verification_status == DriverProfile.VIDEO_STATUS_SUBMITTED:
                raise PermissionDenied(
                    f"Cannot create trip. Driver {driver_user.full_name} face verification video is submitted but not approved yet."
                )

            if profile.face_verification_status == DriverProfile.VIDEO_STATUS_REJECTED:
                raise PermissionDenied(
                    f"Cannot create trip. Driver {driver_user.full_name} face verification video was rejected."
                )

            raise PermissionDenied(
                f"Cannot create trip. Driver {driver_user.full_name} face verification video is not approved."
            )

        if not profile.is_fully_verified_for_trips:
            raise PermissionDenied(
                f"Cannot create trip. Driver {driver_user.full_name} is not fully verified for trips."
            )

    def validate_selected_ambulance_driver(self, ambulance):
        if not ambulance:
            raise PermissionDenied("Ambulance is required.")

        if not ambulance.driver:
            raise PermissionDenied(
                "Selected ambulance has no driver assigned. Please assign a driver first."
            )

        driver_user = ambulance.driver

        self.validate_driver_trip_verification(driver_user)

        return driver_user

    def validate_no_active_trip_for_ambulance(self, ambulance):
        active_trip_exists = EmergencyTrip.objects.filter(
            ambulance=ambulance,
            status__in=self.ACTIVE_TRIP_STATUSES,
        ).exists()

        if active_trip_exists:
            raise ValidationError(
                {
                    "detail": (
                        "This ambulance already has an active trip. "
                        "Please mark the current trip as arrived, closed, or cancelled first."
                    )
                }
            )

    def validate_destination_hospital_available(self, hospital):
        if not hospital:
            raise PermissionDenied("Destination hospital is required.")

        hospital_on_hold_status = getattr(hospital, "STATUS_ON_HOLD", "on_hold")

        if getattr(hospital, "is_on_hold", False) or hospital.status == hospital_on_hold_status:
            reason = getattr(hospital, "hold_reason", "") or "Complaint/hold active."

            raise PermissionDenied(
                (
                    f"Cannot create trip. {hospital.name} is currently ON HOLD. "
                    f"Reason: {reason}"
                )
            )

        if hospital.status == hospital.STATUS_INACTIVE:
            raise PermissionDenied(
                f"Cannot create trip. {hospital.name} is inactive."
            )

        if hospital.emergency_beds_available <= 0:
            raise PermissionDenied(
                (
                    f"Cannot create trip. {hospital.name} has no emergency beds "
                    "available. Please select another hospital."
                )
            )

    def reserve_hospital_bed(self, hospital):
        self.validate_destination_hospital_available(hospital)

        hospital.emergency_beds_available -= 1

        if hospital.emergency_beds_available == 0:
            hospital.status = hospital.STATUS_FULL

        hospital.save(
            update_fields=[
                "emergency_beds_available",
                "status",
                "updated_at",
            ]
        )

        return hospital

    def create(self, request, *args, **kwargs):
        user = request.user
        data = request.data.copy()

        if user.role in self.DEPARTMENT_HEAD_ROLES:
            return Response(
                {"detail": "Department heads can only view emergency trips."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if user.role == "police":
            return Response(
                {"detail": "Traffic police cannot create emergency trips."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if user.role == "driver" and not user.is_superuser:
            assigned_ambulance = getattr(user, "assigned_ambulance", None)

            if not assigned_ambulance:
                from apps.ambulances.models import Ambulance

                assigned_ambulance = Ambulance.objects.filter(driver=user).first()

            if not assigned_ambulance:
                return Response(
                    {"detail": "No ambulance assigned to this driver."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            self.validate_driver_trip_verification(user)
            self.validate_no_active_trip_for_ambulance(assigned_ambulance)

            data["ambulance"] = assigned_ambulance.id

        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)

        ambulance = serializer.validated_data.get("ambulance")
        destination_hospital = serializer.validated_data.get("destination_hospital")

        self.validate_selected_ambulance_driver(ambulance)
        self.validate_no_active_trip_for_ambulance(ambulance)

        if user.role == "hospital":
            if not user.linked_entity_id:
                return Response(
                    {
                        "detail": (
                            "This hospital staff account is not linked to any hospital."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not destination_hospital or str(destination_hospital.id) != str(
                user.linked_entity_id
            ):
                return Response(
                    {
                        "detail": (
                            "Hospital staff can create trips only for their linked hospital."
                        )
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )

        with transaction.atomic():
            locked_hospital = (
                destination_hospital.__class__.objects.select_for_update().get(
                    id=destination_hospital.id
                )
            )

            self.reserve_hospital_bed(locked_hospital)

            trip = serializer.save(
                created_by_user=user,
                destination_hospital=locked_hospital,
                status=EmergencyTrip.STATUS_CREATED,
                started_at=timezone.now(),
                hospital_bed_reserved=True,
            )

            ambulance.status = ambulance.STATUS_DISPATCHED
            ambulance.save(update_fields=["status", "updated_at"])

        created_route_signals = create_route_signals_for_trip(trip)

        response_serializer = self.get_serializer(trip)

        return Response(
            {
                **response_serializer.data,
                "route_signal_count": len(created_route_signals),
                "message": (
                    "Emergency trip created successfully. "
                    "One hospital emergency bed has been reserved. "
                    "Driver live tracking should now start automatically from frontend."
                ),
            },
            status=status.HTTP_201_CREATED,
        )

    def perform_create(self, serializer):
        raise NotImplementedError("Use create() method for trip creation.")

    @action(detail=True, methods=["patch"], url_path="status")
    def update_status(self, request, pk=None):
        trip = self.get_object()
        user = request.user
        new_status = request.data.get("status")

        if user.role in self.DEPARTMENT_HEAD_ROLES:
            return Response(
                {"error": "Department heads can only view emergency trips."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if trip.status in self.LOCKED_TRIP_STATUSES:
            return Response(
                {
                    "error": (
                        "This trip is already closed or cancelled. "
                        "Status cannot be changed for security reasons."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        allowed_statuses = [
            EmergencyTrip.STATUS_CREATED,
            EmergencyTrip.STATUS_EN_ROUTE_PICKUP,
            EmergencyTrip.STATUS_EN_ROUTE_HOSPITAL,
            EmergencyTrip.STATUS_ARRIVED,
            EmergencyTrip.STATUS_CLOSED,
            EmergencyTrip.STATUS_CANCELLED,
        ]

        if not new_status:
            return Response(
                {"error": "Status is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_status not in allowed_statuses:
            return Response(
                {"error": "Invalid trip status."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if user.role == "police":
            return Response(
                {"error": "Traffic police cannot update trip status."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if user.role == "driver" and not user.is_superuser:
            if trip.ambulance.driver_id != user.id:
                return Response(
                    {"error": "You can update only your assigned ambulance trip."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        if user.role == "hospital":
            if str(trip.destination_hospital_id) != str(user.linked_entity_id):
                return Response(
                    {"error": "You can update only trips linked to your hospital."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        trip.status = new_status

        if new_status == EmergencyTrip.STATUS_ARRIVED:
            trip.arrived_at = timezone.now()

        if new_status in [
            EmergencyTrip.STATUS_CLOSED,
            EmergencyTrip.STATUS_CANCELLED,
        ]:
            trip.closed_at = timezone.now()

        with transaction.atomic():
            trip.save(
                update_fields=[
                    "status",
                    "arrived_at",
                    "closed_at",
                    "updated_at",
                ]
            )

            if new_status in [
                EmergencyTrip.STATUS_ARRIVED,
                EmergencyTrip.STATUS_CLOSED,
                EmergencyTrip.STATUS_CANCELLED,
            ]:
                ambulance = trip.ambulance
                ambulance.status = ambulance.STATUS_AVAILABLE
                ambulance.save(update_fields=["status", "updated_at"])

                try:
                    from apps.bookings.models import AmbulanceBooking

                    AmbulanceBooking.objects.filter(emergency_trip=trip).update(
                        status=(
                            AmbulanceBooking.STATUS_COMPLETED
                            if new_status == EmergencyTrip.STATUS_CLOSED
                            else AmbulanceBooking.STATUS_CANCELLED_BY_ADMIN
                        ),
                        completed_at=(
                            timezone.now()
                            if new_status == EmergencyTrip.STATUS_CLOSED
                            else None
                        ),
                        cancelled_at=(
                            timezone.now()
                            if new_status == EmergencyTrip.STATUS_CANCELLED
                            else None
                        ),
                        updated_at=timezone.now(),
                    )
                except Exception:
                    pass

        serializer = self.get_serializer(trip)

        return Response(
            {
                **serializer.data,
                "message": (
                    "Trip status updated successfully. Ambulance is now available again."
                    if new_status
                    in [
                        EmergencyTrip.STATUS_ARRIVED,
                        EmergencyTrip.STATUS_CLOSED,
                        EmergencyTrip.STATUS_CANCELLED,
                    ]
                    else "Trip status updated successfully."
                ),
            },
            status=status.HTTP_200_OK,
        )

    def destroy(self, request, *args, **kwargs):
        user = request.user

        if user.role in self.DEPARTMENT_HEAD_ROLES:
            return Response(
                {"detail": "Department heads can only view emergency trips."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not (
            user.is_superuser
            or user.role == "admin"
            or user.role == "dispatcher"
        ):
            return Response(
                {"detail": "You do not have permission to delete emergency trips."},
                status=status.HTTP_403_FORBIDDEN,
            )

        return super().destroy(request, *args, **kwargs)