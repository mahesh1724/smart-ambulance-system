import math

from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.response import Response

from apps.users.permissions import IsAdminDispatcherOrDriver
from apps.alerts.models import SignalAlert
from apps.trips.models import TripRouteSignal

from .models import AmbulanceTelemetry
from .serializers import AmbulanceTelemetrySerializer


def calculate_distance_meters(lat1, lng1, lat2, lng2):
    """
    Haversine formula to calculate distance between two GPS points in meters.
    """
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


class AmbulanceTelemetryViewSet(viewsets.ModelViewSet):
    serializer_class = AmbulanceTelemetrySerializer
    permission_classes = [IsAdminDispatcherOrDriver]

    # Alert will be generated when ambulance is within 5 KM from signal.
    ALERT_DISTANCE_METERS = 5000

    # Signal will be marked crossed and alert auto-cleared within 80 meters.
    CROSSED_DISTANCE_METERS = 80

    # Frontend Trips.jsx stops tracking for these statuses.
    STOP_TRACKING_TRIP_STATUSES = ["arrived", "closed", "cancelled"]

    # Only these trips should accept driver telemetry.
    ACTIVE_TRACKING_TRIP_STATUSES = [
        "created",
        "en_route_pickup",
        "en_route_hospital",
    ]

    def get_queryset(self):
        user = self.request.user

        base_queryset = (
            AmbulanceTelemetry.objects.select_related(
                "ambulance",
                "trip",
            )
            .all()
            .order_by("-received_at")
        )

        if user.is_superuser or user.role in ["admin", "dispatcher"]:
            # Admin/dispatcher can monitor telemetry history only.
            return base_queryset

        if user.role == "driver":
            # Driver can see only own ambulance telemetry.
            return base_queryset.filter(ambulance__driver=user)

        if user.role == "hospital":
            linked_hospital_id = getattr(user, "linked_entity_id", None)

            if linked_hospital_id:
                return base_queryset.filter(
                    trip__destination_hospital_id=linked_hospital_id
                )

            return AmbulanceTelemetry.objects.none()

        if user.role == "police":
            # Police can see telemetry only for trips related to their assigned route signals.
            return base_queryset.filter(
                trip__route_signals__police_user=user
            ).distinct()

        return AmbulanceTelemetry.objects.none()

    def create(self, request, *args, **kwargs):
        user = request.user

        # Important:
        # Admin/dispatcher should NOT manually send telemetry.
        # Telemetry must come only from driver automatic tracking in Trips.jsx.
        if not user.is_authenticated or user.role != "driver":
            return Response(
                {
                    "detail": (
                        "Telemetry is automatic and can be sent only by the ambulance driver. "
                        "Admin/dispatcher can monitor telemetry but cannot create it manually."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        ambulance = serializer.validated_data.get("ambulance")
        trip = serializer.validated_data.get("trip")

        if not ambulance:
            return Response(
                {"detail": "Ambulance is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if ambulance.driver_id != user.id:
            return Response(
                {
                    "detail": (
                        "You can send telemetry only for your assigned ambulance."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if not trip:
            return Response(
                {"detail": "Active trip is required for automatic tracking."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if trip.ambulance_id != ambulance.id:
            return Response(
                {
                    "detail": (
                        "Telemetry ambulance does not match the selected trip ambulance."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if trip.status in self.STOP_TRACKING_TRIP_STATUSES:
            return Response(
                {
                    "detail": (
                        "This trip is already arrived, closed, or cancelled. "
                        "Live tracking is stopped."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if trip.status not in self.ACTIVE_TRACKING_TRIP_STATUSES:
            return Response(
                {
                    "detail": "Telemetry can be sent only for an active trip."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        telemetry = serializer.save()

        ambulance.current_lat = telemetry.lat
        ambulance.current_lng = telemetry.lng
        ambulance.last_ping_at = timezone.now()

        if trip.status in self.ACTIVE_TRACKING_TRIP_STATUSES:
            ambulance.status = ambulance.STATUS_DISPATCHED

        ambulance.save(
            update_fields=[
                "current_lat",
                "current_lng",
                "last_ping_at",
                "status",
                "updated_at",
            ]
        )

        auto_created_alerts = []
        skipped_alerts = []
        updated_route_signals = []

        route_signals = (
            TripRouteSignal.objects.select_related(
                "signal",
                "police_user",
                "trip",
                "trip__ambulance",
            )
            .filter(
                trip=trip,
                status__in=[
                    TripRouteSignal.STATUS_UPCOMING,
                    TripRouteSignal.STATUS_ACTIVE,
                ],
            )
            .order_by("sequence_order")
        )

        for route_signal in route_signals:
            signal = route_signal.signal
            police_user = route_signal.police_user or signal.police_user

            distance = calculate_distance_meters(
                telemetry.lat,
                telemetry.lng,
                signal.lat,
                signal.lng,
            )

            # ------------------------------------------------------------
            # 1. If ambulance reached/crossed the signal, mark crossed first.
            # This prevents the same signal from getting future notifications.
            # ------------------------------------------------------------
            if distance <= self.CROSSED_DISTANCE_METERS:
                if route_signal.status != TripRouteSignal.STATUS_CROSSED:
                    route_signal.status = TripRouteSignal.STATUS_CROSSED
                    route_signal.crossed_at = timezone.now()
                    route_signal.save(
                        update_fields=[
                            "status",
                            "crossed_at",
                        ]
                    )

                    SignalAlert.objects.filter(
                        trip=trip,
                        signal=signal,
                    ).exclude(
                        alert_status__in=[
                            SignalAlert.STATUS_CLEARED,
                            SignalAlert.STATUS_FAILED,
                            SignalAlert.STATUS_SKIPPED,
                        ]
                    ).update(
                        alert_status=SignalAlert.STATUS_CLEARED,
                        cleared_at=timezone.now(),
                        remarks=(
                            "Auto-cleared because ambulance crossed this signal."
                        ),
                    )

                    updated_route_signals.append(
                        {
                            "route_signal_id": str(route_signal.id),
                            "signal_name": signal.junction_name,
                            "status": route_signal.status,
                            "distance_meters": int(distance),
                            "action": "crossed_and_cleared",
                        }
                    )

                # Once crossed, do not create a new alert for this signal again.
                continue

            # ------------------------------------------------------------
            # 2. Alert zone check: within 5000 meters.
            # ------------------------------------------------------------
            if distance > self.ALERT_DISTANCE_METERS:
                skipped_alerts.append(
                    {
                        "route_signal_id": str(route_signal.id),
                        "signal_name": signal.junction_name,
                        "reason": "Ambulance is not within alert distance.",
                        "distance_meters": int(distance),
                    }
                )
                continue

            # ------------------------------------------------------------
            # 3. Mark upcoming signal as active.
            # ------------------------------------------------------------
            if route_signal.status == TripRouteSignal.STATUS_UPCOMING:
                route_signal.status = TripRouteSignal.STATUS_ACTIVE
                route_signal.activated_at = timezone.now()
                route_signal.save(
                    update_fields=[
                        "status",
                        "activated_at",
                    ]
                )

                updated_route_signals.append(
                    {
                        "route_signal_id": str(route_signal.id),
                        "signal_name": signal.junction_name,
                        "status": route_signal.status,
                        "distance_meters": int(distance),
                        "action": "activated",
                    }
                )

            # ------------------------------------------------------------
            # 4. Skip if no police assigned.
            # ------------------------------------------------------------
            if not police_user:
                skipped_alerts.append(
                    {
                        "route_signal_id": str(route_signal.id),
                        "signal_name": signal.junction_name,
                        "reason": "No police assigned to this signal.",
                        "distance_meters": int(distance),
                    }
                )
                continue

            # ------------------------------------------------------------
            # 5. Skip if assigned police is off duty.
            # ------------------------------------------------------------
            if not police_user.police_is_on_duty:
                skipped_alerts.append(
                    {
                        "route_signal_id": str(route_signal.id),
                        "signal_name": signal.junction_name,
                        "police_name": police_user.full_name,
                        "police_employee_code": police_user.employee_code,
                        "reason": "Assigned police is off duty.",
                        "distance_meters": int(distance),
                    }
                )
                continue

            # ------------------------------------------------------------
            # 6. Skip duplicate alert.
            # One alert only per trip + signal.
            # Even if old alert was cleared, do not create again.
            # ------------------------------------------------------------
            existing_alert = SignalAlert.objects.filter(
                trip=trip,
                signal=signal,
            ).first()

            if existing_alert:
                skipped_alerts.append(
                    {
                        "route_signal_id": str(route_signal.id),
                        "signal_name": signal.junction_name,
                        "police_name": police_user.full_name,
                        "police_employee_code": police_user.employee_code,
                        "reason": "Alert already exists for this trip and signal.",
                        "existing_alert_status": existing_alert.alert_status,
                        "distance_meters": int(distance),
                    }
                )
                continue

            # ------------------------------------------------------------
            # 7. Create automatic signal alert.
            # ------------------------------------------------------------
            if trip.severity == "critical":
                priority = SignalAlert.PRIORITY_CRITICAL
            elif trip.severity == "serious":
                priority = SignalAlert.PRIORITY_HIGH
            else:
                priority = SignalAlert.PRIORITY_NORMAL

            alert = SignalAlert.objects.create(
                trip=trip,
                signal=signal,
                sent_to_user=police_user,
                eta_seconds=120,
                priority_level=priority,
                alert_status=SignalAlert.STATUS_PENDING,
                remarks=(
                    f"Route-based auto alert. Ambulance is approximately "
                    f"{int(distance)} meters from {signal.junction_name}. "
                    f"Duty officer: "
                    f"{police_user.police_duty_officer_name or police_user.full_name}."
                ),
            )

            route_signal.police_user = police_user
            route_signal.alert_created = True
            route_signal.save(
                update_fields=[
                    "police_user",
                    "alert_created",
                ]
            )

            auto_created_alerts.append(
                {
                    "alert_id": str(alert.id),
                    "route_signal_id": str(route_signal.id),
                    "signal_name": signal.junction_name,
                    "distance_meters": int(distance),
                    "priority_level": alert.priority_level,
                    "sent_to_name": police_user.full_name,
                    "sent_to_employee_code": police_user.employee_code,
                    "duty_officer_name": (
                        police_user.police_duty_officer_name
                        or police_user.full_name
                    ),
                }
            )

        return Response(
            {
                "accepted": True,
                "message": (
                    "Driver telemetry accepted and automatic alert check completed."
                ),
                "telemetry_id": str(telemetry.id),
                "trip": str(trip.id),
                "ambulance": ambulance.vehicle_number,
                "current_lat": ambulance.current_lat,
                "current_lng": ambulance.current_lng,
                "recorded_at": telemetry.recorded_at,
                "alert_distance_meters": self.ALERT_DISTANCE_METERS,
                "crossed_distance_meters": self.CROSSED_DISTANCE_METERS,
                "auto_created_alerts": auto_created_alerts,
                "auto_alert_count": len(auto_created_alerts),
                "skipped_alerts": skipped_alerts,
                "skipped_alert_count": len(skipped_alerts),
                "updated_route_signals": updated_route_signals,
            },
            status=status.HTTP_201_CREATED,
        )