from .sms_utils import send_sms_otp
import random
from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import PublicProfile
from .serializers import PublicProfileSerializer, PublicProfileLoginSerializer


def clean_phone(value):
    if value is None:
        return ""

    return str(value).strip().replace(" ", "")


class PublicProfileViewSet(viewsets.ModelViewSet):
    queryset = PublicProfile.objects.all().order_by("-created_at")
    serializer_class = PublicProfileSerializer

    def get_permissions(self):
        if self.action in [
            "create",
            "send_otp",
            "verify_otp",
            "check_by_phone",
            "login",
            "public_update",
            "change_password",
        ]:
            return [AllowAny()]

        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = PublicProfile.objects.all().order_by("-created_at")

        search = self.request.query_params.get("search", "").strip()
        status_filter = self.request.query_params.get("status", "").strip().lower()
        completed_filter = self.request.query_params.get("completed", "").strip().lower()
        verified_filter = self.request.query_params.get("verified", "").strip().lower()

        if search:
            queryset = queryset.filter(
                Q(patient_code__icontains=search)
                | Q(full_name__icontains=search)
                | Q(phone__icontains=search)
                | Q(emergency_contact_name__icontains=search)
                | Q(emergency_contact_phone__icontains=search)
                | Q(aadhaar_demo_id__icontains=search)
                | Q(city__icontains=search)
                | Q(district__icontains=search)
                | Q(state__icontains=search)
                | Q(pincode__icontains=search)
            )

        if status_filter == "active":
            queryset = queryset.filter(is_active=True)
        elif status_filter == "inactive":
            queryset = queryset.filter(is_active=False)

        if completed_filter == "yes":
            queryset = queryset.filter(is_profile_completed=True)
        elif completed_filter == "no":
            queryset = queryset.filter(is_profile_completed=False)

        if verified_filter == "yes":
            queryset = queryset.filter(phone_verified=True)
        elif verified_filter == "no":
            queryset = queryset.filter(phone_verified=False)

        return queryset

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["request"] = self.request
        return context

    def generate_otp(self):
        return str(random.randint(100000, 999999))

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        total_patients = PublicProfile.objects.count()
        active_patients = PublicProfile.objects.filter(is_active=True).count()
        inactive_patients = PublicProfile.objects.filter(is_active=False).count()
        verified_patients = PublicProfile.objects.filter(phone_verified=True).count()
        unverified_patients = PublicProfile.objects.filter(phone_verified=False).count()
        completed_profiles = PublicProfile.objects.filter(
            is_profile_completed=True
        ).count()
        incomplete_profiles = PublicProfile.objects.filter(
            is_profile_completed=False
        ).count()

        return Response(
            {
                "total_patients": total_patients,
                "active_patients": active_patients,
                "inactive_patients": inactive_patients,
                "verified_patients": verified_patients,
                "unverified_patients": unverified_patients,
                "completed_profiles": completed_profiles,
                "incomplete_profiles": incomplete_profiles,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["post"], url_path="login")
    def login(self, request):
        serializer = PublicProfileLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        patient_code = serializer.validated_data.get("patient_code")
        password = serializer.validated_data.get("password")

        profile = PublicProfile.objects.filter(
            patient_code=patient_code,
            is_active=True,
        ).first()

        if not profile:
            return Response(
                {
                    "detail": (
                        "Invalid Patient ID. Please check your Patient ID "
                        "or create a public patient profile first."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not profile.check_password(password):
            return Response(
                {"detail": "Invalid password."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        response_serializer = self.get_serializer(profile)

        return Response(
            {
                "message": "Public patient login successful.",
                "profile": response_serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["post"], url_path="send-otp")
    def send_otp(self, request):
        phone = clean_phone(request.data.get("phone"))

        if not phone:
            return Response(
                {"detail": "Phone number is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(phone) < 10:
            return Response(
                {"detail": "Phone number must contain at least 10 digits."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = PublicProfile.objects.filter(phone=phone).first()

        if not profile:
            return Response(
                {
                    "detail": (
                        "No public/patient profile found with this phone number. "
                        "Please create profile first."
                    )
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if profile.phone_verified:
            serializer = self.get_serializer(profile)

            return Response(
                {
                    "message": "Phone number is already verified.",
                    "profile": serializer.data,
                },
                status=status.HTTP_200_OK,
            )

        otp = profile.set_otp()

        sms_result = send_sms_otp(phone, otp)

        if not sms_result.get("success"):
            return Response(
                {
                    "detail": "Failed to send OTP SMS.",
                    "sms_error": sms_result.get("message"),
                    "provider_response": sms_result.get("provider_response"),
                    "status_code": sms_result.get("status_code"),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "message": "OTP sent successfully to your mobile number.",
                "phone": phone,
                "expires_in_minutes": getattr(settings, "SMS_OTP_EXPIRY_MINUTES", 10),
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["post"], url_path="verify-otp")
    def verify_otp(self, request):
        phone = clean_phone(request.data.get("phone"))
        otp = request.data.get("otp")

        if not phone:
            return Response(
                {"detail": "Phone number is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not otp:
            return Response(
                {"detail": "OTP is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp = str(otp).strip()

        profile = PublicProfile.objects.filter(phone=phone).first()

        if not profile:
            return Response(
                {"detail": "Public/patient profile not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not profile.otp_code:
            return Response(
                {"detail": "OTP not generated. Please send OTP first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if profile.otp_code != otp:
            return Response(
                {"detail": "Invalid OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.phone_verified = True
        profile.is_active = True
        profile.is_profile_completed = True
        profile.otp_code = None
        profile.otp_created_at = None

        profile.save(
            update_fields=[
                "phone_verified",
                "is_active",
                "is_profile_completed",
                "otp_code",
                "otp_created_at",
                "updated_at",
            ]
        )

        serializer = self.get_serializer(profile)

        return Response(
            {
                "message": "Phone number verified successfully. Patient profile is now active.",
                "profile": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["get"], url_path="check-by-phone")
    def check_by_phone(self, request):
        phone = clean_phone(request.query_params.get("phone"))

        if not phone:
            return Response(
                {"detail": "Phone number is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = PublicProfile.objects.filter(phone=phone).first()

        if not profile:
            return Response(
                {
                    "exists": False,
                    "detail": "No public/patient profile found.",
                },
                status=status.HTTP_200_OK,
            )

        serializer = self.get_serializer(profile)

        return Response(
            {
                "exists": True,
                "profile": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["patch"], url_path="activate")
    def activate(self, request, pk=None):
        profile = self.get_object()
        profile.is_active = True
        profile.save(update_fields=["is_active", "updated_at"])

        serializer = self.get_serializer(profile)

        return Response(
            {
                "message": "Patient profile activated successfully.",
                "profile": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["patch"], url_path="deactivate")
    def deactivate(self, request, pk=None):
        profile = self.get_object()
        profile.is_active = False
        profile.save(update_fields=["is_active", "updated_at"])

        serializer = self.get_serializer(profile)

        return Response(
            {
                "message": "Patient profile deactivated successfully.",
                "profile": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["patch"], url_path="public-update")
    def public_update(self, request, pk=None):
        profile = self.get_object()

        serializer = self.get_serializer(
            profile,
            data=request.data,
            partial=True,
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {
                "message": "Patient profile updated successfully.",
                "profile": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="change-password")
    def change_password(self, request, pk=None):
        profile = self.get_object()

        old_password = request.data.get("old_password", "")
        new_password = request.data.get("new_password", "")
        confirm_password = request.data.get("confirm_password", "")

        old_password = str(old_password).strip()
        new_password = str(new_password).strip()
        confirm_password = str(confirm_password).strip()

        if not old_password:
            return Response(
                {"detail": "Old password is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not new_password:
            return Response(
                {"detail": "New password is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(new_password) < 4:
            return Response(
                {"detail": "New password must be at least 4 characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_password != confirm_password:
            return Response(
                {"detail": "New password and confirm password do not match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not profile.check_password(old_password):
            return Response(
                {"detail": "Old password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.set_password(new_password)
        profile.save(update_fields=["password_hash", "is_profile_completed", "updated_at"])

        return Response(
            {"message": "Password changed successfully."},
            status=status.HTTP_200_OK,
        )
