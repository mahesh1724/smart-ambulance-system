from io import BytesIO

from django.http import HttpResponse
from django.contrib.auth import get_user_model
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.users.permissions import IsAdminOrDispatcher
from .models import TrafficSignal
from .serializers import TrafficSignalSerializer


def normalize_boolean(value):
    if value is None:
        return True

    value = str(value).strip().lower()

    if value in ["yes", "true", "1", "y", "active"]:
        return True

    if value in ["no", "false", "0", "n", "inactive"]:
        return False

    return True


class TrafficSignalViewSet(viewsets.ModelViewSet):
    serializer_class = TrafficSignalSerializer

    def get_queryset(self):
        user = self.request.user

        base_queryset = (
            TrafficSignal.objects.select_related("police_user")
            .all()
            .order_by("-created_at")
        )

        if user.is_superuser or user.role in ["admin", "dispatcher"]:
            return base_queryset

        if user.role == "police":
            return base_queryset.filter(police_user=user, is_active=True)

        if user.role in ["driver", "hospital"]:
            return base_queryset.filter(is_active=True)

        return TrafficSignal.objects.none()

    def get_permissions(self):
        if self.action in [
            "create",
            "update",
            "partial_update",
            "destroy",
            "bulk_template",
            "bulk_upload",
            "export",
        ]:
            return [IsAdminOrDispatcher()]

        return [IsAuthenticated()]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["request"] = self.request
        return context

    @action(detail=False, methods=["get"], url_path="bulk-template")
    def bulk_template(self, request):
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Signals Upload"

        headers = [
            "junction_name",
            "road_label",
            "lat",
            "lng",
            "police_employee_code",
            "control_mode",
            "controller_endpoint",
            "is_active",
        ]

        sample = [
            "Benz Circle Signal",
            "MG Road, Vijayawada",
            "16.506200",
            "80.648000",
            "POL-0001",
            "manual",
            "",
            "yes",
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
        instruction_sheet.append(["junction_name is required."])
        instruction_sheet.append(["road_label is optional but recommended."])
        instruction_sheet.append(["lat and lng are required."])
        instruction_sheet.append(["police_employee_code is optional."])
        instruction_sheet.append(
            ["police_employee_code must belong to a user with role police."]
        )
        instruction_sheet.append(
            ["One police user can be assigned to only one traffic signal."]
        )
        instruction_sheet.append(["control_mode must be manual, assisted, or automatic."])
        instruction_sheet.append(["controller_endpoint is optional."])
        instruction_sheet.append(["is_active can be yes/no, true/false, or 1/0."])

        instruction_sheet["A1"].font = Font(bold=True, size=14)
        instruction_sheet.column_dimensions["A"].width = 95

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
            'attachment; filename="traffic_signal_upload_template.xlsx"'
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
                {"detail": "Excel file must contain headers and traffic signal rows."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        required_headers = [
            "junction_name",
            "lat",
            "lng",
        ]

        optional_headers = [
            "road_label",
            "police_employee_code",
            "control_mode",
            "controller_endpoint",
            "is_active",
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

        User = get_user_model()

        created_signals = []
        errors = []

        for row_number, row in enumerate(rows[1:], start=2):
            row_data = {}

            for index, header in enumerate(headers):
                if header not in allowed_headers:
                    continue

                value = row[index] if index < len(row) else None
                row_data[header] = str(value).strip() if value is not None else ""

            if not row_data.get("junction_name"):
                continue

            junction_name = row_data.get("junction_name", "").strip()
            road_label = row_data.get("road_label", "").strip()

            if TrafficSignal.objects.filter(
                junction_name__iexact=junction_name
            ).exists():
                errors.append(
                    {
                        "row": row_number,
                        "junction_name": junction_name,
                        "error": "Traffic signal with this junction name already exists.",
                    }
                )
                continue

            control_mode_value = row_data.get("control_mode") or TrafficSignal.MODE_MANUAL

            if control_mode_value not in [
                TrafficSignal.MODE_MANUAL,
                TrafficSignal.MODE_ASSISTED,
                TrafficSignal.MODE_AUTOMATIC,
            ]:
                errors.append(
                    {
                        "row": row_number,
                        "junction_name": junction_name,
                        "error": "control_mode must be manual, assisted, or automatic.",
                    }
                )
                continue

            police_user = None
            police_employee_code = row_data.get("police_employee_code")

            if police_employee_code:
                try:
                    police_user = User.objects.get(
                        employee_code__iexact=police_employee_code,
                        role="police",
                    )
                except User.DoesNotExist:
                    errors.append(
                        {
                            "row": row_number,
                            "junction_name": junction_name,
                            "error": (
                                f"Police user '{police_employee_code}' not found "
                                "or user role is not police."
                            ),
                        }
                    )
                    continue

            payload = {
                "junction_name": junction_name,
                "road_label": road_label,
                "lat": row_data.get("lat"),
                "lng": row_data.get("lng"),
                "police_user": police_user.id if police_user else None,
                "control_mode": control_mode_value,
                "controller_endpoint": row_data.get("controller_endpoint") or None,
                "is_active": normalize_boolean(row_data.get("is_active")),
            }

            serializer = TrafficSignalSerializer(data=payload)

            if serializer.is_valid():
                try:
                    signal = serializer.save()

                    created_signals.append(
                        {
                            "row": row_number,
                            "id": str(signal.id),
                            "junction_name": signal.junction_name,
                            "road_label": signal.road_label or "",
                            "lat": str(signal.lat),
                            "lng": str(signal.lng),
                            "police_employee_code": (
                                signal.police_user.employee_code
                                if signal.police_user
                                else ""
                            ),
                            "control_mode": signal.control_mode,
                            "is_active": signal.is_active,
                        }
                    )
                except Exception as error:
                    errors.append(
                        {
                            "row": row_number,
                            "junction_name": junction_name,
                            "error": str(error),
                        }
                    )
            else:
                errors.append(
                    {
                        "row": row_number,
                        "junction_name": junction_name,
                        "error": serializer.errors,
                    }
                )

        return Response(
            {
                "created_count": len(created_signals),
                "error_count": len(errors),
                "created_signals": created_signals,
                "errors": errors,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["get"], url_path="export")
    def export(self, request):
        signals = (
            TrafficSignal.objects.select_related("police_user")
            .all()
            .order_by("junction_name")
        )

        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Signals Export"

        headers = [
            "junction_name",
            "road_label",
            "lat",
            "lng",
            "police_employee_code",
            "police_name",
            "police_phone",
            "police_is_on_duty",
            "control_mode",
            "controller_endpoint",
            "is_active",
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

        for signal in signals:
            sheet.append(
                [
                    signal.junction_name,
                    signal.road_label or "",
                    str(signal.lat),
                    str(signal.lng),
                    signal.police_user.employee_code if signal.police_user else "",
                    signal.police_user.full_name if signal.police_user else "",
                    signal.police_user.phone if signal.police_user else "",
                    "yes"
                    if signal.police_user and signal.police_user.police_is_on_duty
                    else "no",
                    signal.control_mode,
                    signal.controller_endpoint or "",
                    "yes" if signal.is_active else "no",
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

        response["Content-Disposition"] = (
            'attachment; filename="traffic_signals_export.xlsx"'
        )

        return response