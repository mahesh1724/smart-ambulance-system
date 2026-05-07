from rest_framework.routers import DefaultRouter
from .views import TrafficSignalViewSet

router = DefaultRouter()
router.register(r"signals", TrafficSignalViewSet, basename="signal")

urlpatterns = router.urls