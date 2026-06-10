from io import BytesIO

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.http import HttpResponse
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.users.models import CustomUser
from apps.users.permissions import IsAdminOrDispatcher
from apps.users.serializers import UserProfileSerializer

from .models import Hospital, HospitalHoldHistory
from .serializers import HospitalSerializer, HospitalWithStaffCreateSerializer


def normalize_boolean(value):
    if value is None:
        return False

    value = str(value).strip().lower()

    return value in ["yes", "true", "1", "y", "active", "trauma"]


def normalize_phone(value):
    if value is None:
        return ""

    value = str(value).strip()

    if value.endswith(".0"):
        value = value[:-2]

    return value.replace(" ", "")


class HospitalViewSet(viewsets.ModelViewSet):
    queryset = (
        Hospital.objects.select_related(
            "hold_by",
            "hold_removed_by",
        )
        .prefetch_related(
            "hold_history",
            "hold_history__created_by",
        )
        .all()
        .order_by("-created_at")
    )

    serializer_class = HospitalSerializer

    def is_admin_or_head_hospitals(self, user):
        return (
            user.is_superuser
            or user.role == "admin"
            or user.role == "head_hospitals"
        )

    def get_permissions(self):
        if self.action == "public_availability":
            return [AllowAny()]

        if self.action in [
            "create",
            "create_with_staff",
            "update",
            "partial_update",
            "destroy",
            "bulk_template",
            "bulk_upload",
            "export",
            "send_staff_login_credentials",
        ]:
            return [IsAdminOrDispatcher()]

        if self.action in [
            "update_beds",
            "put_on_hold",
            "remove_hold",
        ]:
            return [IsAuthenticated()]

        return [IsAuthenticated()]

    @action(detail=False, methods=["post"], url_path="create-with-staff")
    def create_with_staff(self, request):
        serializer = HospitalWithStaffCreateSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            with transaction.atomic():
                hospital, staff_user, temporary_password = serializer.save()

        except Exception as error:
            return Response(
                {
                    "detail": "Failed to create hospital and hospital staff.",
                    "error": str(error),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        hospital_serializer = HospitalSerializer(
            hospital,
            context={"request": request},
        )

        staff_serializer = UserProfileSerializer(
            staff_user,
            context={"request": request},
        )

        return Response(
            {
                "message": "Hospital and hospital staff created successfully.",
                "hospital": hospital_serializer.data,
                "staff": staff_serializer.data,
                "login_credentials": {
                    "employee_code": staff_user.employee_code,
                    "temporary_password": temporary_password,
                    "login_note": (
                        "Hospital staff can login using Employee ID "
                        "with this password."
                    ),
                },
            },
            status=status.HTTP_201_CREATED,
        )

    @action(
        detail=False,
        methods=["post"],
        url_path="send-staff-login-credentials",
    )
    def send_staff_login_credentials(self, request):
        hospital_ids = request.data.get("hospital_ids", None)

        password_to_send = request.data.get(
            "password",
            getattr(settings, "DEFAULT_HOSPITAL_STAFF_PASSWORD", "User@12345"),
        )

        staff_queryset = (
            CustomUser.objects.filter(
                role=CustomUser.ROLE_HOSPITAL,
                is_active=True,
            )
            .exclude(email__isnull=True)
            .exclude(email="")
            .order_by("employee_code")
        )

        if hospital_ids:
            staff_queryset = staff_queryset.filter(
                linked_entity_id__in=hospital_ids
            )

        total_staff = staff_queryset.count()

        if total_staff == 0:
            return Response(
                {
                    "detail": "No hospital staff users found with valid email addresses."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        sent_list = []
        failed_list = []

        for staff_user in staff_queryset:
            try:
                hospital = None

                if staff_user.linked_entity_id:
                    hospital = Hospital.objects.filter(
                        id=staff_user.linked_entity_id
                    ).first()

                hospital_name = hospital.name if hospital else "Your Hospital"

                subject = "Smart Ambulance System - Hospital Staff Login Credentials"

                message = f"""
Hello {staff_user.full_name},

Your Smart Ambulance System hospital staff account has been created.

Hospital: {hospital_name}

Login Credentials:
Employee ID: {staff_user.employee_code}
Password: {password_to_send}

Login URL:
{getattr(settings, "FRONTEND_LOGIN_URL", "http://localhost:5173/login")}

You can login using your Employee ID with the password given above.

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
                    recipient_list=[staff_user.email],
                    fail_silently=False,
                )

                sent_list.append(
                    {
                        "id": staff_user.id,
                        "employee_code": staff_user.employee_code,
                        "full_name": staff_user.full_name,
                        "email": staff_user.email,
                        "linked_entity_id": staff_user.linked_entity_id,
                        "hospital_name": hospital_name,
                    }
                )

            except Exception as error:
                failed_list.append(
                    {
                        "id": staff_user.id,
                        "employee_code": staff_user.employee_code,
                        "email": staff_user.email,
                        "error": str(error),
                    }
                )

        return Response(
            {
                "message": "Hospital staff login credential emails sent successfully.",
                "total_staff_found": total_staff,
                "sent_count": len(sent_list),
                "failed_count": len(failed_list),
                "sent": sent_list,
                "failed": failed_list,
                "note": (
                    "Passwords were not changed. The email uses the default "
                    "password already used during staff creation."
                ),
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["get"], url_path="public-availability")
    def public_availability(self, request):
        hospitals = (
            Hospital.objects.filter(
                status__in=[
                    Hospital.STATUS_ACTIVE,
                    Hospital.STATUS_FULL,
                ],
                is_on_hold=False,
            )
            .order_by("hospital_code", "name")
        )

        serializer = self.get_serializer(hospitals, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["patch"], url_path="update-beds")
    def update_beds(self, request, pk=None):
        hospital = self.get_object()
        user = request.user

        is_admin_or_dispatcher = (
            user.is_superuser or user.role in ["admin", "dispatcher"]
        )

        is_head_hospitals = user.role == "head_hospitals"

        is_linked_hospital_staff = (
            user.role == "hospital"
            and str(user.linked_entity_id) == str(hospital.id)
        )

        if (
            not is_admin_or_dispatcher
            and not is_head_hospitals
            and not is_linked_hospital_staff
        ):
            return Response(
                {
                    "detail": "You can update beds only for your linked hospital."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        beds_value = request.data.get("emergency_beds_available")

        if beds_value is None:
            return Response(
                {"detail": "emergency_beds_available is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            beds_value = int(beds_value)
        except ValueError:
            return Response(
                {"detail": "emergency_beds_available must be a valid number."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if beds_value < 0:
            return Response(
                {"detail": "Emergency beds cannot be negative."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        hospital.emergency_beds_available = beds_value

        if hospital.is_on_hold or hospital.status == Hospital.STATUS_ON_HOLD:
            hospital.status = Hospital.STATUS_ON_HOLD
            hospital.is_on_hold = True
        elif beds_value == 0:
            hospital.status = Hospital.STATUS_FULL
        elif hospital.status == Hospital.STATUS_FULL:
            hospital.status = Hospital.STATUS_ACTIVE

        hospital.save(
            update_fields=[
                "emergency_beds_available",
                "status",
                "is_on_hold",
                "updated_at",
            ]
        )

        serializer = self.get_serializer(hospital)

        return Response(
            {
                "message": "Hospital emergency bed availability updated successfully.",
                "hospital": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["patch"], url_path="put-on-hold")
    def put_on_hold(self, request, pk=None):
        hospital = self.get_object()
        user = request.user

        if not self.is_admin_or_head_hospitals(user):
            return Response(
                {
                    "detail": (
                        "Only admin or Head of Hospitals can put a hospital on hold."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        reason = str(request.data.get("reason", "")).strip()

        if not reason:
            return Response(
                {"detail": "Hold reason is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            hospital.put_on_hold(user=user, reason=reason)

            HospitalHoldHistory.objects.create(
                hospital=hospital,
                action=HospitalHoldHistory.ACTION_PUT_ON_HOLD,
                reason=reason,
                created_by=user,
            )

        hospital.refresh_from_db()

        serializer = self.get_serializer(hospital)

        return Response(
            {
                "message": (
                    "Hospital has been put on hold. "
                    "No new patients can be sent to this hospital."
                ),
                "hospital": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["patch"], url_path="remove-hold")
    def remove_hold(self, request, pk=None):
        hospital = self.get_object()
        user = request.user

        if not self.is_admin_or_head_hospitals(user):
            return Response(
                {
                    "detail": (
                        "Only admin or Head of Hospitals can remove hospital hold."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            hospital.remove_hold(user=user)

            HospitalHoldHistory.objects.create(
                hospital=hospital,
                action=HospitalHoldHistory.ACTION_REMOVE_HOLD,
                reason="Hospital hold removed.",
                created_by=user,
            )

        hospital.refresh_from_db()

        serializer = self.get_serializer(hospital)

        return Response(
            {
                "message": (
                    "Hospital hold has been removed. "
                    "This hospital can receive patients again."
                ),
                "hospital": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["get"], url_path="bulk-template")
    def bulk_template(self, request):
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Hospitals Upload"

        headers = [
            "name",
            "address",
            "contact_phone",
            "emergency_contact_name",
            "lat",
            "lng",
            "trauma_ready",
            "emergency_beds_available",
            "status",
            "integration_mode",
            "staff_password",
            "staff_full_name",
            "staff_email",
            "staff_phone",
        ]

        sample = [
            "City Care Hospital",
            "Benz Circle, Vijayawada, Andhra Pradesh",
            "9876543210",
            "Dr. Kumar",
            "16.506200",
            "80.648000",
            "yes",
            "10",
            "active",
            "dashboard",
            "User@12345",
            "City Care Staff",
            "staff@citycare.com",
            "9876543211",
        ]

        sheet.append(headers)
        sheet.append(sample)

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

            sheet.column_dimensions[column_letter].width = min(max_length + 5, 50)

        instruction_sheet = workbook.create_sheet("Instructions")
        instruction_sheet.append(["Important Instructions"])
        instruction_sheet.append(
            ["hospital_code is generated automatically. Do not enter it manually."]
        )
        instruction_sheet.append(
            ["staff employee_code is generated automatically. Do not enter it manually."]
        )
        instruction_sheet.append(
            ["Each row creates one hospital and one linked hospital staff user."]
        )
        instruction_sheet.append(
            ["Hospital fields required: name, address, contact_phone, lat, lng."]
        )
        instruction_sheet.append(
            [
                "Staff fields required: staff_password, "
                "staff_full_name, staff_email, staff_phone."
            ]
        )
        instruction_sheet.append(["staff_phone must be exactly 10 digits."])
        instruction_sheet.append(["trauma_ready can be yes/no, true/false, or 1/0."])
        instruction_sheet.append(["status must be active, full, inactive, or on_hold."])
        instruction_sheet.append(
            ["integration_mode must be dashboard, webhook, or future_his."]
        )

        instruction_sheet["A1"].font = Font(bold=True, size=14)
        instruction_sheet.column_dimensions["A"].width = 110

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
            'attachment; filename="hospital_with_staff_upload_template.xlsx"'
        )

        return response

    @action(detail=False, methods=["post"], url_path="bulk-upload")
    def bulk_upload(self, request):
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
                {"detail": "Excel file must contain headers and hospital rows."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        required_headers = [
            "name",
            "address",
            "contact_phone",
            "lat",
            "lng",
            "staff_password",
            "staff_full_name",
            "staff_email",
            "staff_phone",
        ]

        optional_headers = [
            "emergency_contact_name",
            "trauma_ready",
            "emergency_beds_available",
            "status",
            "integration_mode",
        ]

        allowed_headers = required_headers + optional_headers

        headers = [str(header).strip() if header else "" for header in rows[0]]

        missing_headers = [
            header for header in required_headers if header not in headers
        ]

        if missing_headers:
            return Response(
                {
                    "detail": "Missing required Excel columns.",
                    "missing_headers": missing_headers,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        created_items = []
        errors = []

        for row_number, row in enumerate(rows[1:], start=2):
            row_data = {}

            for index, header in enumerate(headers):
                if header not in allowed_headers:
                    continue

                value = row[index] if index < len(row) else None
                row_data[header] = str(value).strip() if value is not None else ""

            if not row_data.get("name"):
                continue

            hospital_name = row_data.get("name", "").strip()
            staff_email = row_data.get("staff_email", "").strip().lower()
            staff_phone = normalize_phone(row_data.get("staff_phone"))

            if Hospital.objects.filter(name__iexact=hospital_name).exists():
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": "Hospital with this name already exists.",
                    }
                )
                continue

            if CustomUser.objects.filter(email__iexact=staff_email).exists():
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": "Staff email already exists.",
                    }
                )
                continue

            if not staff_phone.isdigit() or len(staff_phone) != 10:
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": "Staff phone number must be exactly 10 digits.",
                    }
                )
                continue

            if CustomUser.objects.filter(phone=staff_phone).exists():
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": "Staff phone number already exists.",
                    }
                )
                continue

            status_value = row_data.get("status") or "active"
            integration_mode_value = row_data.get("integration_mode") or "dashboard"

            if status_value not in ["active", "full", "inactive", "on_hold"]:
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": "status must be active, full, inactive, or on_hold.",
                    }
                )
                continue

            if integration_mode_value not in ["dashboard", "webhook", "future_his"]:
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": (
                            "integration_mode must be dashboard, webhook, "
                            "or future_his."
                        ),
                    }
                )
                continue

            try:
                emergency_beds_available = int(
                    row_data.get("emergency_beds_available") or 0
                )
            except ValueError:
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": "emergency_beds_available must be a valid number.",
                    }
                )
                continue

            if emergency_beds_available < 0:
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": "emergency_beds_available cannot be negative.",
                    }
                )
                continue

            payload = {
                "hospital": {
                    "name": hospital_name,
                    "address": row_data.get("address"),
                    "contact_phone": normalize_phone(row_data.get("contact_phone")),
                    "emergency_contact_name": row_data.get(
                        "emergency_contact_name"
                    )
                    or "",
                    "lat": row_data.get("lat"),
                    "lng": row_data.get("lng"),
                    "trauma_ready": normalize_boolean(row_data.get("trauma_ready")),
                    "emergency_beds_available": emergency_beds_available,
                    "status": status_value,
                    "integration_mode": integration_mode_value,
                },
                "staff": {
                    "password": row_data.get("staff_password"),
                    "full_name": row_data.get("staff_full_name"),
                    "email": staff_email,
                    "phone": staff_phone,
                },
            }

            serializer = HospitalWithStaffCreateSerializer(data=payload)

            if not serializer.is_valid():
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": serializer.errors,
                    }
                )
                continue

            try:
                with transaction.atomic():
                    hospital, staff_user, staff_password = serializer.save()

                created_items.append(
                    {
                        "row": row_number,
                        "hospital": {
                            "id": hospital.id,
                            "hospital_code": hospital.hospital_code,
                            "name": hospital.name,
                            "lat": str(hospital.lat),
                            "lng": str(hospital.lng),
                            "status": hospital.status,
                            "is_on_hold": hospital.is_on_hold,
                        },
                        "staff": {
                            "id": staff_user.id,
                            "employee_code": staff_user.employee_code,
                            "full_name": staff_user.full_name,
                            "email": staff_user.email,
                            "phone": staff_user.phone,
                            "role": staff_user.role,
                            "linked_entity_id": staff_user.linked_entity_id,
                        },
                        "login_credentials": {
                            "employee_code": staff_user.employee_code,
                            "password": staff_password,
                        },
                    }
                )

            except Exception as error:
                errors.append(
                    {
                        "row": row_number,
                        "name": hospital_name,
                        "error": str(error),
                    }
                )

        return Response(
            {
                "created_count": len(created_items),
                "error_count": len(errors),
                "created_items": created_items,
                "errors": errors,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["get"], url_path="export")
    def export(self, request):
        hospitals = Hospital.objects.all().order_by("hospital_code", "name")

        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Hospitals Export"

        headers = [
            "hospital_code",
            "name",
            "address",
            "contact_phone",
            "emergency_contact_name",
            "lat",
            "lng",
            "trauma_ready",
            "emergency_beds_available",
            "status",
            "is_on_hold",
            "hold_reason",
            "hold_started_at",
            "hold_ended_at",
            "integration_mode",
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

        for hospital in hospitals:
            sheet.append(
                [
                    hospital.hospital_code or "",
                    hospital.name,
                    hospital.address,
                    hospital.contact_phone,
                    hospital.emergency_contact_name or "",
                    str(hospital.lat),
                    str(hospital.lng),
                    "yes" if hospital.trauma_ready else "no",
                    hospital.emergency_beds_available,
                    hospital.status,
                    "yes" if hospital.is_on_hold else "no",
                    hospital.hold_reason or "",
                    hospital.hold_started_at.isoformat()
                    if hospital.hold_started_at
                    else "",
                    hospital.hold_ended_at.isoformat()
                    if hospital.hold_ended_at
                    else "",
                    hospital.integration_mode,
                ]
            )

        for column in sheet.columns:
            max_length = 0
            column_letter = column[0].column_letter

            for cell in column:
                value = str(cell.value) if cell.value else ""
                max_length = max(max_length, len(value))

            sheet.column_dimensions[column_letter].width = min(max_length + 5, 50)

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

        response["Content-Disposition"] = 'attachment; filename="hospitals_export.xlsx"'

        return response