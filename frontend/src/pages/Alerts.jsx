import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function Alerts() {
  const user = JSON.parse(localStorage.getItem("user"));
  const role = user?.is_superuser ? "admin" : user?.role;

  const isPolice = role === "police";
  const isHeadPolice = role === "head_police";
  const isAdminOrDispatcher = role === "admin" || role === "dispatcher";
  const canUpdateAlerts = isPolice;

  const navigate = useNavigate();

  const [alerts, setAlerts] = useState([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(false);
  const [statusLoadingId, setStatusLoadingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const getErrorMessage = (err, fallback) => {
    return (
      err.response?.data?.detail ||
      err.response?.data?.error ||
      (err.response?.data ? JSON.stringify(err.response.data) : "") ||
      fallback
    );
  };

  const fetchAlerts = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/alerts/");
      setAlerts(normalizeList(response.data));
    } catch (err) {
      const statusCode = err.response?.status;
      const detail = getErrorMessage(err, "Failed to load alerts.");

      /*
        Head Police is a monitor-only role. If the backend is not yet allowing
        head_police to read /alerts/, do not show the ugly permission banner in UI.
        Backend still needs to allow this role for real data to appear.
      */
      if (isHeadPolice && (statusCode === 403 || statusCode === 401)) {
        setAlerts([]);
        setError("");
        return;
      }

      setError(detail);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      fetchAlerts();
    }, 5000);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  const pendingAlerts = alerts.filter(
    (alert) => alert.alert_status === "pending"
  );

  const acknowledgedAlerts = alerts.filter(
    (alert) => alert.alert_status === "acknowledged"
  );

  const clearedAlerts = alerts.filter(
    (alert) => alert.alert_status === "cleared"
  );

  const failedAlerts = alerts.filter(
    (alert) => alert.alert_status === "failed"
  );

  const getPoliceName = (alert) => {
    return (
      alert.police_name ||
      alert.assigned_police_name ||
      alert.police_full_name ||
      "No police available"
    );
  };

  const getPoliceLoginId = (alert) => {
  return (
    alert.police_employee_code ||
    alert.assigned_police_employee_code ||
    alert.police_user_employee_code ||
    alert.police_code ||
    "-"
  );
};

  const getAlertStatusText = (status) => {
    if (!status) return "-";
    return String(status).replaceAll("_", " ");
  };

  const updateAlertStatus = async (alertId, newStatus, remarks = "") => {
    if (!canUpdateAlerts) {
      setError("Only assigned traffic police can update signal alert status.");
      return;
    }

    setStatusLoadingId(alertId);
    setMessage("");
    setError("");

    try {
      const payload = {
        alert_status: newStatus,
      };

      if (remarks) {
        payload.remarks = remarks;
      }

      await api.patch(`/alerts/${alertId}/`, payload);

      if (newStatus === "acknowledged") {
        setMessage("Alert acknowledged successfully.");
      } else if (newStatus === "cleared") {
        setMessage("Route marked as cleared successfully.");
      } else if (newStatus === "failed") {
        setMessage("Alert marked as blocked/failed.");
      } else {
        setMessage("Alert status updated successfully.");
      }

      fetchAlerts();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update alert status."));
    } finally {
      setStatusLoadingId(null);
    }
  };

  const markBlocked = (alertId) => {
    if (!canUpdateAlerts) {
      setError("Only assigned traffic police can update signal alert status.");
      return;
    }

    const remarks = window.prompt(
      "Enter reason for blockage/failure:",
      "Road blocked / unable to clear immediately."
    );

    if (remarks === null) return;

    updateAlertStatus(alertId, "failed", remarks);
  };

  const renderPoliceAlertCard = (alert) => {
    const isPending = alert.alert_status === "pending";
    const isAcknowledged = alert.alert_status === "acknowledged";
    const isCleared = alert.alert_status === "cleared";
    const isFailed = alert.alert_status === "failed";

    return (
      <div
        className={`police-alert-card ${alert.priority_level} ${alert.alert_status}`}
        key={alert.id}
      >
        <div className="police-alert-header">
          <div>
            <h3>{alert.signal_name || "Unknown Signal"}</h3>
            <p>Ambulance: {alert.ambulance_number || "-"}</p>
          </div>

          <div className="eta-box">
            <span>{alert.eta_seconds || "-"}</span>
            <small>seconds</small>
          </div>
        </div>

        <div className="police-alert-details">
          <div>
            <b>Priority</b>
            <span className={`status-badge ${alert.priority_level}`}>
              {alert.priority_level || "-"}
            </span>
          </div>

          <div>
            <b>Status</b>
            <span className={`status-badge ${alert.alert_status}`}>
              {getAlertStatusText(alert.alert_status)}
            </span>
          </div>

          <div>
            <b>Trip Status</b>
            <span>{alert.trip_status?.replaceAll("_", " ") || "-"}</span>
          </div>

          <div>
            <b>Remarks</b>
            <span>{alert.remarks || "-"}</span>
          </div>
        </div>

        <div className="police-alert-actions">
          {alert.trip && (
            <button
              className="secondary-btn small-action-btn"
              onClick={() => navigate(`/trips/${alert.trip}/route-map`)}
            >
              View Route
            </button>
          )}

          {canUpdateAlerts && isPending && (
            <button
              className="edit-btn"
              disabled={statusLoadingId === alert.id}
              onClick={() => updateAlertStatus(alert.id, "acknowledged")}
            >
              Acknowledge
            </button>
          )}

          {canUpdateAlerts && (isPending || isAcknowledged) && (
            <button
              className="live-btn small-action-btn"
              disabled={statusLoadingId === alert.id}
              onClick={() => updateAlertStatus(alert.id, "cleared")}
            >
              Clear Route
            </button>
          )}

          {canUpdateAlerts && (isPending || isAcknowledged) && (
            <button
              className="danger-btn"
              disabled={statusLoadingId === alert.id}
              onClick={() => markBlocked(alert.id)}
            >
              Mark Blocked
            </button>
          )}

          {isCleared && (
            <span className="final-status-text success-text">
              Route already cleared
            </span>
          )}

          {isFailed && (
            <span className="final-status-text danger-text">
              Marked as blocked/failed
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderAlertTable = () => {
    return (
      <table>
        <thead>
          <tr>
            <th>Ambulance</th>
            <th>Trip</th>
            <th>Signal</th>
            <th>Police</th>
            <th>Police Login ID</th>
            <th>ETA</th>
            <th>Priority</th>
            <th>Status</th>
            <th>Remarks</th>
            <th>Created</th>
            <th>Cleared</th>
            <th>Route</th>
          </tr>
        </thead>

        <tbody>
          {alerts.length === 0 ? (
            <tr>
              <td colSpan="12" className="empty-cell">
                {isHeadPolice
                  ? "No signal alerts found. If alerts were already generated, allow head_police to read /alerts/ in backend."
                  : "No signal alerts found."}
              </td>
            </tr>
          ) : (
            alerts.map((alert) => (
              <tr key={alert.id}>
                <td>{alert.ambulance_number || "-"}</td>

                <td>{alert.trip || "-"}</td>

                <td>{alert.signal_name || "-"}</td>

                <td>{getPoliceName(alert)}</td>

                <td>{getPoliceLoginId(alert)}</td>

                <td>
                  {alert.eta_seconds !== null && alert.eta_seconds !== undefined
                    ? `${alert.eta_seconds} sec`
                    : "-"}
                </td>

                <td>
                  <span className={`status-badge ${alert.priority_level}`}>
                    {alert.priority_level || "-"}
                  </span>
                </td>

                <td>
                  <span className={`status-badge ${alert.alert_status}`}>
                    {getAlertStatusText(alert.alert_status)}
                  </span>
                </td>

                <td>{alert.remarks || "-"}</td>

                <td>
                  {alert.created_at
                    ? new Date(alert.created_at).toLocaleString()
                    : alert.sent_at
                    ? new Date(alert.sent_at).toLocaleString()
                    : "-"}
                </td>

                <td>
                  {alert.cleared_at
                    ? new Date(alert.cleared_at).toLocaleString()
                    : "-"}
                </td>

                <td>
                  {alert.trip ? (
                    <button
                      className="secondary-btn small-action-btn"
                      onClick={() => navigate(`/trips/${alert.trip}/route-map`)}
                    >
                      View Route
                    </button>
                  ) : (
                    "-"
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    );
  };

  return (
    <Layout>
      <div className="page">
        <h1>
          {isPolice
            ? "Traffic Police Alert Panel"
            : isHeadPolice
            ? "Head Police Signal Alerts Monitor"
            : "Signal Alerts Monitor"}
        </h1>

        <p>
          {isPolice
            ? "View assigned ambulance priority alerts and clear traffic routes quickly."
            : isHeadPolice
            ? "Monitor all ambulance signal alerts, assigned signal police, and route status."
            : "Signal alerts are created automatically by ambulance telemetry."}
        </p>

        <div className="info-box">
          Manual alert creation is disabled. Alerts are generated automatically
          when driver telemetry shows an ambulance near a route signal assigned
          to an on-duty police officer.
        </div>

        {isHeadPolice && (
          <div className="info-box">
            Head Police is monitor-only here. If no alerts are visible even after
            trips generate alerts, backend permission must allow head_police to
            read the alerts API.
          </div>
        )}

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="police-stats-grid">
          <div className="police-stat-card urgent">
            <h3>Pending Alerts</h3>
            <p>{pendingAlerts.length}</p>
          </div>

          <div className="police-stat-card active">
            <h3>Acknowledged</h3>
            <p>{acknowledgedAlerts.length}</p>
          </div>

          <div className="police-stat-card cleared">
            <h3>Cleared</h3>
            <p>{clearedAlerts.length}</p>
          </div>

          <div className="police-stat-card failed">
            <h3>Blocked / Failed</h3>
            <p>{failedAlerts.length}</p>
          </div>
        </div>

        <div className="table-card">
          <div className="table-header">
            <div>
              <h2>
                {isPolice
                  ? "Emergency Alert Queue"
                  : isHeadPolice
                  ? "All Signal Alerts"
                  : "Alert List"}
              </h2>
              <p>
                Auto refresh:{" "}
                <b className={autoRefresh ? "check-ok" : "check-bad"}>
                  {autoRefresh ? "ON" : "OFF"}
                </b>
              </p>
            </div>

            <div className="telemetry-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={fetchAlerts}
                disabled={loading}
              >
                {loading ? "Refreshing..." : "Refresh Now"}
              </button>

              <button
                type="button"
                className={autoRefresh ? "danger-btn" : "live-btn"}
                onClick={() => setAutoRefresh((previous) => !previous)}
              >
                {autoRefresh ? "Stop Auto Refresh" : "Start Auto Refresh"}
              </button>
            </div>
          </div>

          {isPolice ? (
            alerts.length === 0 ? (
              <div className="empty-police-alerts">
                No assigned signal alerts found.
              </div>
            ) : (
              <div className="police-alert-grid">
                {alerts.map((alert) => renderPoliceAlertCard(alert))}
              </div>
            )
          ) : (
            renderAlertTable()
          )}
        </div>
      </div>
    </Layout>
  );
}

export default Alerts;
