import uuid
from django.db import models
from django.contrib.auth.models import AbstractUser


def user_profile_picture_upload_path(instance, filename):
    return f"profile_pictures/{instance.id}/{filename}"


def driver_verification_video_upload_path(instance, filename):
    return f"driver_verification_videos/{instance.user.id}/{filename}"


class CustomUser(AbstractUser):
    ROLE_ADMIN = "admin"
    ROLE_DRIVER = "driver"
    ROLE_POLICE = "police"
    ROLE_HOSPITAL = "hospital"
    ROLE_DISPATCHER = "dispatcher"

    ROLE_CHOICES = [
        (ROLE_ADMIN, "Admin"),
        (ROLE_DRIVER, "Ambulance Driver"),
        (ROLE_POLICE, "Traffic Police"),
        (ROLE_HOSPITAL, "Hospital Staff"),
        (ROLE_DISPATCHER, "Dispatcher"),
    ]

    EMPLOYEE_CODE_PREFIX = {
        ROLE_ADMIN: "ADM",
        ROLE_DISPATCHER: "DSP",
        ROLE_DRIVER: "DRV",
        ROLE_HOSPITAL: "HSP",
        ROLE_POLICE: "POL",
    }

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    # Auto-generated employee unique ID
    # Examples:
    # ADM-0001, DSP-0001, DRV-0001, HSP-0001, POL-0001
    employee_code = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True,
        editable=False,
    )

    full_name = models.CharField(max_length=120)
    email = models.EmailField(unique=True, null=True, blank=True)
    phone = models.CharField(max_length=20, unique=True, null=True, blank=True)

    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        default=ROLE_DRIVER,
    )

    linked_entity_id = models.UUIDField(null=True, blank=True)

    profile_picture = models.ImageField(
        upload_to=user_profile_picture_upload_path,
        null=True,
        blank=True,
    )

    profile_picture_locked = models.BooleanField(
        default=False,
        help_text="If true, user cannot update profile picture again.",
    )

    # Traffic Police shift-wise duty fields
    police_duty_officer_name = models.CharField(
        max_length=120,
        null=True,
        blank=True,
        help_text="Actual officer name entered during current police duty shift.",
    )

    police_is_on_duty = models.BooleanField(
        default=False,
        help_text="If true, this police user can receive traffic signal alerts.",
    )

    police_duty_lat = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
        help_text="Current duty latitude captured when police goes on duty.",
    )

    police_duty_lng = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
        help_text="Current duty longitude captured when police goes on duty.",
    )

    police_duty_started_at = models.DateTimeField(null=True, blank=True)
    police_duty_stopped_at = models.DateTimeField(null=True, blank=True)
    police_last_location_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def get_employee_code_prefix(self):
        return self.EMPLOYEE_CODE_PREFIX.get(self.role, "EMP")

    def generate_employee_code(self):
        prefix = self.get_employee_code_prefix()

        last_user = (
            CustomUser.objects.filter(employee_code__startswith=f"{prefix}-")
            .exclude(employee_code__isnull=True)
            .exclude(employee_code="")
            .order_by("-employee_code")
            .first()
        )

        if not last_user or not last_user.employee_code:
            next_number = 1
        else:
            try:
                last_number = int(last_user.employee_code.replace(f"{prefix}-", ""))
                next_number = last_number + 1
            except ValueError:
                next_number = (
                    CustomUser.objects.filter(role=self.role).count() + 1
                )

        return f"{prefix}-{next_number:04d}"

    def save(self, *args, **kwargs):
        if not self.employee_code:
            self.employee_code = self.generate_employee_code()

        super().save(*args, **kwargs)

    def has_uploaded_profile_picture(self):
        return bool(self.profile_picture)

    @property
    def is_police_available_for_alerts(self):
        return self.role == self.ROLE_POLICE and self.police_is_on_duty

    def __str__(self):
        return f"{self.employee_code or self.username} - {self.role}"


class DriverProfile(models.Model):
    VIDEO_STATUS_NOT_SUBMITTED = "not_submitted"
    VIDEO_STATUS_SUBMITTED = "submitted"
    VIDEO_STATUS_APPROVED = "approved"
    VIDEO_STATUS_REJECTED = "rejected"

    VIDEO_STATUS_CHOICES = [
        (VIDEO_STATUS_NOT_SUBMITTED, "Not Submitted"),
        (VIDEO_STATUS_SUBMITTED, "Submitted"),
        (VIDEO_STATUS_APPROVED, "Approved"),
        (VIDEO_STATUS_REJECTED, "Rejected"),
    ]

    user = models.OneToOneField(
        CustomUser,
        on_delete=models.CASCADE,
        related_name="driver_profile",
    )

    aadhaar_number = models.CharField(max_length=12)
    address = models.TextField()
    pan_card_number = models.CharField(max_length=10)
    native_location = models.CharField(max_length=150)

    aadhaar_verified = models.BooleanField(default=False)
    aadhaar_verified_name = models.CharField(max_length=120, null=True, blank=True)
    aadhaar_verified_at = models.DateTimeField(null=True, blank=True)

    face_verification_video = models.FileField(
        upload_to=driver_verification_video_upload_path,
        null=True,
        blank=True,
    )

    face_verification_driver_name = models.CharField(
        max_length=120,
        null=True,
        blank=True,
        help_text="Driver name stored when face verification video is submitted.",
    )

    face_verification_status = models.CharField(
        max_length=20,
        choices=VIDEO_STATUS_CHOICES,
        default=VIDEO_STATUS_NOT_SUBMITTED,
    )

    face_verification_submitted_at = models.DateTimeField(null=True, blank=True)
    face_verification_reviewed_at = models.DateTimeField(null=True, blank=True)
    face_verification_remarks = models.TextField(null=True, blank=True)

    face_verification_reviewed_by = models.ForeignKey(
        CustomUser,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_driver_videos",
        help_text="Admin user who approved or rejected the video.",
    )

    is_on_duty = models.BooleanField(default=False)
    duty_started_at = models.DateTimeField(null=True, blank=True)
    duty_stopped_at = models.DateTimeField(null=True, blank=True)

    last_duty_lat = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
    )

    last_duty_lng = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
    )

    last_duty_location_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    aadhaar_mobile_otp_code = models.CharField(
        max_length=6,
        null=True,
        blank=True,
    )

    aadhaar_mobile_otp_created_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    aadhaar_mobile_otp_verified = models.BooleanField(default=False)

    aadhaar_mobile_otp_verified_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    @property
    def is_fully_verified_for_trips(self):
        return (
            self.aadhaar_verified
            and self.face_verification_status == self.VIDEO_STATUS_APPROVED
        )

    def __str__(self):
        return f"Driver Profile - {self.user.full_name}"