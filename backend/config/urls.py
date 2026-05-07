from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path, include


urlpatterns = [
    path("admin/", admin.site.urls),

    path("api/v1/", include("apps.users.urls")),
    path("api/v1/", include("apps.ambulances.urls")),
    path("api/v1/", include("apps.hospitals.urls")),
    path("api/v1/", include("apps.signals.urls")),
    path("api/v1/", include("apps.trips.urls")),
    path("api/v1/", include("apps.telemetry.urls")),
    path("api/v1/", include("apps.alerts.urls")),
    path("api/v1/", include("apps.logs.urls")),
    path("api/v1/", include("apps.reports.urls")),
    path("api/v1/", include("apps.public_profiles.urls")),
    path("api/v1/", include("apps.bookings.urls")),
    path("api/v1/", include("apps.contact_messages.urls")),
]


if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)