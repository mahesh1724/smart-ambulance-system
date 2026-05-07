from rest_framework.routers import DefaultRouter
from .views import SignalAlertViewSet

router = DefaultRouter()
router.register(r"alerts", SignalAlertViewSet, basename="alert")

urlpatterns = router.urls