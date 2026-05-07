from rest_framework.routers import DefaultRouter
from .views import AmbulanceBookingViewSet

router = DefaultRouter()
router.register(r"bookings", AmbulanceBookingViewSet, basename="booking")

urlpatterns = router.urls