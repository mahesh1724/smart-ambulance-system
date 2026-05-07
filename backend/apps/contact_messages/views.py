from django.db.models import Q
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.users.models import CustomUser
from apps.users.permissions import IsAdminOrSuperUser

from .models import ContactMessage
from .serializers import (
    ContactMessageSerializer,
    ContactMessageStatusUpdateSerializer,
)


class ContactMessageViewSet(viewsets.ModelViewSet):
    queryset = ContactMessage.objects.select_related("user").all()
    serializer_class = ContactMessageSerializer

    def get_permissions(self):
        if self.action in ["create", "my_messages"]:
            return [AllowAny()]

        return [IsAuthenticated(), IsAdminOrSuperUser()]

    def get_queryset(self):
        queryset = ContactMessage.objects.select_related("user").all()

        status_filter = self.request.query_params.get("status", "").strip().lower()
        user_type = self.request.query_params.get("user_type", "").strip().lower()
        search = self.request.query_params.get("search", "").strip()

        if status_filter:
            queryset = queryset.filter(status=status_filter)

        if user_type:
            queryset = queryset.filter(user_type=user_type)

        if search:
            queryset = queryset.filter(
                Q(full_name__icontains=search)
                | Q(user_identifier__icontains=search)
                | Q(contact_number__icontains=search)
                | Q(message__icontains=search)
                | Q(subject__icontains=search)
            )

        return queryset.order_by("-created_at")

    def create(self, request, *args, **kwargs):
        data = request.data.copy()

        user = request.user if request.user and request.user.is_authenticated else None

        if user:
            role = CustomUser.ROLE_ADMIN if user.is_superuser else user.role

            data["user_type"] = role or ContactMessage.USER_TYPE_UNKNOWN
            data["user_identifier"] = (
                user.employee_code or user.username or str(user.id)
            )
            data["full_name"] = user.full_name or user.username
            data["contact_number"] = user.phone or data.get("contact_number", "")

        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)

        contact_message = serializer.save(user=user if user else None)

        response_serializer = self.get_serializer(contact_message)

        return Response(
            {
                "message": "Your message has been sent to admin successfully.",
                "contact_message": response_serializer.data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["get"], url_path="my-messages")
    def my_messages(self, request):
        """
        Allows normal users/public patients to see their own sent messages.

        Staff users:
        - If authenticated, messages are filtered by request.user.

        Public patients:
        - Uses user_type, user_identifier, and contact_number from query params.
        """

        user = request.user if request.user and request.user.is_authenticated else None

        queryset = ContactMessage.objects.select_related("user").all()

        if user:
            queryset = queryset.filter(user=user).order_by("-created_at")
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data, status=status.HTTP_200_OK)

        user_type = request.query_params.get("user_type", "").strip().lower()
        user_identifier = request.query_params.get("user_identifier", "").strip()
        contact_number = request.query_params.get("contact_number", "").strip()

        if not user_type or not user_identifier:
            return Response(
                {
                    "detail": (
                        "user_type and user_identifier are required to fetch "
                        "public sent messages."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        queryset = queryset.filter(
            user_type=user_type,
            user_identifier=user_identifier,
        )

        if contact_number:
            queryset = queryset.filter(contact_number=contact_number)

        queryset = queryset.order_by("-created_at")

        serializer = self.get_serializer(queryset, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        total_messages = ContactMessage.objects.count()
        new_messages = ContactMessage.objects.filter(
            status=ContactMessage.STATUS_NEW
        ).count()
        read_messages = ContactMessage.objects.filter(
            status=ContactMessage.STATUS_READ
        ).count()
        resolved_messages = ContactMessage.objects.filter(
            status=ContactMessage.STATUS_RESOLVED
        ).count()

        return Response(
            {
                "total_messages": total_messages,
                "new_messages": new_messages,
                "read_messages": read_messages,
                "resolved_messages": resolved_messages,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["patch"], url_path="update-status")
    def update_status(self, request, pk=None):
        contact_message = self.get_object()

        serializer = ContactMessageStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data["status"]
        admin_note = serializer.validated_data.get("admin_note", "")

        contact_message.status = new_status

        if admin_note:
            contact_message.admin_note = admin_note

        if new_status == ContactMessage.STATUS_READ:
            contact_message.read_at = timezone.now()

        if new_status == ContactMessage.STATUS_RESOLVED:
            if not contact_message.read_at:
                contact_message.read_at = timezone.now()

            contact_message.resolved_at = timezone.now()

        contact_message.save(
            update_fields=[
                "status",
                "admin_note",
                "read_at",
                "resolved_at",
                "updated_at",
            ]
        )

        response_serializer = self.get_serializer(contact_message)

        return Response(
            {
                "message": "Contact message status updated successfully.",
                "contact_message": response_serializer.data,
            },
            status=status.HTTP_200_OK,
        )