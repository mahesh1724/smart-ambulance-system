import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function PoliceDashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [assignedSignals, setAssignedSignals] = useState([]);
  const [alerts, setAlerts] = useState([]);

  const [officerName, setOfficerName] = useState("");
  const [lastLocation, setLastLocation] = useState(null);

  const [loading, setLoading] = useState(true);
  const [dutyLoading, setDutyLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const policeDutyIntervalRef = useRef(null);

  const fetchCurrentUser = async () => {
    const response = await api.get("/auth/me/");
    setUser(response.data);
    localStorage.setItem("user", JSON.stringify(response.data));

    const policeProfile = response.data?.police_profile;

    if (policeProfile?.police_duty_officer_name) {
      setOfficerName(policeProfile.police_duty_officer_name);
    }

    if (policeProfile?.police_duty_lat && policeProfile?.police_duty_lng) {
      setLastLocation({
        lat: policeProfile.police_duty_lat,
        lng: policeProfile.police_duty_lng,
        recorded_at: policeProfile.police_last_location_at,
      });
    }

    return response.data;
  };

  const fetchAssignedSignals = async () => {
    try {
      const response = await api.get("/signals/");
      setAssignedSignals(response.data);
      return response.data;
    } catch (err) {
      setAssignedSignals([]);
      return [];
    }
  };

  const fetchAlerts = async () => {
    try {
      const response = await api.get("/alerts/");
      setAlerts(response.data);
    } catch (err) {
      setAlerts([]);
    }
  };

  const refreshPoliceData = async () => {
    await fetchCurrentUser();
    await fetchAssignedSignals();
    await fetchAlerts();
  };

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      await refreshPoliceData();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load police dashboard.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();

    return () => {
      if (policeDutyIntervalRef.current) {
        clearInterval(policeDutyIntervalRef.current);
      }
    };
  }, []);

  const policeProfile = user?.police_profile;
  const isPoliceOnDuty = Boolean(policeProfile?.police_is_on_duty);

  const getLocationPosition = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser."));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => resolve(position),
        (locationError) => {
          if (locationError.code === 1) {
            reject(
              new Error("Location permission denied. Please allow location access.")
            );
          } else if (locationError.code === 2) {
            reject(new Error("Location unavailable. Check GPS/internet."));
          } else if (locationError.code === 3) {
            reject(new Error("Location request timed out. Try again."));
          } else {
            reject(new Error("Failed to get current location."));
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    });
  };

  const sendPoliceDutyLocation = async () => {
    const position = await getLocationPosition();

    const payload = {
      lat: position.coords.latitude.toFixed(7),
      lng: position.coords.longitude.toFixed(7),
    };

    const response = await api.post("/auth/police-duty/location/", payload);

    setUser(response.data.user);
    localStorage.setItem("user", JSON.stringify(response.data.user));

    setLastLocation({
      lat: response.data.lat,
      lng: response.data.lng,
      recorded_at: response.data.recorded_at,
    });

    await fetchAssignedSignals();
    await fetchAlerts();

    return response.data;
  };

  const startPoliceDutyTrackingLoop = () => {
    if (policeDutyIntervalRef.current) {
      clearInterval(policeDutyIntervalRef.current);
    }

    policeDutyIntervalRef.current = setInterval(async () => {
      try {
        await sendPoliceDutyLocation();
      } catch (err) {
        if (err.response?.data?.detail) {
          setError(err.response.data.detail);
        } else {
          setError(err.message || "Failed to update police duty location.");
        }
      }
    }, 5000);
  };

  const goOnDuty = async () => {
    setMessage("");
    setError("");
    setDutyLoading(true);

    if (!officerName.trim()) {
      setError("Please enter current duty officer name.");
      setDutyLoading(false);
      return;
    }

    try {
      const position = await getLocationPosition();

      const payload = {
        officer_name: officerName.trim(),
        lat: position.coords.latitude.toFixed(7),
        lng: position.coords.longitude.toFixed(7),
      };

      const response = await api.post("/auth/police-duty/start/", payload);

      setUser(response.data.user);
      localStorage.setItem("user", JSON.stringify(response.data.user));

      setLastLocation({
        lat: payload.lat,
        lng: payload.lng,
        recorded_at: new Date().toISOString(),
      });

      if (response.data.assigned_signal) {
        setMessage(
          `On duty. Assigned nearest signal: ${response.data.assigned_signal.junction_name}`
        );
      } else {
        setMessage(
          response.data.message ||
            "Traffic police is now on duty. No active signal found nearby."
        );
      }

      await fetchAssignedSignals();
      await fetchAlerts();

      startPoliceDutyTrackingLoop();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError(err.message || "Failed to start police duty.");
      }
    } finally {
      setDutyLoading(false);
    }
  };

  const updateLocationNow = async () => {
    setMessage("");
    setError("");
    setDutyLoading(true);

    try {
      const response = await sendPoliceDutyLocation();

      if (response.assigned_signal) {
        setMessage(
          `Location updated. Assigned nearest signal: ${response.assigned_signal.junction_name}`
        );
      } else {
        setMessage(response.message || "Police location updated successfully.");
      }
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError(err.message || "Failed to update location.");
      }
    } finally {
      setDutyLoading(false);
    }
  };

  const goOffDuty = async () => {
    setMessage("");
    setError("");
    setDutyLoading(true);

    try {
      const response = await api.post("/auth/police-duty/stop/");

      if (policeDutyIntervalRef.current) {
        clearInterval(policeDutyIntervalRef.current);
        policeDutyIntervalRef.current = null;
      }

      setUser(response.data.user);
      localStorage.setItem("user", JSON.stringify(response.data.user));

      setMessage(
        response.data.message ||
          "Traffic police is now off duty. New alerts will not be generated."
      );

      await fetchAssignedSignals();
      await fetchAlerts();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to stop police duty.");
      }
    } finally {
      setDutyLoading(false);
    }
  };

  const pendingAlerts = alerts.filter(
    (alert) =>
      alert.alert_status === "pending" || alert.alert_status === "acknowledged"
  );

  if (loading) {
    return (
      <Layout>
        <div className="page">
          <h1>Police Dashboard</h1>
          <div className="table-card">
            <p>Loading police dashboard...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero police-dashboard-hero">
          <div>
            <h1>Police Dashboard</h1>
            <p>
              Welcome, <b>{user?.full_name || user?.employee_code || "User"}</b>
            </p>

            <div className="driver-dashboard-badges">
              <span className={isPoliceOnDuty ? "check-ok" : "check-bad"}>
                {isPoliceOnDuty ? "On Duty" : "Off Duty"}
              </span>

              <span className={assignedSignals.length > 0 ? "check-ok" : "check-bad"}>
                {assignedSignals.length > 0
                  ? "Signal Assigned"
                  : "No Signal Assigned"}
              </span>
            </div>
          </div>

          <div className="dashboard-hero-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={loadDashboard}
            >
              Refresh
            </button>

            <button
              type="button"
              className="live-btn"
              onClick={() => navigate("/map")}
            >
              Open Live Map
            </button>
          </div>
        </div>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="dashboard-grid advanced-dashboard-grid">
          <div className="dashboard-card on-duty-card">
            <h3>Duty Status</h3>
            <p>{isPoliceOnDuty ? "ON" : "OFF"}</p>
            <span>
              {isPoliceOnDuty
                ? "Alerts can be generated for your signal"
                : "Go On Duty to receive new alerts"}
            </span>
          </div>

          <div className="dashboard-card signal-card">
            <h3>Assigned Signals</h3>
            <p>{assignedSignals.length}</p>
            <span>Nearest signal is auto-assigned from police location</span>
          </div>

          <div className="dashboard-card alert-card">
            <h3>Active Alerts</h3>
            <p>{pendingAlerts.length}</p>
            <span>Pending or acknowledged alerts</span>
          </div>

          <div className="dashboard-card driver-card">
            <h3>Officer</h3>
            <p>{policeProfile?.police_duty_officer_name ? "Set" : "No"}</p>
            <span>Current shift duty officer name</span>
          </div>
        </div>

        <div className="dashboard-two-column">
          <div className="table-card">
            <h2>Duty Control</h2>

            {!isPoliceOnDuty && (
              <div className="profile-upload-form police-duty-form">
                <label>Current Duty Officer Name</label>
                <input
                  type="text"
                  value={officerName}
                  onChange={(e) => setOfficerName(e.target.value)}
                  placeholder="Enter officer name on this shift"
                  disabled={dutyLoading}
                />

                <small>
                  This officer name will be saved with your current duty shift and
                  attached to generated signal alerts.
                </small>
              </div>
            )}

            <div className="role-profile-grid">
              <div className="role-profile-item">
                <span>Status</span>
                <b className={isPoliceOnDuty ? "check-ok" : "check-bad"}>
                  {isPoliceOnDuty ? "On Duty" : "Off Duty"}
                </b>
              </div>

              <div className="role-profile-item">
                <span>Duty Officer</span>
                <b>{policeProfile?.police_duty_officer_name || officerName || "-"}</b>
              </div>

              <div className="role-profile-item">
                <span>Duty Started</span>
                <b>
                  {policeProfile?.police_duty_started_at
                    ? new Date(
                        policeProfile.police_duty_started_at
                      ).toLocaleString()
                    : "-"}
                </b>
              </div>

              <div className="role-profile-item">
                <span>Duty Stopped</span>
                <b>
                  {policeProfile?.police_duty_stopped_at
                    ? new Date(
                        policeProfile.police_duty_stopped_at
                      ).toLocaleString()
                    : "-"}
                </b>
              </div>

              <div className="role-profile-item">
                <span>Last Latitude</span>
                <b>{lastLocation?.lat || policeProfile?.police_duty_lat || "-"}</b>
              </div>

              <div className="role-profile-item">
                <span>Last Longitude</span>
                <b>{lastLocation?.lng || policeProfile?.police_duty_lng || "-"}</b>
              </div>

              <div className="role-profile-item">
                <span>Last Location Update</span>
                <b>
                  {lastLocation?.recorded_at || policeProfile?.police_last_location_at
                    ? new Date(
                        lastLocation?.recorded_at ||
                          policeProfile?.police_last_location_at
                      ).toLocaleString()
                    : "-"}
                </b>
              </div>
            </div>

            <div className="dashboard-action-row">
              {!isPoliceOnDuty ? (
                <button
                  type="button"
                  className="live-btn"
                  onClick={goOnDuty}
                  disabled={dutyLoading}
                >
                  {dutyLoading ? "Starting..." : "Go On Duty"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={updateLocationNow}
                    disabled={dutyLoading}
                  >
                    {dutyLoading ? "Updating..." : "Update Location Now"}
                  </button>

                  <button
                    type="button"
                    className="danger-btn"
                    onClick={goOffDuty}
                    disabled={dutyLoading}
                    style={{ marginLeft: "10px" }}
                  >
                    {dutyLoading ? "Stopping..." : "Go Off Duty"}
                  </button>
                </>
              )}
            </div>

            {isPoliceOnDuty && (
              <div className="duty-live-note">
                Your live location updates every 5 seconds while this dashboard is
                open. Nearest signal will be auto-assigned.
              </div>
            )}
          </div>

          <div className="table-card">
            <h2>Assigned Traffic Signal</h2>

            {assignedSignals.length === 0 ? (
              <div className="error-box">
                No traffic signal is currently assigned. Go on duty or update
                location to auto-assign the nearest signal.
              </div>
            ) : (
              <div className="role-profile-grid">
                {assignedSignals.map((signal) => (
                  <div className="role-profile-item" key={signal.id}>
                    <span>{signal.junction_name}</span>
                    <b>
                      {signal.road_label || "-"}
                      <br />
                      Lat: {signal.lat}
                      <br />
                      Lng: {signal.lng}
                    </b>
                  </div>
                ))}
              </div>
            )}

            <div className="dashboard-action-row">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => navigate("/map")}
              >
                View Signal on Map
              </button>
            </div>
          </div>
        </div>

        <div className="table-card">
          <div className="dashboard-table-header">
            <div>
              <h2>Recent Signal Alerts</h2>
              <p>Alerts are generated only when you are on duty.</p>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/alerts")}
            >
              Open Alerts Page
            </button>
          </div>

          <table>
            <thead>
              <tr>
                <th>Signal</th>
                <th>Ambulance</th>
                <th>Priority</th>
                <th>Status</th>
                <th>ETA</th>
                <th>Created</th>
              </tr>
            </thead>

            <tbody>
              {alerts.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-cell">
                    No alerts found.
                  </td>
                </tr>
              ) : (
                alerts.slice(0, 8).map((alert) => (
                  <tr key={alert.id}>
                    <td>{alert.signal_name || "-"}</td>
                    <td>{alert.ambulance_number || "-"}</td>
                    <td>
                      <span className={`status-badge ${alert.priority_level}`}>
                        {alert.priority_level}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${alert.alert_status}`}>
                        {alert.alert_status}
                      </span>
                    </td>
                    <td>
                      {alert.eta_seconds ? `${alert.eta_seconds} sec` : "-"}
                    </td>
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

export default PoliceDashboard;