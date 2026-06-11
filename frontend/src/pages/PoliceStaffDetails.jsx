import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function PoliceStaffDetails() {
  const { policeId } = useParams();
  const navigate = useNavigate();

  const [police, setPolice] = useState(null);
  const [signals, setSignals] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const getPoliceId = (item) => {
    return (
      item?.employee_code ||
      item?.police_code ||
      item?.user_code ||
      "-"
    );
  };

  const fetchDetails = async () => {
    setLoading(true);
    setError("");

    try {
      const [usersResult, signalsResult, alertsResult] =
        await Promise.allSettled([
          api.get("/users/"),
          api.get("/signals/"),
          api.get("/alerts/"),
        ]);

      if (usersResult.status === "fulfilled") {
        const users = normalizeList(usersResult.value.data);
        const foundPolice = users.find(
          (item) => String(item.id) === String(policeId)
        );

        setPolice(foundPolice || null);
      } else {
        setError(
          usersResult.reason?.response?.data?.detail ||
            "Failed to load police user details."
        );
      }

      setSignals(
        signalsResult.status === "fulfilled"
          ? normalizeList(signalsResult.value.data)
          : []
      );

      setAlerts(
        alertsResult.status === "fulfilled"
          ? normalizeList(alertsResult.value.data)
          : []
      );
    } catch (err) {
      setError("Failed to load police details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [policeId]);

  const assignedSignals = useMemo(() => {
    return signals.filter((signal) => {
      return (
        String(signal.police_user) === String(policeId) ||
        String(signal.police_user_id) === String(policeId) ||
        String(signal.assigned_police) === String(policeId) ||
        String(signal.assigned_police_id) === String(policeId)
      );
    });
  }, [signals, policeId]);

  const policeAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      return (
        String(alert.sent_to_user) === String(policeId) ||
        String(alert.police_user) === String(policeId) ||
        String(alert.police_user_id) === String(policeId) ||
        String(alert.sent_to_user_id) === String(policeId)
      );
    });
  }, [alerts, policeId]);

  const pendingAlerts = policeAlerts.filter(
    (alert) => alert.alert_status === "pending"
  );

  const clearedAlerts = policeAlerts.filter(
    (alert) => alert.alert_status === "cleared"
  );

  if (loading) {
    return (
      <Layout>
        <div className="page">
          <h1>Police Details</h1>
          <div className="table-card">
            <p>Loading police details...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (!police) {
    return (
      <Layout>
        <div className="page">
          <div className="dashboard-hero">
            <div>
              <h1>Police Details</h1>
              <p>Police staff not found.</p>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/police-staff")}
            >
              Back
            </button>
          </div>

          {error && <div className="error-box">{error}</div>}
        </div>
      </Layout>
    );
  }

  const policeProfile = police.police_profile || {};

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>{police.full_name || police.employee_code || "Police Staff"}</h1>
            <p>
              Police ID: <b>{getPoliceId(police)}</b>
            </p>
            <span className="status-badge police">Traffic Police</span>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={() => navigate("/police-staff")}
          >
            Back to Police Staff
          </button>
        </div>

        {error && <div className="error-box">{error}</div>}

        <div className="dashboard-grid advanced-dashboard-grid">
          <div className="dashboard-card signal-card">
            <h3>Assigned Signals</h3>
            <p>{assignedSignals.length}</p>
            <span>Traffic signals assigned</span>
          </div>

          <div className="dashboard-card alert-card">
            <h3>Total Alerts</h3>
            <p>{policeAlerts.length}</p>
            <span>Alerts received</span>
          </div>

          <div className="dashboard-card pending-card">
            <h3>Pending Alerts</h3>
            <p>{pendingAlerts.length}</p>
            <span>Waiting for action</span>
          </div>

          <div className="dashboard-card cleared-card">
            <h3>Cleared Alerts</h3>
            <p>{clearedAlerts.length}</p>
            <span>Completed alerts</span>
          </div>
        </div>

        <div className="table-card">
          <h2>Police Profile</h2>

          <div className="role-profile-grid">
            <div className="role-profile-item">
              <span>Full Name</span>
              <b>{police.full_name || "-"}</b>
            </div>

            <div className="role-profile-item">
              <span>Login ID / Employee ID</span>
              <b>{getPoliceId(police)}</b>
            </div>

            <div className="role-profile-item">
              <span>Email</span>
              <b>{police.email || "-"}</b>
            </div>

            <div className="role-profile-item">
              <span>Phone</span>
              <b>{police.phone || "-"}</b>
            </div>

            <div className="role-profile-item">
              <span>Duty Status</span>
              <b
                className={
                  police.police_is_on_duty ||
                  policeProfile.police_is_on_duty ||
                  policeProfile.is_on_duty
                    ? "check-ok"
                    : "check-bad"
                }
              >
                {police.police_is_on_duty ||
                policeProfile.police_is_on_duty ||
                policeProfile.is_on_duty
                  ? "On Duty"
                  : "Off Duty"}
              </b>
            </div>

            <div className="role-profile-item">
              <span>Last Duty Latitude</span>
              <b>
                {police.police_duty_lat ||
                  policeProfile.police_duty_lat ||
                  policeProfile.last_duty_lat ||
                  "-"}
              </b>
            </div>

            <div className="role-profile-item">
              <span>Last Duty Longitude</span>
              <b>
                {police.police_duty_lng ||
                  policeProfile.police_duty_lng ||
                  policeProfile.last_duty_lng ||
                  "-"}
              </b>
            </div>

            <div className="role-profile-item full-width">
              <span>Last Location Updated</span>
              <b>
                {police.police_last_location_at ||
                policeProfile.police_last_location_at ||
                policeProfile.last_duty_location_at
                  ? new Date(
                      police.police_last_location_at ||
                        policeProfile.police_last_location_at ||
                        policeProfile.last_duty_location_at
                    ).toLocaleString()
                  : "-"}
              </b>
            </div>
          </div>
        </div>

        <div className="table-card">
          <h2>Assigned Signals</h2>

          <table>
            <thead>
              <tr>
                <th>Signal</th>
                <th>Road</th>
                <th>Control Mode</th>
                <th>Status</th>
                <th>Latitude</th>
                <th>Longitude</th>
              </tr>
            </thead>

            <tbody>
              {assignedSignals.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-cell">
                    No assigned signals found.
                  </td>
                </tr>
              ) : (
                assignedSignals.map((signal) => (
                  <tr key={signal.id}>
                    <td>{signal.junction_name || signal.signal_name || "-"}</td>
                    <td>{signal.road_label || "-"}</td>
                    <td>
                      <span className={`status-badge ${signal.control_mode}`}>
                        {signal.control_mode || "-"}
                      </span>
                    </td>
                    <td>{signal.is_active ? "Active" : "Inactive"}</td>
                    <td>{signal.lat || "-"}</td>
                    <td>{signal.lng || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="table-card">
          <h2>Signal Alerts Handled</h2>

          <table>
            <thead>
              <tr>
                <th>Ambulance</th>
                <th>Signal</th>
                <th>Priority</th>
                <th>Status</th>
                <th>ETA</th>
                <th>Remarks</th>
                <th>Created</th>
              </tr>
            </thead>

            <tbody>
              {policeAlerts.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-cell">
                    No alerts found for this police staff.
                  </td>
                </tr>
              ) : (
                policeAlerts.map((alert) => (
                  <tr key={alert.id}>
                    <td>{alert.ambulance_number || "-"}</td>
                    <td>{alert.signal_name || "-"}</td>
                    <td>
                      <span className={`status-badge ${alert.priority_level}`}>
                        {alert.priority_level || "-"}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${alert.alert_status}`}>
                        {alert.alert_status || "-"}
                      </span>
                    </td>
                    <td>
                      {alert.eta_seconds !== null &&
                      alert.eta_seconds !== undefined
                        ? `${alert.eta_seconds} sec`
                        : "-"}
                    </td>
                    <td>{alert.remarks || "-"}</td>
                    <td>
                      {alert.created_at
                        ? new Date(alert.created_at).toLocaleString()
                        : "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}

export default PoliceStaffDetails;