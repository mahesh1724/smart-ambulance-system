from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import SystemLog
from .serializers import SystemLogSerializer


class SystemLogViewSet(viewsets.ModelViewSet):
    serializer_class = SystemLogSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser or user.role == "admin":
            return (
                SystemLog.objects.select_related("actor_user")
                .all()
                .order_by("-created_at")
            )

        return SystemLog.objects.none()

    def perform_create(self, serializer):
        serializer.save(actor_user=self.request.user)