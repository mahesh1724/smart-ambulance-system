import uuid

from django.core.cache import cache
from django.contrib.auth import get_user_model, update_session_auth_hash
from apps.public_profiles.models import PublicProfile

from apps.public_profiles.sms_utils import send_sms_otp
from io import BytesIO
import math
import random
from django.conf import settings
from django.core.mail import send_mail
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from apps.signals.models import TrafficSignal
from .serializers import ChangePasswordSerializer
from datetime import timedelta
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.hospitals.models import Hospital
from apps.signals.models import TrafficSignal
from apps.trips.models import EmergencyTrip
from apps.users.permissions import IsAdminOrSuperUser
from .models import CustomUser, DriverProfile

from .serializers import (
    EmployeeCodeTokenObtainPairSerializer,
    UserManagementSerializer,
    UserProfileSerializer,
)


def normalize_name(value):
    if not value:
        return ""

    return " ".join(str(value).strip().lower().split())


def validate_lat_lng(lat, lng):
    try:
        lat_float = float(lat)
        lng_float = float(lng)
    except (TypeError, ValueError):
        return None, None, "Latitude and longitude must be valid numbers."

    if lat_float < -90 or lat_float > 90:
        return None, None, "Latitude must be between -90 and 90."

    if lng_float < -180 or lng_float > 180:
        return None, None, "Longitude must be between -180 and 180."

    return lat_float, lng_float, None


class EmployeeCodeLoginView(TokenObtainPairView):
    serializer_class = EmployeeCodeTokenObtainPairSerializer


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserProfileSerializer(
            request.user,
            context={"request": request},
        )
        return Response(serializer.data)


class UploadProfilePictureView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        user = request.user
        profile_picture = request.FILES.get("profile_picture")

        if not profile_picture:
            return Response(
                {"detail": "Please upload image using key name 'profile_picture'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if user.profile_picture_locked:
            return Response(
                {
                    "detail": (
                        "Profile picture is already uploaded and locked. "
                        "You cannot update it again."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        allowed_content_types = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
        ]

        if profile_picture.content_type not in allowed_content_types:
            return Response(
                {
                    "detail": (
                        "Only JPG, JPEG, PNG, or WEBP profile pictures are allowed."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        max_size_mb = 3

        if profile_picture.size > max_size_mb * 1024 * 1024:
            return Response(
                {"detail": f"Profile picture must be below {max_size_mb} MB."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.profile_picture = profile_picture
        user.profile_picture_locked = True
        user.save(
            update_fields=[
                "profile_picture",
                "profile_picture_locked",
                "updated_at",
            ]
        )

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "Profile picture uploaded and locked successfully.",
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

class SendAadhaarOtpView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_DRIVER:
            return Response(
                {"detail": "Aadhaar OTP verification is only required for drivers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = getattr(user, "driver_profile", None)

        if not profile:
            return Response(
                {"detail": "Driver profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        aadhaar_number = str(request.data.get("aadhaar_number", "")).strip()

        if not aadhaar_number:
            return Response(
                {"detail": "Aadhaar number is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not aadhaar_number.isdigit() or len(aadhaar_number) != 12:
            return Response(
                {"detail": "Aadhaar number must be exactly 12 digits."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        duplicate_exists = DriverProfile.objects.filter(
            aadhaar_number=aadhaar_number
        ).exclude(id=profile.id).exists()

        if duplicate_exists:
            return Response(
                {"detail": "This Aadhaar number is already used by another driver."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user.phone:
            return Response(
                {"detail": "Driver phone number not found. Please contact admin."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp = str(random.randint(100000, 999999))

        profile.aadhaar_number = aadhaar_number
        profile.aadhaar_mobile_otp_code = otp
        profile.aadhaar_mobile_otp_created_at = timezone.now()
        profile.aadhaar_mobile_otp_verified = False
        profile.aadhaar_mobile_otp_verified_at = None
        profile.aadhaar_verified = False
        profile.aadhaar_verified_name = None
        profile.aadhaar_verified_at = None

        profile.save(
            update_fields=[
                "aadhaar_number",
                "aadhaar_mobile_otp_code",
                "aadhaar_mobile_otp_created_at",
                "aadhaar_mobile_otp_verified",
                "aadhaar_mobile_otp_verified_at",
                "aadhaar_verified",
                "aadhaar_verified_name",
                "aadhaar_verified_at",
                "updated_at",
            ]
        )

        sms_result = send_sms_otp(user.phone, otp)

        if not sms_result.get("success"):
            return Response(
                {
                    "detail": "Failed to send Aadhaar OTP.",
                    "sms_error": sms_result.get("message"),
                    "provider_response": sms_result.get("provider_response"),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "message": (
                    "Aadhaar OTP sent successfully to your registered mobile number."
                ),
                "phone": user.phone,
            },
            status=status.HTTP_200_OK,
        )


class VerifyAadhaarOtpView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_DRIVER:
            return Response(
                {"detail": "Aadhaar OTP verification is only required for drivers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = getattr(user, "driver_profile", None)

        if not profile:
            return Response(
                {"detail": "Driver profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        otp = str(request.data.get("otp", "")).strip()

        if not otp:
            return Response(
                {"detail": "OTP is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not profile.aadhaar_mobile_otp_code:
            return Response(
                {"detail": "Aadhaar OTP not generated. Please send OTP first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        expiry_time = profile.aadhaar_mobile_otp_created_at + timedelta(minutes=10)

        if timezone.now() > expiry_time:
            return Response(
                {"detail": "Aadhaar OTP expired. Please send OTP again."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if otp != profile.aadhaar_mobile_otp_code:
            return Response(
                {"detail": "Invalid Aadhaar OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.aadhaar_mobile_otp_verified = True
        profile.aadhaar_mobile_otp_verified_at = timezone.now()
        profile.aadhaar_mobile_otp_code = None
        profile.aadhaar_mobile_otp_created_at = None

        profile.save(
            update_fields=[
                "aadhaar_mobile_otp_verified",
                "aadhaar_mobile_otp_verified_at",
                "aadhaar_mobile_otp_code",
                "aadhaar_mobile_otp_created_at",
                "updated_at",
            ]
        )

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "Aadhaar mobile OTP verified successfully. Now verify Aadhaar name.",
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class VerifyAadhaarView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_DRIVER:
            return Response(
                {"detail": "Aadhaar verification is only required for drivers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = getattr(user, "driver_profile", None)

        if not profile:
            return Response(
                {"detail": "Driver profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not profile.aadhaar_number:
            return Response(
                {"detail": "Aadhaar number not found. Please send Aadhaar OTP first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not profile.aadhaar_mobile_otp_verified:
            return Response(
                {
                    "detail": (
                        "Please verify Aadhaar mobile OTP before verifying Aadhaar name."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        aadhaar_verified_name = request.data.get("aadhaar_verified_name", "")

        if not aadhaar_verified_name:
            return Response(
                {"detail": "aadhaar_verified_name is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        registered_name = normalize_name(user.full_name)
        verified_name = normalize_name(aadhaar_verified_name)

        if registered_name != verified_name:
            return Response(
                {
                    "detail": (
                        "Aadhaar verified name does not match registered driver name."
                    ),
                    "registered_name": user.full_name,
                    "aadhaar_verified_name": aadhaar_verified_name,
                    "verified": False,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.aadhaar_verified = True
        profile.aadhaar_verified_name = aadhaar_verified_name.strip()
        profile.aadhaar_verified_at = timezone.now()

        profile.save(
            update_fields=[
                "aadhaar_verified",
                "aadhaar_verified_name",
                "aadhaar_verified_at",
                "updated_at",
            ]
        )

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "Aadhaar details verified successfully.",
                "verified": True,
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class UploadFaceVerificationVideoView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_DRIVER:
            return Response(
                {"detail": "Face video verification is only required for drivers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = getattr(user, "driver_profile", None)

        if not profile:
            return Response(
                {"detail": "Driver profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if profile.face_verification_status == DriverProfile.VIDEO_STATUS_APPROVED:
            return Response(
                {
                    "detail": (
                        "Your face verification video is already approved. "
                        "You cannot upload another video."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        video_file = request.FILES.get("face_video")

        if not video_file:
            return Response(
                {"detail": "Please upload video using key name 'face_video'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        allowed_content_types = [
            "video/mp4",
            "video/webm",
            "video/quicktime",
            "video/x-matroska",
        ]

        if video_file.content_type not in allowed_content_types:
            return Response(
                {
                    "detail": (
                        "Only MP4, WEBM, MOV, or MKV verification videos are allowed."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        max_size_mb = 25

        if video_file.size > max_size_mb * 1024 * 1024:
            return Response(
                {"detail": f"Verification video must be below {max_size_mb} MB."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.face_verification_video = video_file
        profile.face_verification_driver_name = user.full_name
        profile.face_verification_status = DriverProfile.VIDEO_STATUS_SUBMITTED
        profile.face_verification_submitted_at = timezone.now()
        profile.face_verification_reviewed_at = None
        profile.face_verification_reviewed_by = None
        profile.face_verification_remarks = (
            "Face verification video submitted by driver. Waiting for admin review."
        )
        profile.save(
            update_fields=[
                "face_verification_video",
                "face_verification_driver_name",
                "face_verification_status",
                "face_verification_submitted_at",
                "face_verification_reviewed_at",
                "face_verification_reviewed_by",
                "face_verification_remarks",
                "updated_at",
            ]
        )

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": (
                    "Face verification video submitted successfully. "
                    "Waiting for admin approval."
                ),
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class DriverDutyStartView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_DRIVER:
            return Response(
                {"detail": "Duty mode is only available for drivers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = getattr(user, "driver_profile", None)

        if not profile:
            return Response(
                {"detail": "Driver profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        lat = request.data.get("lat")
        lng = request.data.get("lng")

        lat_float, lng_float, validation_error = validate_lat_lng(lat, lng)

        if validation_error:
            return Response(
                {"detail": validation_error},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()

        profile.is_on_duty = True
        profile.duty_started_at = now
        profile.duty_stopped_at = None
        profile.last_duty_lat = lat_float
        profile.last_duty_lng = lng_float
        profile.last_duty_location_at = now
        profile.save(
            update_fields=[
                "is_on_duty",
                "duty_started_at",
                "duty_stopped_at",
                "last_duty_lat",
                "last_duty_lng",
                "last_duty_location_at",
                "updated_at",
            ]
        )

        from apps.ambulances.models import Ambulance

        ambulance = Ambulance.objects.filter(driver=user).first()

        if not ambulance:
            return Response(
                {
                    "detail": (
                        "You are now on duty, but no ambulance is assigned to this driver. "
                        "Please assign ambulance to this driver from admin."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        ambulance.current_lat = lat_float
        ambulance.current_lng = lng_float
        ambulance.status = Ambulance.STATUS_AVAILABLE
        ambulance.last_ping_at = now
        ambulance.save(
            update_fields=[
                "current_lat",
                "current_lng",
                "status",
                "last_ping_at",
                "updated_at",
            ]
        )

        ambulance.refresh_from_db()
        user.refresh_from_db()

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "You are now on duty. Assigned ambulance is now available.",
                "ambulance_status": ambulance.status,
                "ambulance_vehicle_number": ambulance.vehicle_number,
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

class DriverDutyLocationView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_DRIVER:
            return Response(
                {"detail": "Duty location update is only available for drivers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = getattr(user, "driver_profile", None)

        if not profile:
            return Response(
                {"detail": "Driver profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not profile.is_on_duty:
            return Response(
                {"detail": "Driver is currently off duty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        lat = request.data.get("lat")
        lng = request.data.get("lng")

        lat_float, lng_float, validation_error = validate_lat_lng(lat, lng)

        if validation_error:
            return Response(
                {"detail": validation_error},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()

        profile.last_duty_lat = lat_float
        profile.last_duty_lng = lng_float
        profile.last_duty_location_at = now
        profile.save(
            update_fields=[
                "last_duty_lat",
                "last_duty_lng",
                "last_duty_location_at",
                "updated_at",
            ]
        )

        from apps.ambulances.models import Ambulance

        ambulance = Ambulance.objects.filter(driver=user).first()

        if not ambulance:
            return Response(
                {
                    "detail": (
                        "Duty location updated, but no ambulance is assigned to this driver."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        ambulance.current_lat = lat_float
        ambulance.current_lng = lng_float
        ambulance.last_ping_at = now

        if ambulance.status == Ambulance.STATUS_OFFLINE:
            ambulance.status = Ambulance.STATUS_AVAILABLE

        ambulance.save(
            update_fields=[
                "current_lat",
                "current_lng",
                "last_ping_at",
                "status",
                "updated_at",
            ]
        )

        ambulance.refresh_from_db()
        user.refresh_from_db()

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "Duty location updated successfully.",
                "lat": lat_float,
                "lng": lng_float,
                "recorded_at": now,
                "ambulance_status": ambulance.status,
                "ambulance_vehicle_number": ambulance.vehicle_number,
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class DriverDutyStopView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_DRIVER:
            return Response(
                {"detail": "Duty mode is only available for drivers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = getattr(user, "driver_profile", None)

        if not profile:
            return Response(
                {"detail": "Driver profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        active_trip = (
            EmergencyTrip.objects.filter(
                ambulance__driver=user,
                status__in=[
                    EmergencyTrip.STATUS_CREATED,
                    EmergencyTrip.STATUS_EN_ROUTE_PICKUP,
                    EmergencyTrip.STATUS_EN_ROUTE_HOSPITAL,
                ],
            )
            .select_related("destination_hospital", "ambulance")
            .order_by("-created_at")
            .first()
        )

        if active_trip:
            return Response(
                {
                    "detail": (
                        "You cannot go off duty while an active emergency trip is running. "
                        "Please mark the trip as arrived, closed, or cancelled first."
                    ),
                    "active_trip_id": str(active_trip.id),
                    "active_trip_status": active_trip.status,
                    "patient_reference": active_trip.patient_reference,
                    "destination_hospital": (
                        active_trip.destination_hospital.name
                        if active_trip.destination_hospital
                        else None
                    ),
                    "ambulance": (
                        active_trip.ambulance.vehicle_number
                        if active_trip.ambulance
                        else None
                    ),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()

        profile.is_on_duty = False
        profile.duty_stopped_at = now
        profile.save(
            update_fields=[
                "is_on_duty",
                "duty_stopped_at",
                "updated_at",
            ]
        )

        try:
            from apps.ambulances.models import Ambulance

            ambulance = Ambulance.objects.filter(driver=user).first()

            if ambulance:
                ambulance.status = Ambulance.STATUS_OFFLINE
                ambulance.save(
                    update_fields=[
                        "status",
                        "updated_at",
                    ]
                )
        except Exception:
            pass

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "You are now off duty. Location tracking stopped.",
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


def calculate_distance_km(lat1, lng1, lat2, lng2):
    """
    Calculate distance between two latitude/longitude points.
    Returns distance in kilometers.
    """

    radius_km = 6371

    lat1 = float(lat1)
    lng1 = float(lng1)
    lat2 = float(lat2)
    lng2 = float(lng2)

    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)

    a = (
            math.sin(dlat / 2) ** 2
            + math.cos(math.radians(lat1))
            * math.cos(math.radians(lat2))
            * math.sin(dlng / 2) ** 2
    )

    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    return radius_km * c


def assign_nearest_signal_to_police(police_user, lat, lng):
    """
    Finds nearest active traffic signal and assigns it to this police user.

    Existing signal assigned to this police user will be removed.
    Nearest active signal will become this police user's assigned signal.
    """

    active_signals = TrafficSignal.objects.filter(is_active=True)

    nearest_signal = None
    nearest_distance = None

    for signal in active_signals:
        distance = calculate_distance_km(
            lat,
            lng,
            signal.lat,
            signal.lng,
        )

        if nearest_distance is None or distance < nearest_distance:
            nearest_distance = distance
            nearest_signal = signal

    if not nearest_signal:
        return None

    TrafficSignal.objects.filter(police_user=police_user).exclude(
        id=nearest_signal.id
    ).update(police_user=None)

    nearest_signal.police_user = police_user
    nearest_signal.save(update_fields=["police_user", "updated_at"])

    return {
        "id": str(nearest_signal.id),
        "junction_name": nearest_signal.junction_name,
        "road_label": nearest_signal.road_label,
        "lat": str(nearest_signal.lat),
        "lng": str(nearest_signal.lng),
        "distance_km": round(nearest_distance, 3),
    }
def create_or_update_police_location_signal(police_user, lat, lng):
    """
    Creates or updates one traffic signal for the police user's current duty location.
    """

    junction_name = f"{police_user.full_name or police_user.username} Duty Signal"

    signal = TrafficSignal.objects.filter(police_user=police_user).first()

    if signal:
        signal.junction_name = junction_name
        signal.road_label = "Police current duty location"
        signal.lat = lat
        signal.lng = lng
        signal.control_mode = TrafficSignal.MODE_MANUAL
        signal.is_active = True
        signal.save(
            update_fields=[
                "junction_name",
                "road_label",
                "lat",
                "lng",
                "control_mode",
                "is_active",
                "updated_at",
            ]
        )
    else:
        signal = TrafficSignal.objects.create(
            junction_name=junction_name,
            road_label="Police current duty location",
            lat=lat,
            lng=lng,
            police_user=police_user,
            control_mode=TrafficSignal.MODE_MANUAL,
            is_active=True,
        )

    return {
        "id": str(signal.id),
        "junction_name": signal.junction_name,
        "road_label": signal.road_label,
        "lat": str(signal.lat),
        "lng": str(signal.lng),
    }


class PoliceDutyStartView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_POLICE:
            return Response(
                {"detail": "Police duty mode is only available for traffic police."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        officer_name = request.data.get("officer_name", "").strip()
        lat = request.data.get("lat")
        lng = request.data.get("lng")

        if not officer_name:
            return Response(
                {"detail": "Officer name is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        lat_float, lng_float, validation_error = validate_lat_lng(lat, lng)

        if validation_error:
            return Response(
                {"detail": validation_error},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()

        user.police_duty_officer_name = officer_name
        user.police_is_on_duty = True
        user.police_duty_lat = lat_float
        user.police_duty_lng = lng_float
        user.police_duty_started_at = now
        user.police_duty_stopped_at = None
        user.police_last_location_at = now

        user.save(
            update_fields=[
                "police_duty_officer_name",
                "police_is_on_duty",
                "police_duty_lat",
                "police_duty_lng",
                "police_duty_started_at",
                "police_duty_stopped_at",
                "police_last_location_at",
                "updated_at",
            ]
        )

        assigned_signal = create_or_update_police_location_signal(
            police_user=user,
            lat=lat_float,
            lng=lng_float,
        )

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "Traffic police is now on duty. Current location is set as assigned traffic signal.",
                "assigned_signal": assigned_signal,
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class PoliceDutyLocationView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_POLICE:
            return Response(
                {"detail": "Police duty location update is only available for traffic police."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user.police_is_on_duty:
            return Response(
                {"detail": "Traffic police is currently off duty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        lat = request.data.get("lat")
        lng = request.data.get("lng")

        lat_float, lng_float, validation_error = validate_lat_lng(lat, lng)

        if validation_error:
            return Response(
                {"detail": validation_error},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()

        user.police_duty_lat = lat_float
        user.police_duty_lng = lng_float
        user.police_last_location_at = now

        user.save(
            update_fields=[
                "police_duty_lat",
                "police_duty_lng",
                "police_last_location_at",
                "updated_at",
            ]
        )

        assigned_signal = create_or_update_police_location_signal(
            police_user=user,
            lat=lat_float,
            lng=lng_float,
        )

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "Police duty location updated. Current location is set as assigned traffic signal.",
                "lat": lat_float,
                "lng": lng_float,
                "recorded_at": now,
                "assigned_signal": assigned_signal,
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class PoliceDutyStopView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request):
        user = request.user

        if user.role != CustomUser.ROLE_POLICE:
            return Response(
                {"detail": "Police duty mode is only available for traffic police."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()

        user.police_is_on_duty = False
        user.police_duty_stopped_at = now

        user.save(
            update_fields=[
                "police_is_on_duty",
                "police_duty_stopped_at",
                "updated_at",
            ]
        )
        TrafficSignal.objects.filter(police_user=user).update(is_active=False)

        serializer = UserProfileSerializer(
            user,
            context={"request": request},
        )

        return Response(
            {
                "message": "Traffic police is now off duty. New alerts will not be generated for this police user.",
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )
class ForgotPasswordSendOtpView(APIView):
    permission_classes = []
    parser_classes = [JSONParser]

    def post(self, request):
        user_identifier = str(
            request.data.get("user_identifier", "")
        ).strip()

        if not user_identifier:
            return Response(
                {
                    "detail": (
                        "Employee ID / Username / Patient ID is required."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        User = get_user_model()

        staff_user = User.objects.filter(
            employee_code__iexact=user_identifier,
            is_active=True,
        ).first()

        if not staff_user:
            staff_user = User.objects.filter(
                username__iexact=user_identifier,
                is_active=True,
            ).first()

        public_profile = None

        if not staff_user:
            public_profile = PublicProfile.objects.filter(
                patient_code__iexact=user_identifier,
                is_active=True,
            ).first()

        if not staff_user and not public_profile:
            return Response(
                {
                    "detail": (
                        "No active account found with this ID. "
                        "Please check your Employee ID / Username / Patient ID."
                    )
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if staff_user:
            phone = staff_user.phone
            account_type = "staff"
            account_id = str(staff_user.id)
            display_name = staff_user.full_name or staff_user.username
        else:
            phone = public_profile.phone
            account_type = "public"
            account_id = str(public_profile.id)
            display_name = public_profile.full_name or public_profile.patient_code

        if not phone:
            return Response(
                {
                    "detail": (
                        "Registered mobile number not found for this account. "
                        "Please contact admin."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp = str(random.randint(100000, 999999))
        reset_session_id = str(uuid.uuid4())

        cache_key = f"forgot_password:{reset_session_id}"

        cache.set(
            cache_key,
            {
                "account_type": account_type,
                "account_id": account_id,
                "user_identifier": user_identifier,
                "phone": phone,
                "otp": otp,
                "otp_verified": False,
            },
            timeout=10 * 60,
        )

        sms_result = send_sms_otp(phone, otp)

        if not sms_result.get("success"):
            return Response(
                {
                    "detail": "Failed to send password reset OTP.",
                    "sms_error": sms_result.get("message"),
                    "provider_response": sms_result.get("provider_response"),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "message": (
                    "Password reset OTP sent successfully to your registered "
                    "mobile number."
                ),
                "reset_session_id": reset_session_id,
                "account_type": account_type,
                "display_name": display_name,
                "phone": phone,
                "expires_in_minutes": 10,
            },
            status=status.HTTP_200_OK,
        )


class ForgotPasswordVerifyOtpView(APIView):
    permission_classes = []
    parser_classes = [JSONParser]

    def post(self, request):
        reset_session_id = str(
            request.data.get("reset_session_id", "")
        ).strip()

        otp = str(request.data.get("otp", "")).strip()

        if not reset_session_id:
            return Response(
                {"detail": "Reset session ID is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not otp:
            return Response(
                {"detail": "OTP is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cache_key = f"forgot_password:{reset_session_id}"
        reset_data = cache.get(cache_key)

        if not reset_data:
            return Response(
                {
                    "detail": (
                        "OTP session expired. Please request a new OTP."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if str(reset_data.get("otp")) != otp:
            return Response(
                {"detail": "Invalid OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reset_data["otp_verified"] = True
        cache.set(cache_key, reset_data, timeout=10 * 60)

        return Response(
            {
                "message": "OTP verified successfully. You can now reset your password.",
                "reset_session_id": reset_session_id,
            },
            status=status.HTTP_200_OK,
        )


class ForgotPasswordResetView(APIView):
    permission_classes = []
    parser_classes = [JSONParser]

    def post(self, request):
        reset_session_id = str(
            request.data.get("reset_session_id", "")
        ).strip()

        new_password = str(request.data.get("new_password", "")).strip()
        confirm_password = str(
            request.data.get("confirm_password", "")
        ).strip()

        if not reset_session_id:
            return Response(
                {"detail": "Reset session ID is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not new_password:
            return Response(
                {"detail": "New password is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(new_password) < 8:
            return Response(
                {"detail": "New password must be at least 8 characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_password != confirm_password:
            return Response(
                {
                    "detail": (
                        "New password and confirm password do not match."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        cache_key = f"forgot_password:{reset_session_id}"
        reset_data = cache.get(cache_key)

        if not reset_data:
            return Response(
                {
                    "detail": (
                        "Password reset session expired. Please request OTP again."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not reset_data.get("otp_verified"):
            return Response(
                {
                    "detail": (
                        "OTP is not verified. Please verify OTP before resetting password."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        account_type = reset_data.get("account_type")
        account_id = reset_data.get("account_id")

        if account_type == "staff":
            User = get_user_model()

            user = User.objects.filter(
                id=account_id,
                is_active=True,
            ).first()

            if not user:
                return Response(
                    {"detail": "Staff account not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            user.set_password(new_password)
            user.save(update_fields=["password"])

        elif account_type == "public":
            profile = PublicProfile.objects.filter(
                id=account_id,
                is_active=True,
            ).first()

            if not profile:
                return Response(
                    {"detail": "Public patient account not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            profile.set_password(new_password)
            profile.save(
                update_fields=[
                    "password_hash",
                    "is_profile_completed",
                    "updated_at",
                ]
            )

        else:
            return Response(
                {"detail": "Invalid account type."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cache.delete(cache_key)

        return Response(
            {
                "message": (
                    "Password reset successfully. Please login with your new password."
                )
            },
            status=status.HTTP_200_OK,
        )

class UserManagementViewSet(viewsets.ModelViewSet):
    queryset = CustomUser.objects.all().order_by("-created_at")
    serializer_class = UserManagementSerializer
    permission_classes = [IsAdminOrSuperUser]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["request"] = self.request
        return context

    @action(
        detail=False,
        methods=["post"],
        url_path="send-login-credentials",
    )
    def send_login_credentials(self, request):
        """
        POST /api/v1/users/send-login-credentials/

        Sends login credentials to users created from Users page:
        - admin
        - dispatcher
        - driver
        - police

        This does NOT reset or change passwords.
        It sends the default password already used during user creation.

        Optional payload:
        {
            "roles": ["police"],
            "user_ids": [1, 2, 3],
            "password": "User@12345"
        }
        """

        allowed_roles = [
            CustomUser.ROLE_ADMIN,
            CustomUser.ROLE_DISPATCHER,
            CustomUser.ROLE_DRIVER,
            CustomUser.ROLE_POLICE,
        ]

        roles = request.data.get("roles", None)
        user_ids = request.data.get("user_ids", None)

        password_to_send = request.data.get(
            "password",
            getattr(settings, "DEFAULT_USER_PASSWORD", "User@12345"),
        )

        users_queryset = (
            CustomUser.objects.filter(
                role__in=allowed_roles,
                is_active=True,
            )
            .exclude(email__isnull=True)
            .exclude(email="")
            .order_by("role", "employee_code", "username")
        )

        if roles:
            if not isinstance(roles, list):
                return Response(
                    {"detail": "roles must be a list. Example: ['police']."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            valid_roles = []

            for role in roles:
                role = str(role).strip().lower()

                if role in allowed_roles:
                    valid_roles.append(role)

            if not valid_roles:
                return Response(
                    {
                        "detail": (
                            "Invalid roles. Allowed roles are: admin, "
                            "dispatcher, driver, police."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            users_queryset = users_queryset.filter(role__in=valid_roles)

        if user_ids:
            if not isinstance(user_ids, list):
                return Response(
                    {"detail": "user_ids must be a list. Example: [1, 2, 3]."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            users_queryset = users_queryset.filter(id__in=user_ids)

        total_users = users_queryset.count()

        if total_users == 0:
            return Response(
                {
                    "detail": (
                        "No active users found with valid email addresses "
                        "for the selected criteria."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        sent_list = []
        failed_list = []

        for user in users_queryset:
            try:
                role_label = user.role.replace("_", " ").title()

                subject = "Smart Ambulance System - Login Credentials"

                message = f"""
 Hello {user.full_name},

 Your Smart Ambulance System account has been created.

 Role: {role_label}

 Login Credentials:
 Employee ID: {user.employee_code}
 Username: {user.username}
 Password: {password_to_send}

 Login URL:
 {getattr(settings, "FRONTEND_LOGIN_URL", "http://localhost:5173/login")}

 You can login using either your Employee ID or Username with the password given above.

 After login, please change your password from your profile.

 Regards,
 Smart Ambulance System Team
 """

                send_mail(
                    subject=subject,
                    message=message,
                    from_email=getattr(
                        settings,
                        "DEFAULT_FROM_EMAIL",
                        "Smart Ambulance System <noreply@smartambulance.local>",
                    ),
                    recipient_list=[user.email],
                    fail_silently=False,
                )

                sent_list.append(
                    {
                        "id": user.id,
                        "employee_code": user.employee_code,
                        "username": user.username,
                        "full_name": user.full_name,
                        "email": user.email,
                        "role": user.role,
                    }
                )

            except Exception as error:
                failed_list.append(
                    {
                        "id": user.id,
                        "employee_code": user.employee_code,
                        "username": user.username,
                        "email": user.email,
                        "role": user.role,
                        "error": str(error),
                    }
                )

        return Response(
            {
                "message": "User login credential emails sent successfully.",
                "total_users_found": total_users,
                "sent_count": len(sent_list),
                "failed_count": len(failed_list),
                "sent": sent_list,
                "failed": failed_list,
                "note": (
                    "Passwords were not changed. The email uses the default "
                    "password already used during user creation."
                ),
            },
            status=status.HTTP_200_OK,
        )

    def get_template_config(self, role):
        common_headers = [
            "username",
            "password",
            "full_name",
            "email",
            "phone",
        ]

        if role == "driver":
            return {
                "sheet_name": "Drivers Upload",
                "filename": "driver_upload_template.xlsx",
                "headers": common_headers
                           + [
                               "aadhaar_number",
                               "address",
                               "pan_card_number",
                               "native_location",
                               "ambulance_vehicle_number",
                               "ambulance_type",
                               "ambulance_device_id",
                           ],
                "sample": [
                    "driver1",
                    "User@12345",
                    "Driver One",
                    "driver1@gmail.com",
                    "9876543210",
                    "123412341234",
                    "Vijayawada, Andhra Pradesh",
                    "ABCDE1234F",
                    "Guntur",
                    "AP16AB1234",
                    "BLS",
                    "AMB001",
                ],
                "instructions": [
                    "Each row creates one ambulance driver.",
                    "Ambulance is automatically created and assigned to the driver.",
                    "Phone number must be exactly 10 digits.",
                    "Aadhaar number must be exactly 12 digits.",
                    "PAN card number must be exactly 10 characters.",
                    "Ambulance type must be ALS, BLS, or PTV.",
                    "Use dummy Aadhaar/PAN values for demo/testing.",
                ],
            }

        if role == "hospital":
            return {
                "sheet_name": "Hospital Staff Upload",
                "filename": "hospital_staff_upload_template.xlsx",
                "headers": common_headers + ["linked_hospital_name"],
                "sample": [
                    "hospital1",
                    "User@12345",
                    "Hospital Staff One",
                    "hospital1@gmail.com",
                    "9876543211",
                    "City Care Hospital",
                ],
                "instructions": [
                    "Each row creates one hospital staff user.",
                    "linked_hospital_name must exactly match an existing hospital name.",
                    "Create hospitals before uploading hospital staff.",
                    "Hospital staff will see only trips coming to their linked hospital.",
                ],
            }

        if role == "police":
            return {
                "sheet_name": "Police Upload",
                "filename": "police_upload_template.xlsx",
                "headers": common_headers,
                "sample": [
                    "police1",
                    "User@12345",
                    "Police One",
                    "police1@gmail.com",
                    "9876543212",
                ],
                "instructions": [
                    "Each row creates one traffic police user.",
                    "After creating police users, assign them to traffic signals.",
                    "Police will see alerts only for route signals assigned to them.",
                ],
            }

        if role == "dispatcher":
            return {
                "sheet_name": "Dispatchers Upload",
                "filename": "dispatcher_upload_template.xlsx",
                "headers": common_headers,
                "sample": [
                    "dispatcher1",
                    "User@12345",
                    "Dispatcher One",
                    "dispatcher1@gmail.com",
                    "9876543213",
                ],
                "instructions": [
                    "Each row creates one dispatcher user.",
                    "Dispatcher can monitor ambulance operations based on permissions.",
                ],
            }

        if role == "admin":
            return {
                "sheet_name": "Admins Upload",
                "filename": "admin_upload_template.xlsx",
                "headers": common_headers,
                "sample": [
                    "adminstaff1",
                    "User@12345",
                    "Admin Staff One",
                    "adminstaff1@gmail.com",
                    "9876543214",
                ],
                "instructions": [
                    "Each row creates one admin role user.",
                    "For safety, bulk-created admin users are staff users but not superusers.",
                    "Main superuser should be created using createsuperuser.",
                ],
            }

        return None

    @action(detail=False, methods=["get"], url_path="driver-verifications")
    def driver_verifications(self, request):
        status_filter = request.query_params.get("status", "").strip().lower()

        allowed_statuses = [
            "",
            DriverProfile.VIDEO_STATUS_NOT_SUBMITTED,
            DriverProfile.VIDEO_STATUS_SUBMITTED,
            DriverProfile.VIDEO_STATUS_APPROVED,
            DriverProfile.VIDEO_STATUS_REJECTED,
        ]

        if status_filter not in allowed_statuses:
            return Response(
                {
                    "detail": (
                        "Invalid status. Use one of: not_submitted, submitted, "
                        "approved, rejected."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        queryset = (
            CustomUser.objects.filter(
                role=CustomUser.ROLE_DRIVER,
                driver_profile__isnull=False,
            )
            .select_related("driver_profile")
            .order_by("-created_at")
        )

        if status_filter:
            queryset = queryset.filter(
                driver_profile__face_verification_status=status_filter
            )

        serializer = UserManagementSerializer(
            queryset,
            many=True,
            context={"request": request},
        )

        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["patch"], url_path="review-face-video")
    def review_face_video(self, request, pk=None):
        driver_user = self.get_object()

        if driver_user.role != CustomUser.ROLE_DRIVER:
            return Response(
                {"detail": "Face video review is only available for driver users."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = getattr(driver_user, "driver_profile", None)

        if not profile:
            return Response(
                {"detail": "Driver profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not profile.face_verification_video:
            return Response(
                {"detail": "Driver has not submitted face verification video."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        review_status = request.data.get("status", "").strip().lower()
        remarks = request.data.get("remarks", "").strip()

        allowed_review_statuses = [
            DriverProfile.VIDEO_STATUS_APPROVED,
            DriverProfile.VIDEO_STATUS_REJECTED,
        ]

        if review_status not in allowed_review_statuses:
            return Response(
                {"detail": "Invalid status. Use 'approved' or 'rejected'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if review_status == DriverProfile.VIDEO_STATUS_REJECTED and not remarks:
            return Response(
                {"detail": "Remarks are required when rejecting a video."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.face_verification_status = review_status
        profile.face_verification_reviewed_at = timezone.now()
        profile.face_verification_reviewed_by = request.user

        if remarks:
            profile.face_verification_remarks = remarks
        elif review_status == DriverProfile.VIDEO_STATUS_APPROVED:
            profile.face_verification_remarks = (
                "Face verification video approved by admin."
            )

        profile.save(
            update_fields=[
                "face_verification_status",
                "face_verification_reviewed_at",
                "face_verification_reviewed_by",
                "face_verification_remarks",
                "updated_at",
            ]
        )

        serializer = UserManagementSerializer(
            driver_user,
            context={"request": request},
        )

        return Response(
            {
                "message": f"Face verification video {review_status} successfully.",
                "driver": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["get"], url_path="bulk-template")
    def download_bulk_template(self, request):
        role = request.query_params.get("role", "").strip().lower()

        allowed_roles = ["driver", "hospital", "police", "dispatcher", "admin"]

        if role not in allowed_roles:
            return Response(
                {
                    "detail": (
                        "Invalid role. Use one of: driver, hospital, police, "
                        "dispatcher, admin."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        config = self.get_template_config(role)

        workbook = Workbook()
        sheet = workbook.active
        sheet.title = config["sheet_name"]

        sheet.append(config["headers"])
        sheet.append(config["sample"])

        header_fill = PatternFill(
            start_color="1E40AF",
            end_color="1E40AF",
            fill_type="solid",
        )

        for cell in sheet[1]:
            cell.font = Font(color="FFFFFF", bold=True)
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center")

        for column in sheet.columns:
            max_length = 0
            column_letter = column[0].column_letter

            for cell in column:
                value = str(cell.value) if cell.value else ""
                max_length = max(max_length, len(value))

            sheet.column_dimensions[column_letter].width = min(max_length + 5, 45)

        note_sheet = workbook.create_sheet("Instructions")
        note_sheet.append(["Important Instructions"])

        for instruction in config["instructions"]:
            note_sheet.append([instruction])

        note_sheet["A1"].font = Font(bold=True, size=14)
        note_sheet.column_dimensions["A"].width = 90

        file_stream = BytesIO()
        workbook.save(file_stream)
        file_stream.seek(0)

        response = HttpResponse(
            file_stream,
            content_type=(
                "application/vnd.openxmlformats-officedocument."
                "spreadsheetml.sheet"
            ),
        )
        response["Content-Disposition"] = (
            f'attachment; filename="{config["filename"]}"'
        )

        return response

    @action(detail=False, methods=["post"], url_path="bulk-upload")
    def bulk_upload_by_role(self, request):
        role = request.query_params.get("role", "").strip().lower()

        allowed_roles = ["driver", "hospital", "police", "dispatcher", "admin"]

        if role not in allowed_roles:
            return Response(
                {
                    "detail": (
                        "Invalid role. Use one of: driver, hospital, police, "
                        "dispatcher, admin."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        config = self.get_template_config(role)

        excel_file = request.FILES.get("file")

        if not excel_file:
            return Response(
                {"detail": "Please upload an Excel file using key name 'file'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not excel_file.name.endswith((".xlsx", ".xlsm")):
            return Response(
                {"detail": "Only .xlsx or .xlsm files are supported."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            workbook = load_workbook(excel_file)
            sheet = workbook.active
        except Exception as error:
            return Response(
                {"detail": f"Invalid Excel file: {str(error)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        rows = list(sheet.iter_rows(values_only=True))

        if len(rows) < 2:
            return Response(
                {"detail": "Excel file must contain headers and user rows."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        headers = [str(header).strip() if header else "" for header in rows[0]]

        missing_headers = [
            header for header in config["headers"] if header not in headers
        ]

        if missing_headers:
            return Response(
                {
                    "detail": "Missing required Excel columns.",
                    "missing_headers": missing_headers,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        created_users = []
        errors = []

        for row_number, row in enumerate(rows[1:], start=2):
            row_data = {}

            for index, header in enumerate(headers):
                value = row[index] if index < len(row) else None
                row_data[header] = str(value).strip() if value is not None else ""

            if not row_data.get("username"):
                continue

            payload = {
                "username": row_data.get("username"),
                "password": row_data.get("password") or "User@12345",
                "full_name": row_data.get("full_name"),
                "email": row_data.get("email") or None,
                "phone": row_data.get("phone") or None,
                "role": role,
                "linked_entity_id": None,
                "is_active": True,
                "is_staff": False,
                "is_superuser": False,
            }

            if role == "admin":
                payload["is_staff"] = True
                payload["is_superuser"] = False

            if role == "driver":
                payload["aadhaar_number"] = row_data.get("aadhaar_number")
                payload["address"] = row_data.get("address")
                payload["pan_card_number"] = row_data.get("pan_card_number")
                payload["native_location"] = row_data.get("native_location")
                payload["ambulance_vehicle_number"] = row_data.get(
                    "ambulance_vehicle_number"
                )
                payload["ambulance_type"] = row_data.get("ambulance_type") or "BLS"
                payload["ambulance_device_id"] = (
                        row_data.get("ambulance_device_id") or None
                )

            if role == "hospital":
                hospital_name = row_data.get("linked_hospital_name")

                if not hospital_name:
                    errors.append(
                        {
                            "row": row_number,
                            "username": payload["username"],
                            "error": "linked_hospital_name is required.",
                        }
                    )
                    continue

                hospital = Hospital.objects.filter(
                    name__iexact=hospital_name
                ).first()

                if not hospital:
                    errors.append(
                        {
                            "row": row_number,
                            "username": payload["username"],
                            "error": f"Hospital not found: {hospital_name}",
                        }
                    )
                    continue

                payload["linked_entity_id"] = hospital.id

            serializer = UserManagementSerializer(
                data=payload,
                context={"request": request},
            )

            if serializer.is_valid():
                try:
                    with transaction.atomic():
                        user = serializer.save()

                    created_users.append(
                        {
                            "row": row_number,
                            "username": user.username,
                            "full_name": user.full_name,
                            "role": user.role,
                            "phone": user.phone,
                        }
                    )

                except Exception as error:
                    errors.append(
                        {
                            "row": row_number,
                            "username": payload["username"],
                            "error": str(error),
                        }
                    )
            else:
                errors.append(
                    {
                        "row": row_number,
                        "username": payload["username"],
                        "error": serializer.errors,
                    }
                )

        return Response(
            {
                "role": role,
                "created_count": len(created_users),
                "error_count": len(errors),
                "created_users": created_users,
                "errors": errors,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["get"], url_path="export")
    def export_users(self, request):
        role = request.query_params.get("role", "all").strip().lower()

        allowed_roles = [
            "all",
            "driver",
            "hospital",
            "police",
            "dispatcher",
            "admin",
        ]

        if role not in allowed_roles:
            return Response(
                {
                    "detail": (
                        "Invalid role. Use one of: all, driver, hospital, "
                        "police, dispatcher, admin."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        queryset = CustomUser.objects.all().order_by("role", "username")

        if role != "all":
            queryset = queryset.filter(role=role)

        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Users Export"

        headers = [
            "username",
            "full_name",
            "email",
            "phone",
            "role",
            "is_active",
            "linked_hospital",
            "profile_picture_uploaded",
            "profile_picture_locked",
            "aadhaar_number",
            "aadhaar_verified",
            "aadhaar_verified_name",
            "address",
            "pan_card_number",
            "native_location",
            "face_video_status",
            "face_video_driver_name",
            "face_video_reviewed_by",
            "face_video_reviewed_at",
            "face_video_remarks",
            "duty_status",
            "duty_started_at",
            "duty_stopped_at",
            "last_duty_lat",
            "last_duty_lng",
            "last_duty_location_at",
            "ambulance_vehicle_number",
            "ambulance_type",
            "ambulance_status",
        ]

        sheet.append(headers)

        header_fill = PatternFill(
            start_color="0F172A",
            end_color="0F172A",
            fill_type="solid",
        )

        for cell in sheet[1]:
            cell.font = Font(color="FFFFFF", bold=True)
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center")

        for user in queryset:
            linked_hospital = ""

            if user.role == "hospital" and user.linked_entity_id:
                hospital = Hospital.objects.filter(id=user.linked_entity_id).first()
                linked_hospital = (
                    hospital.name if hospital else str(user.linked_entity_id)
                )

            aadhaar_number = ""
            aadhaar_verified = ""
            aadhaar_verified_name = ""
            address = ""
            pan_card_number = ""
            native_location = ""
            face_video_status = ""
            face_video_driver_name = ""
            face_video_reviewed_by = ""
            face_video_reviewed_at = ""
            face_video_remarks = ""
            duty_status = ""
            duty_started_at = ""
            duty_stopped_at = ""
            last_duty_lat = ""
            last_duty_lng = ""
            last_duty_location_at = ""

            profile = getattr(user, "driver_profile", None)

            if profile:
                aadhaar_number = profile.aadhaar_number
                aadhaar_verified = "Yes" if profile.aadhaar_verified else "No"
                aadhaar_verified_name = profile.aadhaar_verified_name or ""
                address = profile.address
                pan_card_number = profile.pan_card_number
                native_location = profile.native_location
                face_video_status = profile.face_verification_status
                face_video_driver_name = profile.face_verification_driver_name or ""
                face_video_reviewed_by = (
                    profile.face_verification_reviewed_by.username
                    if profile.face_verification_reviewed_by
                    else ""
                )
                face_video_reviewed_at = (
                    profile.face_verification_reviewed_at.isoformat()
                    if profile.face_verification_reviewed_at
                    else ""
                )
                face_video_remarks = profile.face_verification_remarks or ""
                duty_status = "On Duty" if profile.is_on_duty else "Off Duty"
                duty_started_at = (
                    profile.duty_started_at.isoformat()
                    if profile.duty_started_at
                    else ""
                )
                duty_stopped_at = (
                    profile.duty_stopped_at.isoformat()
                    if profile.duty_stopped_at
                    else ""
                )
                last_duty_lat = str(profile.last_duty_lat or "")
                last_duty_lng = str(profile.last_duty_lng or "")
                last_duty_location_at = (
                    profile.last_duty_location_at.isoformat()
                    if profile.last_duty_location_at
                    else ""
                )

            ambulance_vehicle_number = ""
            ambulance_type = ""
            ambulance_status = ""

            try:
                from apps.ambulances.models import Ambulance

                ambulance = Ambulance.objects.filter(driver=user).first()

                if ambulance:
                    ambulance_vehicle_number = ambulance.vehicle_number
                    ambulance_type = ambulance.ambulance_type
                    ambulance_status = ambulance.status
            except Exception:
                pass

            sheet.append(
                [
                    user.username,
                    user.full_name,
                    user.email or "",
                    user.phone or "",
                    user.role,
                    "Yes" if user.is_active else "No",
                    linked_hospital,
                    "Yes" if user.profile_picture else "No",
                    "Yes" if user.profile_picture_locked else "No",
                    aadhaar_number,
                    aadhaar_verified,
                    aadhaar_verified_name,
                    address,
                    pan_card_number,
                    native_location,
                    face_video_status,
                    face_video_driver_name,
                    face_video_reviewed_by,
                    face_video_reviewed_at,
                    face_video_remarks,
                    duty_status,
                    duty_started_at,
                    duty_stopped_at,
                    last_duty_lat,
                    last_duty_lng,
                    last_duty_location_at,
                    ambulance_vehicle_number,
                    ambulance_type,
                    ambulance_status,
                ]
            )

        for column in sheet.columns:
            max_length = 0
            column_letter = column[0].column_letter

            for cell in column:
                value = str(cell.value) if cell.value else ""
                max_length = max(max_length, len(value))

            sheet.column_dimensions[column_letter].width = min(max_length + 5, 45)

        file_stream = BytesIO()
        workbook.save(file_stream)
        file_stream.seek(0)

        filename = (
            "all_users_export.xlsx"
            if role == "all"
            else f"{role}_users_export.xlsx"
        )

        response = HttpResponse(
            file_stream,
            content_type=(
                "application/vnd.openxmlformats-officedocument."
                "spreadsheetml.sheet"
            ),
        )
        response["Content-Disposition"] = f'attachment; filename="{filename}"'

        return response

    @action(detail=False, methods=["get"], url_path="driver-template")
    def download_driver_template_old(self, request):
        request._request.GET = request._request.GET.copy()
        request._request.GET["role"] = "driver"
        return self.download_bulk_template(request)

    @action(detail=False, methods=["post"], url_path="bulk-upload-drivers")
    def bulk_upload_drivers_old(self, request):
        request._request.GET = request._request.GET.copy()
        request._request.GET["role"] = "driver"
        return self.bulk_upload_by_role(request)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = request.user
        new_password = serializer.validated_data["new_password"]

        user.set_password(new_password)
        user.save(update_fields=["password"])

        update_session_auth_hash(request, user)

        return Response(
            {
                "message": "Password changed successfully. Please use your new password from next login."
            },
            status=status.HTTP_200_OK,
        )