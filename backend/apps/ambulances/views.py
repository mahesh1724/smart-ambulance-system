from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.users.models import CustomUser
from .models import Ambulance
from .serializers import AmbulanceSerializer, PublicAmbulanceSerializer


class AmbulanceViewSet(viewsets.ModelViewSet):
    queryset = Ambulance.objects.select_related("driver").all().order_by("-created_at")
    serializer_class = AmbulanceSerializer

    def get_permissions(self):
        if self.action == "public_available":
            return [AllowAny()]

        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user

        if not user or not user.is_authenticated:
            raise PermissionDenied("Authentication required.")

        if (
            user.is_superuser
            or user.role == CustomUser.ROLE_ADMIN
            or user.role == CustomUser.ROLE_DISPATCHER
        ):
            return Ambulance.objects.select_related("driver").all().order_by("-created_at")

        if user.role == CustomUser.ROLE_HEAD_AMBULANCES:
            return Ambulance.objects.select_related("driver").filter(
                driver__created_by=user
            ).order_by("-created_at")

        if user.role == CustomUser.ROLE_DRIVER:
            return Ambulance.objects.select_related("driver").filter(
                driver=user
            ).order_by("-created_at")

        raise PermissionDenied("You do not have permission to view ambulances.")

    def perform_create(self, serializer):
        user = self.request.user

        if (
            user.is_superuser
            or user.role == CustomUser.ROLE_ADMIN
            or user.role == CustomUser.ROLE_DISPATCHER
            or user.role == CustomUser.ROLE_HEAD_AMBULANCES
        ):
            serializer.save()
            return

        raise PermissionDenied("You do not have permission to add ambulances.")

    def perform_update(self, serializer):
        user = self.request.user

        if (
            user.is_superuser
            or user.role == CustomUser.ROLE_ADMIN
            or user.role == CustomUser.ROLE_DISPATCHER
            or user.role == CustomUser.ROLE_HEAD_AMBULANCES
        ):
            serializer.save()
            return

        raise PermissionDenied("You do not have permission to update ambulances.")

    def perform_destroy(self, instance):
        user = self.request.user

        if (
            user.is_superuser
            or user.role == CustomUser.ROLE_ADMIN
            or user.role == CustomUser.ROLE_DISPATCHER
            or user.role == CustomUser.ROLE_HEAD_AMBULANCES
        ):
            instance.delete()
            return

        raise PermissionDenied("You do not have permission to delete ambulances.")

    @action(detail=False, methods=["get"], url_path="public-available")
    def public_available(self, request):
        ambulances = (
            Ambulance.objects.filter(
                status=Ambulance.STATUS_AVAILABLE,
                current_lat__isnull=False,
                current_lng__isnull=False,
            )
            .order_by("-last_ping_at", "vehicle_number")
        )

        serializer = PublicAmbulanceSerializer(ambulances, many=True)

        return Response(serializer.data)