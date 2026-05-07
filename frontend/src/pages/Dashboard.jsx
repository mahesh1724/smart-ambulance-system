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

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isAdminDashboard = role === "admin" || role === "dispatcher";
  const isDriverDashboard = role === "driver";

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

  const fetchAdminDashboardReport = async () => {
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
      setDriverTrips(response.data);
    } catch (err) {
      setError("Failed to load driver trips.");
    }
  };

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    await fetchCurrentUser();

    if (isAdminDashboard) {
      await fetchAdminDashboardReport();
    }

    if (isDriverDashboard) {
      await fetchDriverTrips();
    }

    setLoading(false);
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const value = (key) => {
    if (!report) return 0;
    return report[key] ?? 0;
  };

  const driverProfile = user?.driver_profile;
  const assignedAmbulance = user?.assigned_ambulance;

  const profilePictureUploaded = Boolean(user?.profile_picture_url);
  const aadhaarVerified = Boolean(driverProfile?.aadhaar_verified);
  const faceVideoApproved =
    driverProfile?.face_verification_status === "approved";
  const isOnDuty = Boolean(driverProfile?.is_on_duty);
  const driverFullyVerified = Boolean(
    driverProfile?.is_fully_verified_for_trips
  );

  const activeDriverTrips = driverTrips.filter(
    (trip) => !["closed", "cancelled"].includes(trip.status)
  );

  const recentDriverVerifications = report?.recent_driver_verifications || [];
  const onDutyDrivers = report?.on_duty_drivers || [];
  const activeTripList = report?.active_trip_list || [];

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

  return (
    <Layout>
      <div className="page">
        {error && <div className="error-box">{error}</div>}

        {isDriverDashboard && (
          <>
            <div className="dashboard-hero driver-dashboard-hero">
              <div>
                <h1>Driver Dashboard</h1>
                <p>
                  Welcome, <b>{user?.full_name || user?.username}</b>
                </p>

                <div className="driver-dashboard-badges">
                  <span className={isOnDuty ? "check-ok" : "check-bad"}>
                    {isOnDuty ? "On Duty" : "Off Duty"}
                  </span>

                  <span
                    className={driverFullyVerified ? "check-ok" : "check-bad"}
                  >
                    {driverFullyVerified ? "Trip Verified" : "Verification Pending"}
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
                        <span className={`status-badge ${assignedAmbulance.status}`}>
                          {assignedAmbulance.status || "-"}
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
                    <b>
                      {driverProfile?.duty_started_at
                        ? new Date(driverProfile.duty_started_at).toLocaleString()
                        : "-"}
                    </b>
                  </div>

                  <div className="role-profile-item">
                    <span>Duty Stopped</span>
                    <b>
                      {driverProfile?.duty_stopped_at
                        ? new Date(driverProfile.duty_stopped_at).toLocaleString()
                        : "-"}
                    </b>
                  </div>

                  <div className="role-profile-item">
                    <span>Last Location Update</span>
                    <b>
                      {driverProfile?.last_duty_location_at
                        ? new Date(
                            driverProfile.last_duty_location_at
                          ).toLocaleString()
                        : "-"}
                    </b>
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

                <div className="dashboard-action-row">
                  <button
                    type="button"
                    className="live-btn"
                    onClick={() => navigate("/my-profile")}
                  >
                    Go On / Off Duty
                  </button>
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

        {isAdminDashboard && (
          <>
            <div className="dashboard-hero">
              <div>
                <h1>Admin Dashboard</h1>
                <p>
                  Welcome, <b>{user?.full_name || user?.username}</b>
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
                          <td>{driver.full_name}</td>
                          <td>{driver.phone || "-"}</td>
                          <td>{driver.last_duty_lat || "-"}</td>
                          <td>{driver.last_duty_lng || "-"}</td>
                          <td>
                            {driver.last_duty_location_at
                              ? new Date(
                                  driver.last_duty_location_at
                                ).toLocaleString()
                              : "-"}
                          </td>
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
                          <td>{driver.full_name}</td>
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
          </>
        )}
      </div>
    </Layout>
  );
}

export default Dashboard;