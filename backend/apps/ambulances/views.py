from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.users.permissions import IsAdminOrDispatcher
from .models import Ambulance
from .serializers import AmbulanceSerializer, PublicAmbulanceSerializer


class AmbulanceViewSet(viewsets.ModelViewSet):
    queryset = Ambulance.objects.select_related("driver").all().order_by("-created_at")
    serializer_class = AmbulanceSerializer

    def get_permissions(self):
        if self.action == "public_available":
            return [AllowAny()]

        if self.action in ["create", "update", "partial_update", "destroy"]:
            return [IsAdminOrDispatcher()]

        return [IsAuthenticated()]

    @action(detail=False, methods=["get"], url_path="public-available")
    def public_available(self, request):
        """
        Public-safe endpoint for public map.

        Shows only available ambulances with location.
        Does not expose driver details, device_id, notes, trip, or patient data.
        """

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