import random
import uuid
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.db import models
from django.utils import timezone


class PublicProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    # Public / Patient unique ID
    # Example: PAT-0001, PAT-0002
    patient_code = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True,
        editable=False,
    )

    full_name = models.CharField(max_length=160)

    phone = models.CharField(max_length=20, unique=True)
    phone_verified = models.BooleanField(default=False)

    # Password is stored securely as a hash, not plain text.
    password_hash = models.CharField(
        max_length=255,
        null=True,
        blank=True,
    )

    # Real SMS OTP verification fields
    otp_code = models.CharField(max_length=6, null=True, blank=True)
    otp_created_at = models.DateTimeField(null=True, blank=True)

    profile_photo = models.ImageField(
        upload_to="public_profiles/photos/",
        null=True,
        blank=True,
    )

    aadhaar_demo_id = models.CharField(
        max_length=30,
        null=True,
        blank=True,
    )

    address = models.TextField(null=True, blank=True)
    street = models.CharField(max_length=180, null=True, blank=True)
    city = models.CharField(max_length=120, null=True, blank=True)
    district = models.CharField(max_length=120, null=True, blank=True)
    state = models.CharField(max_length=120, null=True, blank=True)
    pincode = models.CharField(max_length=20, null=True, blank=True)

    lat = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
    )

    lng = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
    )

    emergency_contact_name = models.CharField(
        max_length=160,
        null=True,
        blank=True,
    )

    emergency_contact_phone = models.CharField(
        max_length=20,
        null=True,
        blank=True,
    )

    is_profile_completed = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def generate_patient_code(self):
        last_profile = (
            PublicProfile.objects.exclude(patient_code__isnull=True)
            .exclude(patient_code="")
            .order_by("-created_at")
            .first()
        )

        if not last_profile or not last_profile.patient_code:
            next_number = 1
        else:
            try:
                last_number = int(last_profile.patient_code.replace("PAT-", ""))
                next_number = last_number + 1
            except ValueError:
                next_number = PublicProfile.objects.count() + 1

        return f"PAT-{next_number:04d}"

    def set_password(self, raw_password):
        """
        Save password securely using Django password hashing.
        Never store plain password.
        """
        if raw_password:
            self.password_hash = make_password(raw_password)

    def check_password(self, raw_password):
        """
        Check typed password against saved password hash.
        """
        if not self.password_hash:
            return False

        return check_password(raw_password, self.password_hash)

    def generate_otp_code(self):
        """
        Generate 6-digit numeric OTP for mobile verification.
        """
        return str(random.randint(100000, 999999))

    def set_otp(self):
        """
        Create and save OTP for SMS verification.
        """
        self.otp_code = self.generate_otp_code()
        self.otp_created_at = timezone.now()
        self.save(
            update_fields=[
                "otp_code",
                "otp_created_at",
                "is_profile_completed",
                "updated_at",
            ]
        )
        return self.otp_code

    def is_otp_expired(self):
        """
        OTP valid for 10 minutes.
        """
        if not self.otp_created_at:
            return True

        expiry_time = self.otp_created_at + timedelta(minutes=10)
        return timezone.now() > expiry_time

    def verify_otp(self, entered_otp):
        """
        Verify SMS OTP.
        If correct and not expired:
        - phone_verified = True
        - OTP cleared
        """
        if not entered_otp:
            return False, "OTP is required."

        if not self.otp_code or not self.otp_created_at:
            return False, "OTP not generated. Please request OTP first."

        if self.is_otp_expired():
            return False, "OTP expired. Please request a new OTP."

        if str(entered_otp).strip() != str(self.otp_code).strip():
            return False, "Invalid OTP."

        self.phone_verified = True
        self.otp_code = None
        self.otp_created_at = None

        self.save(
            update_fields=[
                "phone_verified",
                "otp_code",
                "otp_created_at",
                "is_profile_completed",
                "updated_at",
            ]
        )

        return True, "Phone number verified successfully."

    def check_profile_completed(self):
        required_fields = [
            self.full_name,
            self.phone,
            self.password_hash,
            self.aadhaar_demo_id,
            self.address,
            self.street,
            self.city,
            self.district,
            self.state,
            self.pincode,
            self.lat,
            self.lng,
            self.emergency_contact_name,
            self.emergency_contact_phone,
        ]

        return all(required_fields) and self.phone_verified and bool(self.profile_photo)

    def save(self, *args, **kwargs):
        if not self.patient_code:
            self.patient_code = self.generate_patient_code()

        self.is_profile_completed = self.check_profile_completed()

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.patient_code} - {self.full_name}"