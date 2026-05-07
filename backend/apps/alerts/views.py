from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.response import Response

from apps.users.permissions import IsAdminDispatcherPoliceOrDriver
from .models import SignalAlert
from .serializers import SignalAlertSerializer


class SignalAlertViewSet(viewsets.ModelViewSet):
    serializer_class = SignalAlertSerializer
    permission_classes = [IsAdminDispatcherPoliceOrDriver]

    def get_queryset(self):
        user = self.request.user

        base_queryset = SignalAlert.objects.select_related(
            "trip",
            "trip__ambulance",
            "signal",
            "sent_to_user"
        ).all().order_by("-created_at")

        if user.is_superuser or user.role in ["admin", "dispatcher"]:
            return base_queryset

        if user.role == "police":
            return base_queryset.filter(sent_to_user=user)

        if user.role == "driver":
            return base_queryset.filter(trip__ambulance__driver=user)

        return SignalAlert.objects.none()

    def update(self, request, *args, **kwargs):
        alert = self.get_object()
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
                status=status.HTTP_400_BAD_REQUEST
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