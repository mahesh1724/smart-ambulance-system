import uuid
from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone


def user_profile_picture_upload_path(instance, filename):
    return f"profile_pictures/{instance.id}/{filename}"


def driver_verification_video_upload_path(instance, filename):
    return f"driver_verification_videos/{instance.user.id}/{filename}"


class Department(models.Model):
    DEPARTMENT_HOSPITALS = "hospitals"
    DEPARTMENT_AMBULANCES = "ambulances"
    DEPARTMENT_POLICE = "police"
    DEPARTMENT_HOSPITAL_STAFF = "hospital_staff"

    DEPARTMENT_CHOICES = [
        (DEPARTMENT_HOSPITALS, "Hospitals"),
        (DEPARTMENT_AMBULANCES, "Ambulances"),
        (DEPARTMENT_POLICE, "Police"),
        (DEPARTMENT_HOSPITAL_STAFF, "Hospital Staff"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    name = models.CharField(max_length=120)

    code = models.CharField(
        max_length=30,
        unique=True,
    )

    department_type = models.CharField(
        max_length=50,
        choices=DEPARTMENT_CHOICES,
    )

    description = models.TextField(
        null=True,
        blank=True,
    )

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.code})"


class CustomUser(AbstractUser):
    ROLE_ADMIN = "admin"

    ROLE_DRIVER = "driver"
    ROLE_POLICE = "police"
    ROLE_HOSPITAL = "hospital"
    ROLE_DISPATCHER = "dispatcher"

    # Department Heads
    ROLE_HEAD_HOSPITALS = "head_hospitals"
    ROLE_HEAD_POLICE = "head_police"
    ROLE_HEAD_AMBULANCES = "head_ambulances"
    ROLE_HEAD_STAFF = "head_staff"

    ROLE_CHOICES = [
        (ROLE_ADMIN, "Admin"),

        (ROLE_HEAD_HOSPITALS, "Head of Hospitals"),
        (ROLE_HEAD_POLICE, "Head of Police"),
        (ROLE_HEAD_AMBULANCES, "Head of Ambulances"),
        (ROLE_HEAD_STAFF, "Head of Hospital Staff"),

        (ROLE_DRIVER, "Ambulance Driver"),
        (ROLE_POLICE, "Traffic Police"),
        (ROLE_HOSPITAL, "Hospital Staff"),
        (ROLE_DISPATCHER, "Dispatcher"),
    ]

    EMPLOYEE_CODE_PREFIX = {
        ROLE_ADMIN: "ADM",

        ROLE_HEAD_HOSPITALS: "HOH",
        ROLE_HEAD_POLICE: "HOP",
        ROLE_HEAD_AMBULANCES: "HOA",
        ROLE_HEAD_STAFF: "HOS",

        ROLE_DISPATCHER: "DSP",
        ROLE_DRIVER: "DRV",
        ROLE_HOSPITAL: "HSP",
        ROLE_POLICE: "POL",
    }

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    employee_code = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True,
        editable=False,
    )

    full_name = models.CharField(max_length=120)

    email = models.EmailField(
        unique=True,
        null=True,
        blank=True,
    )

    phone = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True,
    )

    role = models.CharField(
        max_length=30,
        choices=ROLE_CHOICES,
        default=ROLE_DRIVER,
    )

    linked_entity_id = models.UUIDField(
        null=True,
        blank=True,
    )

    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="users",
    )

    created_by = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_users",
        help_text="User who created this account. Used for department head monitoring.",
    )

    profile_picture = models.ImageField(
        upload_to=user_profile_picture_upload_path,
        null=True,
        blank=True,
    )

    profile_picture_locked = models.BooleanField(
        default=False,
        help_text="If true, user cannot update profile picture again.",
    )

    # Traffic Police shift duty fields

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

    police_duty_started_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    police_duty_stopped_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    police_last_location_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    last_seen_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Last activity ping time from frontend.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def get_employee_code_prefix(self):
        return self.EMPLOYEE_CODE_PREFIX.get(self.role, "EMP")

    def generate_employee_code(self):
        prefix = self.get_employee_code_prefix()

        last_user = (
            CustomUser.objects.filter(
                employee_code__startswith=f"{prefix}-"
            )
            .exclude(employee_code__isnull=True)
            .exclude(employee_code="")
            .order_by("-employee_code")
            .first()
        )

        if not last_user or not last_user.employee_code:
            next_number = 1

        else:
            try:
                last_number = int(
                    last_user.employee_code.replace(f"{prefix}-", "")
                )

                next_number = last_number + 1

            except ValueError:
                next_number = (
                    CustomUser.objects.filter(role=self.role).count() + 1
                )

        return f"{prefix}-{next_number:04d}"

    def save(self, *args, **kwargs):
        is_new_user = self._state.adding

        if not self.employee_code:
            self.employee_code = self.generate_employee_code()

        if is_new_user or not self.username:
            self.username = self.employee_code

        super().save(*args, **kwargs)

    def has_uploaded_profile_picture(self):
        return bool(self.profile_picture)

    @property
    def is_police_available_for_alerts(self):
        return (
            self.role == self.ROLE_POLICE
            and self.police_is_on_duty
        )

    def __str__(self):
        return f"{self.employee_code or self.id} - {self.role}"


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

    aadhaar_verified_name = models.CharField(
        max_length=120,
        null=True,
        blank=True,
    )

    aadhaar_verified_at = models.DateTimeField(
        null=True,
        blank=True,
    )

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

    face_verification_submitted_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    face_verification_reviewed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    face_verification_remarks = models.TextField(
        null=True,
        blank=True,
    )

    face_verification_reviewed_by = models.ForeignKey(
        CustomUser,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_driver_videos",
        help_text="Admin user who approved or rejected the video.",
    )

    is_on_duty = models.BooleanField(default=False)

    duty_started_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    duty_stopped_at = models.DateTimeField(
        null=True,
        blank=True,
    )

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

    last_duty_location_at = models.DateTimeField(
        null=True,
        blank=True,
    )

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
            and self.face_verification_status
            == self.VIDEO_STATUS_APPROVED
        )

    def __str__(self):
        return f"Driver Profile - {self.user.full_name}"


class UserActivityLog(models.Model):
    ACTION_PAGE_VISIT = "page_visit"
    ACTION_PAGE_EXIT = "page_exit"
    ACTION_BUTTON_CLICK = "button_click"
    ACTION_CREATE = "create"
    ACTION_UPDATE = "update"
    ACTION_DELETE = "delete"
    ACTION_VIEW = "view"
    ACTION_DOWNLOAD = "download"
    ACTION_UPLOAD = "upload"
    ACTION_LOGIN = "login"
    ACTION_LOGOUT = "logout"
    ACTION_OTHER = "other"

    ACTION_CHOICES = [
        (ACTION_PAGE_VISIT, "Page Visit"),
        (ACTION_PAGE_EXIT, "Page Exit"),
        (ACTION_BUTTON_CLICK, "Button Click"),
        (ACTION_CREATE, "Create"),
        (ACTION_UPDATE, "Update"),
        (ACTION_DELETE, "Delete"),
        (ACTION_VIEW, "View"),
        (ACTION_DOWNLOAD, "Download"),
        (ACTION_UPLOAD, "Upload"),
        (ACTION_LOGIN, "Login"),
        (ACTION_LOGOUT, "Logout"),
        (ACTION_OTHER, "Other"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    user = models.ForeignKey(
        CustomUser,
        on_delete=models.CASCADE,
        related_name="activity_logs",
    )

    action_type = models.CharField(
        max_length=30,
        choices=ACTION_CHOICES,
        default=ACTION_OTHER,
    )

    action_label = models.CharField(
        max_length=255,
        null=True,
        blank=True,
        help_text="Readable activity text, example: Created driver DRV-0004.",
    )

    page_path = models.CharField(
        max_length=255,
        null=True,
        blank=True,
    )

    page_name = models.CharField(
        max_length=120,
        null=True,
        blank=True,
    )

    object_type = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        help_text="Example: driver, ambulance, trip, verification.",
    )

    object_id = models.CharField(
        max_length=100,
        null=True,
        blank=True,
    )

    object_label = models.CharField(
        max_length=255,
        null=True,
        blank=True,
    )

    time_spent_seconds = models.PositiveIntegerField(
        default=0,
        help_text="Time spent on page or activity duration.",
    )

    metadata = models.JSONField(
        default=dict,
        blank=True,
    )

    session_id = models.CharField(
        max_length=120,
        null=True,
        blank=True,
    )

    ip_address = models.GenericIPAddressField(
        null=True,
        blank=True,
    )

    user_agent = models.TextField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user.employee_code} - {self.action_type} - {self.created_at}"


class UserDailyActivity(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    user = models.ForeignKey(
        CustomUser,
        on_delete=models.CASCADE,
        related_name="daily_activities",
    )

    activity_date = models.DateField(default=timezone.localdate)

    total_time_seconds = models.PositiveIntegerField(default=0)

    page_visit_count = models.PositiveIntegerField(default=0)

    action_count = models.PositiveIntegerField(default=0)

    drivers_created_count = models.PositiveIntegerField(default=0)

    bulk_upload_count = models.PositiveIntegerField(default=0)

    driver_profile_view_count = models.PositiveIntegerField(default=0)

    emergency_trips_view_count = models.PositiveIntegerField(default=0)

    most_visited_page = models.CharField(
        max_length=120,
        null=True,
        blank=True,
    )

    last_active_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    page_time_summary = models.JSONField(
        default=dict,
        blank=True,
        help_text="Example: {'Drivers': 240, 'Creation': 150}",
    )

    action_summary = models.JSONField(
        default=dict,
        blank=True,
        help_text="Example: {'create_driver': 3, 'bulk_upload': 1}",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("user", "activity_date")
        ordering = ["-activity_date", "-updated_at"]

    def __str__(self):
        return f"{self.user.employee_code} - {self.activity_date}"