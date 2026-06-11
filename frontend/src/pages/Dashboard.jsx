import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function Dashboard() {
  const navigate = useNavigate();

  const storedUser = JSON.parse(localStorage.getItem("user"));
  const role = storedUser?.is_superuser ? "admin" : storedUser?.role;

  const [user, setUser] = useState(storedUser);
  const [report, setReport] = useState(null);
  const [driverTrips, setDriverTrips] = useState([]);
  const [policeSignals, setPoliceSignals] = useState([]);
  const [policeAlerts, setPoliceAlerts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);

  const isAdminDashboard = role === "admin" || role === "dispatcher";
  const isDriverDashboard = role === "driver";
  const isHeadAmbulancesDashboard = role === "head_ambulances";
  const isHeadHospitalsDashboard = role === "head_hospitals";
  const isHeadPoliceDashboard = role === "head_police";

  const displayUserName = user?.full_name || user?.employee_code || "User";

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const value = (key) => {
    if (!report) return 0;
    return report[key] ?? 0;
  };

  const formatDateTime = (value) => {
    if (!value) return "-";
    try {
      return new Date(value).toLocaleString();
    } catch (err) {
      return value;
    }
  };

  const fetchCurrentUser = async () => {
    try {
      const response = await api.get("/auth/me/");
      setUser(response.data);
      localStorage.setItem("user", JSON.stringify(response.data));
      return response.data;
    } catch (err) {
      return storedUser;
    }
  };

  const fetchDashboardReport = async () => {
    try {
      const response = await api.get("/reports/dashboard/");
      setReport(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load dashboard data.");
      }
    }
  };

  const fetchDriverTrips = async () => {
    try {
      const response = await api.get("/trips/");
      setDriverTrips(normalizeList(response.data));
      return normalizeList(response.data);
    } catch (err) {
      setError("Failed to load driver trips.");
      return [];
    }
  };

  const fetchHeadPoliceData = async () => {
    try {
      const [signalsResponse, alertsResponse] = await Promise.allSettled([
        api.get("/signals/"),
        api.get("/alerts/"),
      ]);

      if (signalsResponse.status === "fulfilled") {
        setPoliceSignals(normalizeList(signalsResponse.value.data));
      }

      if (alertsResponse.status === "fulfilled") {
        setPoliceAlerts(normalizeList(alertsResponse.value.data));
      }
    } catch (err) {
      // Dashboard report will still load even if police dashboard extra APIs fail.
    }
  };

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    const freshUser = await fetchCurrentUser();

    if (
      isAdminDashboard ||
      isHeadAmbulancesDashboard ||
      isHeadHospitalsDashboard ||
      isHeadPoliceDashboard
    ) {
      await fetchDashboardReport();
    }

    if (isHeadPoliceDashboard) {
      await fetchHeadPoliceData();
    }

    if (isDriverDashboard) {
      await fetchDriverTrips();
    }

    setUser(freshUser);
    setLoading(false);
  };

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
          timeout: 15000,
          maximumAge: 0,
        }
      );
    });
  };

  const updateDriverLocation = async () => {
    setMessage("");
    setError("");

    if (!isOnDuty) {
      setError("You must be on duty before updating your location.");
      return;
    }

    setLocationLoading(true);

    try {
      const position = await getLocationPosition();

      const payload = {
        lat: position.coords.latitude.toFixed(7),
        lng: position.coords.longitude.toFixed(7),
      };

      const response = await api.post("/auth/driver-duty/location/", payload);
      const freshUser = await fetchCurrentUser();
      await fetchDriverTrips();

      setUser(freshUser);
      localStorage.setItem("user", JSON.stringify(freshUser));

      setMessage(
        `Location updated successfully. Lat: ${response.data.lat}, Lng: ${response.data.lng}`
      );
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError(err.message || "Failed to update location.");
      }
    } finally {
      setLocationLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const driverProfile = user?.driver_profile;
  const assignedAmbulance = user?.assigned_ambulance;

  const profilePictureUploaded = Boolean(user?.profile_picture_url);
  const aadhaarVerified = Boolean(driverProfile?.aadhaar_verified);
  const faceVideoApproved =
    driverProfile?.face_verification_status === "approved";
  const isOnDuty = Boolean(driverProfile?.is_on_duty);
  const driverFullyVerified = Boolean(driverProfile?.is_fully_verified_for_trips);

  const activeDriverTrips = driverTrips.filter(
    (trip) => !["closed", "cancelled", "arrived"].includes(trip.status)
  );

  const hasRunningDriverTrip = driverTrips.some((trip) =>
    ["created", "en_route_pickup", "en_route_hospital"].includes(trip.status)
  );

  const effectiveAmbulanceStatus = assignedAmbulance
    ? hasRunningDriverTrip
      ? "dispatched"
      : isOnDuty && assignedAmbulance.status === "offline"
      ? "available"
      : assignedAmbulance.status || "-"
    : "-";

  const recentDriverVerifications = report?.recent_driver_verifications || [];
  const onDutyDrivers = report?.on_duty_drivers || [];
  const activeTripList = report?.active_trip_list || [];

  const totalPoliceSignals =
    policeSignals.length > 0 ? policeSignals.length : value("total_signals");

  const activePoliceSignals =
    policeSignals.length > 0
      ? policeSignals.filter((signal) => signal.is_active).length
      : value("active_signals") || value("total_signals");

  const assignedPoliceSignals =
    policeSignals.length > 0
      ? policeSignals.filter((signal) => signal.police_user || signal.police_name)
          .length
      : value("assigned_signals");

  const pendingPoliceAlerts =
    policeAlerts.length > 0
      ? policeAlerts.filter((alert) =>
          ["pending", "active", "created"].includes(alert.status)
        ).length
      : value("pending_alerts");

  const clearedPoliceAlerts =
    policeAlerts.length > 0
      ? policeAlerts.filter((alert) =>
          ["cleared", "closed", "resolved"].includes(alert.status)
        ).length
      : value("cleared_alerts");

  const todayPoliceAlerts =
    policeAlerts.length > 0
      ? policeAlerts.filter((alert) => {
          const createdAt = alert.created_at || alert.timestamp;
          if (!createdAt) return false;
          return new Date(createdAt).toDateString() === new Date().toDateString();
        }).length
      : value("today_alerts");

  const recentPoliceAlerts = policeAlerts.slice(0, 8);

  if (loading) {
    return (
      <Layout>
        <div className="page">
          <h1>Dashboard</h1>
          <div className="table-card">
            <p>Loading dashboard...</p>
          </div>
        </div>
      </Layout>
    );
  }

  const ActiveTripsTable = () => (
    <div className="table-card">
      <h2>Active Emergency Trips</h2>

      {activeTripList.length === 0 ? (
        <p>No active trips right now.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Ambulance</th>
              <th>Hospital</th>
              <th>Severity</th>
              <th>Status</th>
              <th>ETA</th>
            </tr>
          </thead>

          <tbody>
            {activeTripList.map((trip) => (
              <tr key={trip.id}>
                <td>{trip.ambulance_number || "-"}</td>
                <td>{trip.hospital_name || "-"}</td>
                <td>
                  <span className={`status-badge ${trip.severity}`}>
                    {trip.severity || "-"}
                  </span>
                </td>
                <td>
                  <span className={`status-badge ${trip.status}`}>
                    {trip.status?.replaceAll("_", " ") || "-"}
                  </span>
                </td>
                <td>
                  {trip.estimated_arrival_minutes
                    ? `${trip.estimated_arrival_minutes} min`
                    : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <Layout>
      <div className="page">
        {error && <div className="error-box">{error}</div>}
        {message && <div className="success-box">{message}</div>}

        {isDriverDashboard && (
          <>
            <div className="dashboard-hero driver-dashboard-hero">
              <div>
                <h1>Driver Dashboard</h1>
                <p>
                  Welcome, <b>{displayUserName}</b>
                </p>

                <div className="driver-dashboard-badges">
                  <span className={isOnDuty ? "check-ok" : "check-bad"}>
                    {isOnDuty ? "On Duty" : "Off Duty"}
                  </span>

                  <span className={driverFullyVerified ? "check-ok" : "check-bad"}>
                    {driverFullyVerified
                      ? "Trip Verified"
                      : "Verification Pending"}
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
                  onClick={updateDriverLocation}
                  disabled={!isOnDuty || locationLoading}
                >
                  {locationLoading ? "Updating..." : "Update Location"}
                </button>

                <button
                  type="button"
                  className="live-btn"
                  onClick={() => navigate("/my-profile")}
                >
                  My Profile
                </button>
              </div>
            </div>

            <div className="dashboard-section-title">
              <h2>Driver Readiness</h2>
              <p>Your verification, duty status, and trip eligibility.</p>
            </div>

            <div className="dashboard-grid advanced-dashboard-grid">
              <div className="dashboard-card on-duty-card">
                <h3>Duty Status</h3>
                <p>{isOnDuty ? "ON" : "OFF"}</p>
                <span>
                  {isOnDuty
                    ? "You are available for emergency trips"
                    : "Go On Duty from My Profile"}
                </span>
              </div>

              <div className="dashboard-card verified-card">
                <h3>Profile Picture</h3>
                <p>{profilePictureUploaded ? "Done" : "No"}</p>
                <span>One-time profile image upload</span>
              </div>

              <div className="dashboard-card pending-card">
                <h3>Aadhaar Verification</h3>
                <p>{aadhaarVerified ? "Done" : "No"}</p>
                <span>Name verification status</span>
              </div>

              <div className="dashboard-card driver-card">
                <h3>Face Video Approval</h3>
                <p>{faceVideoApproved ? "Yes" : "No"}</p>
                <span>Approved by admin</span>
              </div>

              <div className="dashboard-card ambulance-card">
                <h3>Active Trips</h3>
                <p>{activeDriverTrips.length}</p>
                <span>Your running emergency trips</span>
              </div>

              <div className="dashboard-card hospital-card">
                <h3>Total My Trips</h3>
                <p>{driverTrips.length}</p>
                <span>Your trip history</span>
              </div>
            </div>

            <div className="dashboard-two-column">
              <div className="table-card">
                <h2>Assigned Ambulance</h2>

                {assignedAmbulance ? (
                  <div className="role-profile-grid">
                    <div className="role-profile-item">
                      <span>Vehicle Number</span>
                      <b>{assignedAmbulance.vehicle_number || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Type</span>
                      <b>{assignedAmbulance.ambulance_type || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Status</span>
                      <b>
                        <span className={`status-badge ${effectiveAmbulanceStatus}`}>
                          {effectiveAmbulanceStatus}
                        </span>
                      </b>
                    </div>

                    <div className="role-profile-item">
                      <span>Device ID</span>
                      <b>{assignedAmbulance.device_id || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Current Latitude</span>
                      <b>{assignedAmbulance.current_lat || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Current Longitude</span>
                      <b>{assignedAmbulance.current_lng || "-"}</b>
                    </div>
                  </div>
                ) : (
                  <p>No ambulance assigned to you.</p>
                )}
              </div>

              <div className="table-card">
                <h2>Tracking Status</h2>

                <div className="role-profile-grid">
                  <div className="role-profile-item">
                    <span>Duty</span>
                    <b className={isOnDuty ? "check-ok" : "check-bad"}>
                      {isOnDuty ? "On Duty" : "Off Duty"}
                    </b>
                  </div>

                  <div className="role-profile-item">
                    <span>Duty Started</span>
                    <b>{formatDateTime(driverProfile?.duty_started_at)}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Duty Stopped</span>
                    <b>{formatDateTime(driverProfile?.duty_stopped_at)}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Last Location Update</span>
                    <b>{formatDateTime(driverProfile?.last_duty_location_at)}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Last Latitude</span>
                    <b>{driverProfile?.last_duty_lat || "-"}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Last Longitude</span>
                    <b>{driverProfile?.last_duty_lng || "-"}</b>
                  </div>
                </div>
              </div>
            </div>

            <div className="table-card">
              <div className="dashboard-table-header">
                <div>
                  <h2>My Emergency Trips</h2>
                  <p>Your recent and active trip details.</p>
                </div>

                <button
                  type="button"
                  className="live-btn"
                  onClick={() => navigate("/trips")}
                >
                  Create New Trip
                </button>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Ambulance</th>
                    <th>Hospital</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>ETA</th>
                    <th>Pickup</th>
                    <th>Route Map</th>
                  </tr>
                </thead>

                <tbody>
                  {driverTrips.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="empty-cell">
                        No trips found.
                      </td>
                    </tr>
                  ) : (
                    driverTrips.map((trip) => (
                      <tr key={trip.id}>
                        <td>{trip.ambulance_number || "-"}</td>
                        <td>{trip.hospital_name || "-"}</td>
                        <td>
                          <span className={`status-badge ${trip.severity}`}>
                            {trip.severity || "-"}
                          </span>
                        </td>
                        <td>
                          <span className={`status-badge ${trip.status}`}>
                            {trip.status?.replaceAll("_", " ") || "-"}
                          </span>
                        </td>
                        <td>
                          {trip.estimated_arrival_minutes
                            ? `${trip.estimated_arrival_minutes} min`
                            : "-"}
                        </td>
                        <td>{trip.pickup_address || "-"}</td>
                        <td>
                          <button
                            className="edit-btn"
                            onClick={() => navigate(`/trips/${trip.id}/route-map`)}
                          >
                            View Route
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {isHeadAmbulancesDashboard && (
          <>
            <div className="dashboard-hero">
              <div>
                <h1>Head of Ambulances Dashboard</h1>
                <p>
                  Welcome, <b>{displayUserName}</b>
                </p>
                <span className="status-badge active">Head of Ambulances</span>
              </div>

              <button className="secondary-btn" onClick={loadDashboard}>
                Refresh Dashboard
              </button>
            </div>

            <div className="dashboard-section-title">
              <h2>Ambulance Department Overview</h2>
              <p>
                Monitor ambulance vehicles, drivers, duty status, emergency
                trips, and driver verifications.
              </p>
            </div>

            <div className="dashboard-grid advanced-dashboard-grid">
              <div className="dashboard-card ambulance-card">
                <h3>Total Ambulances</h3>
                <p>{value("total_ambulances")}</p>
                <span>Registered ambulance vehicles</span>
              </div>
              <div className="dashboard-card available-card">
                <h3>Available Ambulances</h3>
                <p>{value("available_ambulances")}</p>
                <span>Ready for dispatch</span>
              </div>
              <div className="dashboard-card driver-card">
                <h3>Total Drivers</h3>
                <p>{value("total_drivers")}</p>
                <span>Registered ambulance drivers</span>
              </div>
              <div className="dashboard-card on-duty-card">
                <h3>On-Duty Drivers</h3>
                <p>{value("on_duty_drivers_count")}</p>
                <span>Currently active drivers</span>
              </div>
              <div className="dashboard-card pending-card">
                <h3>Pending Verifications</h3>
                <p>{value("pending_video_approvals")}</p>
                <span>Driver videos waiting for approval</span>
              </div>
              <div className="dashboard-card trip-card">
                <h3>Active Trips</h3>
                <p>{value("active_trips")}</p>
                <span>Currently running emergency trips</span>
              </div>
            </div>

            <div className="dashboard-two-column">
              <div className="table-card">
                <h2>On-Duty Drivers</h2>
                {onDutyDrivers.length === 0 ? (
                  <p>No drivers are currently on duty.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Driver</th>
                        <th>Phone</th>
                        <th>Latitude</th>
                        <th>Longitude</th>
                        <th>Last Update</th>
                      </tr>
                    </thead>
                    <tbody>
                      {onDutyDrivers.map((driver) => (
                        <tr key={driver.id}>
                          <td>{driver.full_name || driver.employee_code || "-"}</td>
                          <td>{driver.phone || "-"}</td>
                          <td>{driver.last_duty_lat || "-"}</td>
                          <td>{driver.last_duty_lng || "-"}</td>
                          <td>{formatDateTime(driver.last_duty_location_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="table-card">
                <h2>Recent Driver Verifications</h2>
                {recentDriverVerifications.length === 0 ? (
                  <p>No recent driver verification records.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Driver</th>
                        <th>Phone</th>
                        <th>Video Status</th>
                        <th>Aadhaar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentDriverVerifications.map((driver) => (
                        <tr key={driver.id}>
                          <td>{driver.full_name || driver.employee_code || "-"}</td>
                          <td>{driver.phone || "-"}</td>
                          <td>
                            <span
                              className={`status-badge ${driver.face_verification_status}`}
                            >
                              {driver.face_verification_status || "-"}
                            </span>
                          </td>
                          <td>{driver.aadhaar_verified ? "Verified" : "Pending"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <ActiveTripsTable />
          </>
        )}

        {isHeadPoliceDashboard && (
          <>
            <div className="dashboard-hero">
              <div>
                <h1>Head Police Dashboard</h1>
                <p>
                  Welcome, <b>{displayUserName}</b>
                </p>
                <span className="status-badge active">Head of Police</span>
              </div>

              <button className="secondary-btn" onClick={loadDashboard}>
                Refresh Dashboard
              </button>
            </div>

            <div className="dashboard-section-title">
              <h2>Traffic Police Department Overview</h2>
              <p>
                Monitor traffic signals, assigned police officers, active signal
                alerts, and emergency trip movement through junctions.
              </p>
            </div>

            <div className="dashboard-grid advanced-dashboard-grid">
              <div className="dashboard-card signal-card">
                <h3>Total Signals</h3>
                <p>{totalPoliceSignals}</p>
                <span>Registered traffic junctions</span>
              </div>
              <div className="dashboard-card available-card">
                <h3>Active Signals</h3>
                <p>{activePoliceSignals}</p>
                <span>Signals currently active</span>
              </div>
              <div className="dashboard-card police-card">
                <h3>Assigned Signals</h3>
                <p>{assignedPoliceSignals}</p>
                <span>Signals linked with police officers</span>
              </div>
              <div className="dashboard-card alert-card">
                <h3>Pending Alerts</h3>
                <p>{pendingPoliceAlerts}</p>
                <span>Alerts waiting for police action</span>
              </div>
              <div className="dashboard-card cleared-card">
                <h3>Cleared Alerts</h3>
                <p>{clearedPoliceAlerts}</p>
                <span>Signals cleared successfully</span>
              </div>
              <div className="dashboard-card trip-card">
                <h3>Active Trips</h3>
                <p>{value("active_trips")}</p>
                <span>Emergency trips currently running</span>
              </div>
              <div className="dashboard-card completed-card">
                <h3>Today Alerts</h3>
                <p>{todayPoliceAlerts}</p>
                <span>Signal alerts generated today</span>
              </div>
              <div className="dashboard-card ambulance-card">
                <h3>Completed Trips</h3>
                <p>{value("completed_trips")}</p>
                <span>Closed emergency trips</span>
              </div>
            </div>

            <div className="dashboard-two-column">
              <div className="table-card">
                <h2>Traffic Signal Summary</h2>
                {policeSignals.length === 0 ? (
                  <p>No traffic signals found.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Junction</th>
                        <th>Road</th>
                        <th>Police</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {policeSignals.slice(0, 8).map((signal) => (
                        <tr key={signal.id}>
                          <td>{signal.junction_name || "-"}</td>
                          <td>{signal.road_label || "-"}</td>
                          <td>
                            {signal.police_name ||
                              signal.police_employee_code ||
                              signal.assigned_police_employee_code ||
                              "-"}
                          </td>
                          <td>
                            <span
                              className={`status-badge ${
                                signal.is_active ? "active" : "inactive"
                              }`}
                            >
                              {signal.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="table-card">
                <h2>Recent Signal Alerts</h2>
                {recentPoliceAlerts.length === 0 ? (
                  <p>No recent signal alerts found.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Signal</th>
                        <th>Status</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentPoliceAlerts.map((alert) => (
                        <tr key={alert.id}>
                          <td>
                            {alert.signal_name ||
                              alert.traffic_signal_name ||
                              alert.junction_name ||
                              "-"}
                          </td>
                          <td>
                            <span className={`status-badge ${alert.status}`}>
                              {alert.status || "-"}
                            </span>
                          </td>
                          <td>{formatDateTime(alert.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <ActiveTripsTable />
          </>
        )}

        {isHeadHospitalsDashboard && (
          <>
            <div className="dashboard-hero">
              <div>
                <h1>Head of Hospitals Dashboard</h1>
                <p>
                  Welcome, <b>{displayUserName}</b>
                </p>
                <span className="status-badge active">Head of Hospitals</span>
              </div>

              <button className="secondary-btn" onClick={loadDashboard}>
                Refresh Dashboard
              </button>
            </div>

            <div className="dashboard-section-title">
              <h2>Hospital Department Overview</h2>
              <p>
                Monitor hospitals, hospital staff, emergency beds, hospital
                cases, patients, and ambulance trips linked with hospitals.
              </p>
            </div>

            <div className="dashboard-grid advanced-dashboard-grid">
              <div className="dashboard-card hospital-card">
                <h3>Total Hospitals</h3>
                <p>{value("total_hospitals")}</p>
                <span>Registered emergency hospitals</span>
              </div>
              <div className="dashboard-card available-card">
                <h3>Active Hospitals</h3>
                <p>{value("active_hospitals")}</p>
                <span>Hospitals currently active</span>
              </div>
              <div className="dashboard-card completed-card">
                <h3>Emergency Beds</h3>
                <p>{value("emergency_beds_available")}</p>
                <span>Total emergency beds available</span>
              </div>
              <div className="dashboard-card trip-card">
                <h3>Active Trips</h3>
                <p>{value("active_trips")}</p>
                <span>Running emergency ambulance trips</span>
              </div>
              <div className="dashboard-card ambulance-card">
                <h3>Total Ambulances</h3>
                <p>{value("total_ambulances")}</p>
                <span>Ambulances connected in system</span>
              </div>
              <div className="dashboard-card alert-card">
                <h3>Completed Trips</h3>
                <p>{value("completed_trips")}</p>
                <span>Completed hospital destination trips</span>
              </div>
            </div>

            <ActiveTripsTable />
          </>
        )}

        {isAdminDashboard && (
          <>
            <div className="dashboard-hero">
              <div>
                <h1>Admin Dashboard</h1>
                <p>
                  Welcome, <b>{displayUserName}</b>
                </p>
                <span className={`status-badge ${role}`}>{role}</span>
              </div>

              <button className="secondary-btn" onClick={loadDashboard}>
                Refresh Dashboard
              </button>
            </div>

            <div className="dashboard-section-title">
              <h2>Driver Operations</h2>
              <p>Driver duty, verification, and readiness overview.</p>
            </div>

            <div className="dashboard-grid advanced-dashboard-grid">
              <div className="dashboard-card driver-card">
                <h3>Total Drivers</h3>
                <p>{value("total_drivers")}</p>
                <span>Registered ambulance drivers</span>
              </div>
              <div className="dashboard-card on-duty-card">
                <h3>On-Duty Drivers</h3>
                <p>{value("on_duty_drivers_count")}</p>
                <span>Currently sharing live location</span>
              </div>
              <div className="dashboard-card off-duty-card">
                <h3>Off-Duty Drivers</h3>
                <p>{value("off_duty_drivers_count")}</p>
                <span>Drivers not available now</span>
              </div>
              <div className="dashboard-card pending-card">
                <h3>Pending Video Approvals</h3>
                <p>{value("pending_video_approvals")}</p>
                <span>Waiting for admin review</span>
              </div>
              <div className="dashboard-card verified-card">
                <h3>Approved Drivers</h3>
                <p>{value("approved_driver_videos")}</p>
                <span>Face verification approved</span>
              </div>
              <div className="dashboard-card rejected-card">
                <h3>Rejected Videos</h3>
                <p>{value("rejected_driver_videos")}</p>
                <span>Drivers need to re-upload</span>
              </div>
            </div>

            <div className="dashboard-section-title">
              <h2>System Overview</h2>
              <p>Ambulances, hospitals, trips, signals, and alerts.</p>
            </div>

            <div className="dashboard-grid advanced-dashboard-grid">
              <div className="dashboard-card ambulance-card">
                <h3>Total Ambulances</h3>
                <p>{value("total_ambulances")}</p>
                <span>Registered ambulance vehicles</span>
              </div>
              <div className="dashboard-card available-card">
                <h3>Available Ambulances</h3>
                <p>{value("available_ambulances")}</p>
                <span>Ready for dispatch</span>
              </div>
              <div className="dashboard-card hospital-card">
                <h3>Total Hospitals</h3>
                <p>{value("total_hospitals")}</p>
                <span>Connected emergency hospitals</span>
              </div>
              <div className="dashboard-card signal-card">
                <h3>Traffic Signals</h3>
                <p>{value("total_signals")}</p>
                <span>Registered junction points</span>
              </div>
              <div className="dashboard-card trip-card">
                <h3>Active Trips</h3>
                <p>{value("active_trips")}</p>
                <span>Currently active emergency trips</span>
              </div>
              <div className="dashboard-card completed-card">
                <h3>Completed Trips</h3>
                <p>{value("completed_trips")}</p>
                <span>Closed ambulance journeys</span>
              </div>
              <div className="dashboard-card alert-card">
                <h3>Pending Alerts</h3>
                <p>{value("pending_alerts")}</p>
                <span>Signals waiting for police action</span>
              </div>
              <div className="dashboard-card cleared-card">
                <h3>Cleared Alerts</h3>
                <p>{value("cleared_alerts")}</p>
                <span>Successfully cleared junctions</span>
              </div>
            </div>

            <div className="dashboard-two-column">
              <div className="table-card">
                <h2>On-Duty Drivers</h2>
                {onDutyDrivers.length === 0 ? (
                  <p>No drivers are currently on duty.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Driver</th>
                        <th>Phone</th>
                        <th>Latitude</th>
                        <th>Longitude</th>
                        <th>Last Update</th>
                      </tr>
                    </thead>
                    <tbody>
                      {onDutyDrivers.map((driver) => (
                        <tr key={driver.id}>
                          <td>{driver.full_name || driver.employee_code || "-"}</td>
                          <td>{driver.phone || "-"}</td>
                          <td>{driver.last_duty_lat || "-"}</td>
                          <td>{driver.last_duty_lng || "-"}</td>
                          <td>{formatDateTime(driver.last_duty_location_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="table-card">
                <h2>Recent Driver Verifications</h2>
                {recentDriverVerifications.length === 0 ? (
                  <p>No recent driver verification records.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Driver</th>
                        <th>Phone</th>
                        <th>Video Status</th>
                        <th>Aadhaar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentDriverVerifications.map((driver) => (
                        <tr key={driver.id}>
                          <td>{driver.full_name || driver.employee_code || "-"}</td>
                          <td>{driver.phone || "-"}</td>
                          <td>
                            <span
                              className={`status-badge ${driver.face_verification_status}`}
                            >
                              {driver.face_verification_status || "-"}
                            </span>
                          </td>
                          <td>{driver.aadhaar_verified ? "Verified" : "Pending"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <ActiveTripsTable />
          </>
        )}
      </div>
    </Layout>
  );
}

export default Dashboard;