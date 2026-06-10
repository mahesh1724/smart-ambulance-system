from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import SignalAlert
from .serializers import SignalAlertSerializer


class SignalAlertViewSet(viewsets.ModelViewSet):
    serializer_class = SignalAlertSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        base_queryset = SignalAlert.objects.select_related(
            "trip",
            "trip__ambulance",
            "signal",
            "sent_to_user",
        ).all().order_by("-created_at")

        # Admin, dispatcher, and Head of Police can monitor all signal alerts.
        if user.is_superuser or user.role in ["admin", "dispatcher", "head_police"]:
            return base_queryset

        # Normal traffic police can see only alerts assigned to them.
        if user.role == "police":
            return base_queryset.filter(sent_to_user=user)

        # Driver can see alerts related to their ambulance trips.
        if user.role == "driver":
            return base_queryset.filter(trip__ambulance__driver=user)

        return SignalAlert.objects.none()

    def create(self, request, *args, **kwargs):
        return Response(
            {
                "detail": (
                    "Manual alert creation is disabled. Alerts are generated "
                    "automatically by ambulance telemetry."
                )
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    def update(self, request, *args, **kwargs):
        user = request.user

        # Head Police is monitor-only. They can view all alerts but cannot update/clear them.
        if user.role == "head_police":
            return Response(
                {
                    "detail": (
                        "Head Police can monitor signal alerts but cannot update "
                        "alert status."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        alert = self.get_object()

        # Only the assigned police, admin, or dispatcher can update alert status.
        if not (
            user.is_superuser
            or user.role in ["admin", "dispatcher"]
            or (user.role == "police" and alert.sent_to_user_id == user.id)
        ):
            return Response(
                {"detail": "You do not have permission to update this alert."},
                status=status.HTTP_403_FORBIDDEN,
            )

        new_status = request.data.get("alert_status")
        remarks = request.data.get("remarks", alert.remarks)

        allowed_statuses = [
            SignalAlert.STATUS_PENDING,
            SignalAlert.STATUS_ACKNOWLEDGED,
            SignalAlert.STATUS_CLEARED,
            SignalAlert.STATUS_SKIPPED,
            SignalAlert.STATUS_FAILED,
        ]

        if new_status not in allowed_statuses:
            return Response(
                {"error": "Invalid alert status"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        alert.alert_status = new_status
        alert.remarks = remarks

        if new_status == SignalAlert.STATUS_ACKNOWLEDGED:
            alert.acknowledged_at = timezone.now()

        if new_status == SignalAlert.STATUS_CLEARED:
            alert.cleared_at = timezone.now()

        alert.save()

        serializer = self.get_serializer(alert)
        return Response(serializer.data)

    def partial_update(self, request, *args, **kwargs):
        return self.update(request, *args, **kwargs)