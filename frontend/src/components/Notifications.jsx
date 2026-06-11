import { useEffect, useState } from "react";
import api from "../api/axios";

function Notifications() {
  const user = JSON.parse(localStorage.getItem("user"));
  const role = user?.is_superuser ? "admin" : user?.role;

  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);

  const fetchNotifications = async () => {
    const newNotifications = [];

    try {
      if (role === "police") {
        const alertResponse = await api.get("/alerts/");
        const pendingAlerts = alertResponse.data.filter(
          (alert) => alert.alert_status === "pending"
        );

        pendingAlerts.forEach((alert) => {
          newNotifications.push({
            id: `police-alert-${alert.id}`,
            title: "New Signal Alert",
            message: `${alert.ambulance_number || "Ambulance"} approaching ${
              alert.signal_name || "your signal"
            } in ${alert.eta_seconds} seconds.`,
            type: "danger",
          });
        });
      }

      if (role === "hospital") {
        const tripResponse = await api.get("/trips/");
        const activeCases = tripResponse.data.filter(
          (trip) => !["closed", "cancelled"].includes(trip.status)
        );

        activeCases.forEach((trip) => {
          newNotifications.push({
            id: `hospital-trip-${trip.id}`,
            title: "Incoming Ambulance",
            message: `${trip.ambulance_number} arriving for ${trip.severity} case. ETA: ${
              trip.estimated_arrival_minutes || "-"
            } min.`,
            type: trip.severity === "critical" ? "danger" : "warning",
          });
        });
      }

      if (role === "driver") {
        const tripResponse = await api.get("/trips/");
        const activeTrips = tripResponse.data.filter(
          (trip) => !["closed", "cancelled"].includes(trip.status)
        );

        activeTrips.forEach((trip) => {
          newNotifications.push({
            id: `driver-trip-${trip.id}`,
            title: "Active Trip",
            message: `Trip to ${trip.hospital_name} is currently ${trip.status.replaceAll(
              "_",
              " "
            )}.`,
            type: "info",
          });
        });

        const alertResponse = await api.get("/alerts/");
        const pendingAlerts = alertResponse.data.filter(
          (alert) =>
            alert.alert_status === "pending" ||
            alert.alert_status === "acknowledged"
        );

        pendingAlerts.forEach((alert) => {
          newNotifications.push({
            id: `driver-alert-${alert.id}`,
            title: "Signal Clearance Update",
            message: `${alert.signal_name} status: ${alert.alert_status}.`,
            type: "warning",
          });
        });
      }

      if (role === "admin" || role === "dispatcher") {
        const reportResponse = await api.get("/reports/dashboard/");
        const report = reportResponse.data;

        if (report.pending_alerts > 0) {
          newNotifications.push({
            id: "admin-pending-alerts",
            title: "Pending Signal Alerts",
            message: `${report.pending_alerts} signal alert(s) waiting for clearance.`,
            type: "warning",
          });
        }

        if (report.active_trips > 0) {
          newNotifications.push({
            id: "admin-active-trips",
            title: "Active Emergency Trips",
            message: `${report.active_trips} emergency trip(s) currently active.`,
            type: "info",
          });
        }

        if (report.available_ambulances === 0 && report.total_ambulances > 0) {
          newNotifications.push({
            id: "admin-no-ambulance",
            title: "No Available Ambulances",
            message: "All ambulances are currently dispatched or unavailable.",
            type: "danger",
          });
        }
      }

      setNotifications(newNotifications);
    } catch (err) {
      // Silent fail so navbar does not break if one API is restricted
    }
  };

  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(() => {
      fetchNotifications();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="notification-wrapper">
      <button
        className="notification-button"
        onClick={() => setOpen((previous) => !previous)}
      >
        🔔
        {notifications.length > 0 && (
          <span className="notification-count">{notifications.length}</span>
        )}
      </button>

      {open && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <h3>Notifications</h3>
            <small>Auto-refresh every 5s</small>
          </div>

          {notifications.length === 0 ? (
            <div className="notification-empty">
              No new notifications.
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`notification-item ${item.type}`}
              >
                <strong>{item.title}</strong>
                <p>{item.message}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default Notifications;