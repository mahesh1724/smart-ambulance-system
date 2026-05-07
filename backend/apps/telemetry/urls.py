from rest_framework.routers import DefaultRouter
from .views import AmbulanceTelemetryViewSet

router = DefaultRouter()
router.register(r"telemetry", AmbulanceTelemetryViewSet, basename="telemetry")

urlpatterns = router.urls