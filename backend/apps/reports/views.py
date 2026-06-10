from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.ambulances.models import Ambulance
from apps.hospitals.models import Hospital
from apps.signals.models import TrafficSignal
from apps.trips.models import EmergencyTrip
from apps.alerts.models import SignalAlert
from apps.users.models import CustomUser, DriverProfile


class DashboardReportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user

        allowed_roles = [
            "admin",
            "dispatcher",
            "head_ambulances",
            "head_hospitals",
            "head_police",
            "head_staff",
        ]

        if not (user.is_superuser or user.role in allowed_roles):
            return Response(
                {"detail": "You do not have permission to view reports."},
                status=403,
            )

        active_trip_statuses = [
            "created",
            "en_route_pickup",
            "en_route_hospital",
            "arrived",
        ]

        total_drivers = CustomUser.objects.filter(
            role=CustomUser.ROLE_DRIVER
        ).count()

        on_duty_drivers_queryset = CustomUser.objects.filter(
            role=CustomUser.ROLE_DRIVER,
            driver_profile__isnull=False,
            driver_profile__is_on_duty=True,
        ).select_related("driver_profile")

        on_duty_drivers_count = on_duty_drivers_queryset.count()
        off_duty_drivers_count = total_drivers - on_duty_drivers_count

        pending_video_approvals = DriverProfile.objects.filter(
            face_verification_status=DriverProfile.VIDEO_STATUS_SUBMITTED
        ).count()

        approved_driver_videos = DriverProfile.objects.filter(
            face_verification_status=DriverProfile.VIDEO_STATUS_APPROVED
        ).count()

        rejected_driver_videos = DriverProfile.objects.filter(
            face_verification_status=DriverProfile.VIDEO_STATUS_REJECTED
        ).count()

        recent_driver_profiles = (
            DriverProfile.objects.select_related("user")
            .order_by("-updated_at")[:8]
        )

        recent_driver_verifications = []

        for profile in recent_driver_profiles:
            recent_driver_verifications.append(
                {
                    "id": str(profile.user.id),
                    "employee_code": profile.user.employee_code,
                    "full_name": profile.user.full_name,
                    "phone": profile.user.phone,
                    "aadhaar_verified": profile.aadhaar_verified,
                    "face_verification_status": profile.face_verification_status,
                    "face_verification_submitted_at": profile.face_verification_submitted_at,
                    "face_verification_reviewed_at": profile.face_verification_reviewed_at,
                }
            )

        on_duty_drivers = []

        for driver in on_duty_drivers_queryset.order_by(
            "-driver_profile__last_duty_location_at"
        )[:10]:
            profile = driver.driver_profile

            on_duty_drivers.append(
                {
                    "id": str(driver.id),
                    "employee_code": driver.employee_code,
                    "full_name": driver.full_name,
                    "phone": driver.phone,
                    "last_duty_lat": profile.last_duty_lat,
                    "last_duty_lng": profile.last_duty_lng,
                    "last_duty_location_at": profile.last_duty_location_at,
                    "duty_started_at": profile.duty_started_at,
                }
            )

        active_trips_queryset = (
            EmergencyTrip.objects.select_related(
                "ambulance",
                "destination_hospital",
            )
            .filter(status__in=active_trip_statuses)
            .order_by("-created_at")[:10]
        )

        active_trip_list = []

        for trip in active_trips_queryset:
            active_trip_list.append(
                {
                    "id": str(trip.id),
                    "ambulance_number": (
                        trip.ambulance.vehicle_number
                        if trip.ambulance
                        else "-"
                    ),
                    "hospital_name": (
                        trip.destination_hospital.name
                        if trip.destination_hospital
                        else "-"
                    ),
                    "severity": trip.severity,
                    "status": trip.status,
                    "estimated_arrival_minutes": trip.estimated_arrival_minutes,
                }
            )

        data = {
            "total_drivers": total_drivers,
            "on_duty_drivers_count": on_duty_drivers_count,
            "off_duty_drivers_count": off_duty_drivers_count,
            "pending_video_approvals": pending_video_approvals,
            "approved_driver_videos": approved_driver_videos,
            "rejected_driver_videos": rejected_driver_videos,

            "total_ambulances": Ambulance.objects.count(),
            "available_ambulances": Ambulance.objects.filter(
                status=Ambulance.STATUS_AVAILABLE
            ).count(),
            "dispatched_ambulances": Ambulance.objects.filter(
                status=Ambulance.STATUS_DISPATCHED
            ).count(),

            "total_hospitals": Hospital.objects.count(),
            "active_hospitals": Hospital.objects.filter(status="active").count(),

            "total_signals": TrafficSignal.objects.count(),
            "active_signals": TrafficSignal.objects.filter(is_active=True).count(),

            "total_trips": EmergencyTrip.objects.count(),
            "active_trips": EmergencyTrip.objects.filter(
                status__in=active_trip_statuses
            ).count(),
            "completed_trips": EmergencyTrip.objects.filter(status="closed").count(),

            "total_alerts": SignalAlert.objects.count(),
            "pending_alerts": SignalAlert.objects.filter(
                alert_status="pending"
            ).count(),
            "cleared_alerts": SignalAlert.objects.filter(
                alert_status="cleared"
            ).count(),

            "recent_driver_verifications": recent_driver_verifications,
            "on_duty_drivers": on_duty_drivers,
            "active_trip_list": active_trip_list,
        }

        return Response(data)