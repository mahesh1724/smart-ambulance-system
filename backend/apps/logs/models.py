import uuid
from django.db import models
from django.conf import settings


class SystemLog(models.Model):
    LEVEL_INFO = "info"
    LEVEL_WARN = "warn"
    LEVEL_ERROR = "error"
    LEVEL_SECURITY = "security"

    LOG_LEVEL_CHOICES = [
        (LEVEL_INFO, "Info"),
        (LEVEL_WARN, "Warning"),
        (LEVEL_ERROR, "Error"),
        (LEVEL_SECURITY, "Security"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    actor_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="system_logs"
    )

    entity_type = models.CharField(max_length=40)
    entity_id = models.UUIDField(null=True, blank=True)

    action = models.CharField(max_length=80)

    log_level = models.CharField(
        max_length=10,
        choices=LOG_LEVEL_CHOICES,
        default=LEVEL_INFO
    )

    details_json = models.JSONField(null=True, blank=True)
    ip_address = models.CharField(max_length=64, null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.entity_type} - {self.action}"