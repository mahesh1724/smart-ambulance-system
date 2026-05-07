from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    ChangePasswordView,
    CurrentUserView,
    DriverDutyLocationView,
    DriverDutyStartView,
    DriverDutyStopView,
    EmployeeCodeLoginView,
    ForgotPasswordResetView,
    ForgotPasswordSendOtpView,
    ForgotPasswordVerifyOtpView,
    PoliceDutyLocationView,
    PoliceDutyStartView,
    PoliceDutyStopView,
    SendAadhaarOtpView,
    UploadFaceVerificationVideoView,
    UploadProfilePictureView,
    UserManagementViewSet,
    VerifyAadhaarOtpView,
    VerifyAadhaarView,
)

router = DefaultRouter()
router.register(r"users", UserManagementViewSet, basename="user")

urlpatterns = [
    path("auth/login/", EmployeeCodeLoginView.as_view(), name="token_obtain_pair"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/me/", CurrentUserView.as_view(), name="current_user"),
    path("change-password/", ChangePasswordView.as_view(), name="change-password"),

    path(
        "auth/upload-profile-picture/",
        UploadProfilePictureView.as_view(),
        name="upload_profile_picture",
    ),

    path(
        "auth/forgot-password/send-otp/",
        ForgotPasswordSendOtpView.as_view(),
        name="forgot_password_send_otp",
    ),
    path(
        "auth/forgot-password/verify-otp/",
        ForgotPasswordVerifyOtpView.as_view(),
        name="forgot_password_verify_otp",
    ),
    path(
        "auth/forgot-password/reset/",
        ForgotPasswordResetView.as_view(),
        name="forgot_password_reset",
    ),


    path(
        "auth/verify-aadhaar/",
        VerifyAadhaarView.as_view(),
        name="verify_aadhaar",
    ),
    path(
        "auth/upload-face-video/",
        UploadFaceVerificationVideoView.as_view(),
        name="upload_face_video",
    ),

    path(
        "auth/driver-duty/start/",
        DriverDutyStartView.as_view(),
        name="driver_duty_start",
    ),
    path(
        "auth/driver-duty/location/",
        DriverDutyLocationView.as_view(),
        name="driver_duty_location",
    ),
    path(
        "auth/driver-duty/stop/",
        DriverDutyStopView.as_view(),
        name="driver_duty_stop",
    ),

    path(
        "auth/police-duty/start/",
        PoliceDutyStartView.as_view(),
        name="police_duty_start",
    ),
    path(
        "auth/police-duty/location/",
        PoliceDutyLocationView.as_view(),
        name="police_duty_location",
    ),
    path(
        "auth/police-duty/stop/",
        PoliceDutyStopView.as_view(),
        name="police_duty_stop",
    ),

    path("", include(router.urls)),

path(
    "auth/aadhaar/send-otp/",
    SendAadhaarOtpView.as_view(),
    name="send_aadhaar_otp",
),
path(
    "auth/aadhaar/verify-otp/",
    VerifyAadhaarOtpView.as_view(),
    name="verify_aadhaar_otp",
),

]