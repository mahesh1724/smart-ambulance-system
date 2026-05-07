from django.urls import path
from .views import DashboardReportView

urlpatterns = [
    path("reports/dashboard/", DashboardReportView.as_view(), name="dashboard_report"),
]