from rest_framework.routers import DefaultRouter
from .views import EmergencyTripViewSet

router = DefaultRouter()
router.register(r"trips", EmergencyTripViewSet, basename="trip")

urlpatterns = router.urls