from rest_framework.routers import DefaultRouter
from .views import PublicProfileViewSet

router = DefaultRouter()
router.register(r"public-profiles", PublicProfileViewSet, basename="public-profile")

urlpatterns = router.urls