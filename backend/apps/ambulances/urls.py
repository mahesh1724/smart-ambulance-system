from rest_framework.routers import DefaultRouter
from .views import AmbulanceViewSet

router = DefaultRouter()
router.register(r"ambulances", AmbulanceViewSet, basename="ambulance")

urlpatterns = router.urls