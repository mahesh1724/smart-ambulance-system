import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function HospitalDetails() {
  const [hospitals, setHospitals] = useState([]);
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [trips, setTrips] = useState([]);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [holdLoading, setHoldLoading] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [searchText, setSearchText] = useState("");
  const [holdReason, setHoldReason] = useState("");

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const formatDateTime = (value) => {
    if (!value) return "-";

    try {
      return new Date(value).toLocaleString();
    } catch (err) {
      return value;
    }
  };

  const getPersonName = (name, employeeCode) => {
    if (name) return name;
    if (employeeCode) return employeeCode;
    return "-";
  };

  const getHoldHistory = () => {
    if (!selectedHospital?.hold_history) return [];

    return Array.isArray(selectedHospital.hold_history)
      ? selectedHospital.hold_history
      : [];
  };

  const isHospitalOnHold = (hospital) => {
    return Boolean(hospital?.is_on_hold) || hospital?.status === "on_hold";
  };

  const fetchHospitals = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/hospitals/");
      setHospitals(normalizeList(response.data));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to load hospitals."
      );
    } finally {
      setLoading(false);
    }
  };

  const refreshSelectedHospital = async (hospitalId) => {
    if (!hospitalId) return null;

    try {
      const response = await api.get(`/hospitals/${hospitalId}/`);
      const updatedHospital = response.data;

      setSelectedHospital(updatedHospital);

      setHospitals((previousHospitals) =>
        previousHospitals.map((hospital) =>
          String(hospital.id) === String(updatedHospital.id)
            ? updatedHospital
            : hospital
        )
      );

      return updatedHospital;
    } catch (err) {
      return null;
    }
  };

  const openHospitalPopup = async (hospital) => {
    setSelectedHospital(hospital);
    setHoldReason(hospital.hold_reason || "");
    setTrips([]);
    setDetailsLoading(true);
    setError("");
    setMessage("");

    try {
      const [freshHospitalResponse, tripsResponse] = await Promise.allSettled([
        api.get(`/hospitals/${hospital.id}/`),
        api.get("/trips/"),
      ]);

      let latestHospital = hospital;

      if (freshHospitalResponse.status === "fulfilled") {
        latestHospital = freshHospitalResponse.value.data;

        setSelectedHospital(latestHospital);
        setHoldReason(latestHospital.hold_reason || "");

        setHospitals((previousHospitals) =>
          previousHospitals.map((item) =>
            String(item.id) === String(latestHospital.id)
              ? latestHospital
              : item
          )
        );
      }

      if (tripsResponse.status === "fulfilled") {
        const allTrips = normalizeList(tripsResponse.value.data);

        const filteredTrips = allTrips.filter((trip) => {
          const hospitalId =
            trip.hospital ||
            trip.hospital_id ||
            trip.destination_hospital ||
            trip.destination_hospital_id;

          const hospitalName =
            trip.hospital_name ||
            trip.destination_hospital_name ||
            trip.hospital_details?.name;

          return (
            String(hospitalId) === String(latestHospital.id) ||
            hospitalName === latestHospital.name
          );
        });

        setTrips(filteredTrips);
      }
    } catch (err) {
      setTrips([]);
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeHospitalPopup = () => {
    setSelectedHospital(null);
    setTrips([]);
    setHoldReason("");
    setMessage("");
    setError("");
  };

  useEffect(() => {
    fetchHospitals();
  }, []);

  const filteredHospitals = hospitals.filter((hospital) => {
    const text = `
      ${hospital.hospital_code || ""}
      ${hospital.name || ""}
      ${hospital.address || ""}
      ${hospital.contact_phone || ""}
      ${hospital.status || ""}
      ${hospital.hold_reason || ""}
    `.toLowerCase();

    return text.includes(searchText.toLowerCase());
  });

  const openGoogleMaps = (hospital) => {
    if (!hospital.lat || !hospital.lng) {
      alert("Location not available for this hospital.");
      return;
    }

    window.open(
      `https://www.google.com/maps?q=${hospital.lat},${hospital.lng}`,
      "_blank"
    );
  };

  const putHospitalOnHold = async () => {
    if (!selectedHospital) return;

    const reason = holdReason.trim();

    if (!reason) {
      setError("Please enter a reason before putting this hospital on hold.");
      return;
    }

    const confirmHold = window.confirm(
      "Are you sure you want to put this hospital on hold? No new patients/trips can be sent to this hospital."
    );

    if (!confirmHold) return;

    setHoldLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.patch(
        `/hospitals/${selectedHospital.id}/put-on-hold/`,
        {
          reason,
        }
      );

      const updatedHospital = response.data?.hospital;

      if (updatedHospital) {
        setSelectedHospital(updatedHospital);
        setHoldReason(updatedHospital.hold_reason || "");

        setHospitals((previousHospitals) =>
          previousHospitals.map((hospital) =>
            String(hospital.id) === String(updatedHospital.id)
              ? updatedHospital
              : hospital
          )
        );
      } else {
        await refreshSelectedHospital(selectedHospital.id);
      }

      setMessage(
        response.data?.message ||
          "Hospital has been put on hold. No new patients can be sent to this hospital."
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to put hospital on hold."
      );
    } finally {
      setHoldLoading(false);
    }
  };

  const removeHospitalHold = async () => {
    if (!selectedHospital) return;

    const confirmRemove = window.confirm(
      "Are you sure you want to remove hold from this hospital?"
    );

    if (!confirmRemove) return;

    setHoldLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.patch(
        `/hospitals/${selectedHospital.id}/remove-hold/`
      );

      const updatedHospital = response.data?.hospital;

      if (updatedHospital) {
        setSelectedHospital(updatedHospital);
        setHoldReason("");

        setHospitals((previousHospitals) =>
          previousHospitals.map((hospital) =>
            String(hospital.id) === String(updatedHospital.id)
              ? updatedHospital
              : hospital
          )
        );
      } else {
        await refreshSelectedHospital(selectedHospital.id);
      }

      setMessage(
        response.data?.message ||
          "Hospital hold has been removed. This hospital can receive patients again."
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to remove hospital hold."
      );
    } finally {
      setHoldLoading(false);
    }
  };

  const activeTrips = trips.filter((trip) =>
    ["created", "en_route_pickup", "en_route_hospital"].includes(trip.status)
  );

  const endedTrips = trips.filter((trip) =>
    ["arrived", "closed", "cancelled"].includes(trip.status)
  );

  const holdHistory = getHoldHistory();

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>Hospitals</h1>
            <p>
              View hospital details, staff information, beds, linked trips, and
              put hospitals on hold when complaints are raised.
            </p>
          </div>

          <button className="secondary-btn" onClick={fetchHospitals}>
            Refresh
          </button>
        </div>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="table-card">
          <div className="dashboard-table-header">
            <div>
              <h2>Hospital List</h2>
              <p>Click a hospital card to view full details.</p>
            </div>

            <input
              type="text"
              placeholder="Search hospital..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              className="search-input"
            />
          </div>

          {loading ? (
            <p>Loading hospitals...</p>
          ) : filteredHospitals.length === 0 ? (
            <p>No hospitals found.</p>
          ) : (
            <div className="hospital-details-grid">
              {filteredHospitals.map((hospital) => {
                const onHold = isHospitalOnHold(hospital);

                return (
                  <button
                    type="button"
                    key={hospital.id}
                    className={`hospital-detail-card ${
                      onHold ? "hospital-on-hold-card" : ""
                    }`}
                    onClick={() => openHospitalPopup(hospital)}
                  >
                    <div>
                      <h3>
                        {hospital.hospital_code
                          ? `${hospital.hospital_code} - ${hospital.name}`
                          : hospital.name}
                      </h3>
                      <p>{hospital.address || "No address"}</p>
                    </div>

                    <span
                      className={`status-badge ${
                        onHold ? "on_hold" : hospital.status
                      }`}
                    >
                      {onHold ? "ON HOLD" : hospital.status || "unknown"}
                    </span>

                    {onHold && (
                      <div className="error-box hospital-hold-mini-alert">
                        {hospital.hold_reason || "Complaint/hold active."}
                      </div>
                    )}

                    <div className="hospital-card-mini-grid">
                      <span>
                        <b>Phone:</b> {hospital.contact_phone || "-"}
                      </span>

                      <span>
                        <b>Beds:</b>{" "}
                        {hospital.emergency_beds_available ?? "-"}
                      </span>

                      <span>
                        <b>Trauma:</b>{" "}
                        {hospital.trauma_ready ? "Ready" : "No"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {selectedHospital && (
          <div className="hospital-popup-overlay" onClick={closeHospitalPopup}>
            <div
              className="hospital-popup"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="hospital-popup-header">
                <div>
                  <h2>
                    {selectedHospital.hospital_code
                      ? `${selectedHospital.hospital_code} - ${selectedHospital.name}`
                      : selectedHospital.name}
                  </h2>
                  <p>{selectedHospital.address || "No address available"}</p>
                </div>

                <button
                  type="button"
                  className="hospital-popup-close"
                  onClick={closeHospitalPopup}
                >
                  ×
                </button>
              </div>

              {message && <div className="success-box">{message}</div>}
              {error && <div className="error-box">{error}</div>}

              {detailsLoading && (
                <div className="success-box">Loading linked details...</div>
              )}

              {isHospitalOnHold(selectedHospital) && (
                <div className="error-box hospital-hold-alert">
                  <b>This hospital is currently ON HOLD.</b>
                  <br />
                  No new patients or emergency trips can be sent to this
                  hospital until the hold is removed.
                  <br />
                  <br />
                  <b>Reason:</b>{" "}
                  {selectedHospital.hold_reason || "Complaint/hold active."}
                  <br />
                  <b>Put on hold by:</b>{" "}
                  {getPersonName(
                    selectedHospital.hold_by_name,
                    selectedHospital.hold_by_employee_code
                  )}
                  <br />
                  <b>Hold started:</b>{" "}
                  {formatDateTime(selectedHospital.hold_started_at)}
                </div>
              )}

              <div className="dashboard-grid advanced-dashboard-grid">
                <div className="dashboard-card hospital-card">
                  <h3>Status</h3>
                  <p>
                    {isHospitalOnHold(selectedHospital)
                      ? "ON HOLD"
                      : selectedHospital.status || "-"}
                  </p>
                  <span>Current hospital status</span>
                </div>

                <div className="dashboard-card available-card">
                  <h3>Emergency Beds</h3>
                  <p>{selectedHospital.emergency_beds_available ?? "-"}</p>
                  <span>Available emergency beds</span>
                </div>

                <div className="dashboard-card completed-card">
                  <h3>Trauma Ready</h3>
                  <p>{selectedHospital.trauma_ready ? "Yes" : "No"}</p>
                  <span>Trauma support availability</span>
                </div>

                <div className="dashboard-card trip-card">
                  <h3>Active Trips</h3>
                  <p>{activeTrips.length}</p>
                  <span>Trips currently going to this hospital</span>
                </div>

                <div className="dashboard-card ambulance-card">
                  <h3>Ended Trips</h3>
                  <p>{endedTrips.length}</p>
                  <span>Completed or closed trips</span>
                </div>
              </div>

              <div className="table-card hospital-hold-control-card">
                <h2>Complaint / Hold Control</h2>
                <p>
                  If complaints are raised on this hospital, put it on hold to
                  stop new patients and emergency trips from being sent here.
                </p>

                <label>Hold Reason / Complaint Details</label>
                <textarea
                  value={holdReason}
                  onChange={(event) => setHoldReason(event.target.value)}
                  placeholder="Example: Complaint raised about emergency response delay / unavailable service / wrong bed availability..."
                  rows="4"
                />

                <div className="role-profile-grid">
                  <div className="role-profile-item">
                    <span>Hold Status</span>
                    <b>
                      {isHospitalOnHold(selectedHospital)
                        ? "On Hold"
                        : "Not On Hold"}
                    </b>
                  </div>

                  <div className="role-profile-item">
                    <span>Hold Started</span>
                    <b>{formatDateTime(selectedHospital.hold_started_at)}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Hold Removed</span>
                    <b>{formatDateTime(selectedHospital.hold_ended_at)}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Removed By</span>
                    <b>
                      {getPersonName(
                        selectedHospital.hold_removed_by_name,
                        selectedHospital.hold_removed_by_employee_code
                      )}
                    </b>
                  </div>
                </div>

                <div className="form-actions">
                  {!isHospitalOnHold(selectedHospital) ? (
                    <button
                      type="button"
                      className="delete-btn"
                      onClick={putHospitalOnHold}
                      disabled={holdLoading}
                    >
                      {holdLoading
                        ? "Putting On Hold..."
                        : "Put Hospital On Hold"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="live-btn"
                      onClick={removeHospitalHold}
                      disabled={holdLoading}
                    >
                      {holdLoading ? "Removing Hold..." : "Remove Hold"}
                    </button>
                  )}
                </div>
              </div>

              <div className="dashboard-two-column">
                <div className="table-card">
                  <h2>Hospital Information</h2>

                  <div className="role-profile-grid">
                    <div className="role-profile-item">
                      <span>Hospital ID</span>
                      <b>
                        {selectedHospital.hospital_code || selectedHospital.id}
                      </b>
                    </div>

                    <div className="role-profile-item">
                      <span>System UUID</span>
                      <b>{selectedHospital.id}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Name</span>
                      <b>{selectedHospital.name || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Phone</span>
                      <b>{selectedHospital.contact_phone || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Emergency Contact</span>
                      <b>{selectedHospital.emergency_contact_name || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Latitude</span>
                      <b>{selectedHospital.lat || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Longitude</span>
                      <b>{selectedHospital.lng || "-"}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Integration Mode</span>
                      <b>{selectedHospital.integration_mode || "-"}</b>
                    </div>

                    <div className="role-profile-item full-width">
                      <span>Address</span>
                      <b>{selectedHospital.address || "-"}</b>
                    </div>
                  </div>

                  <br />

                  <button
                    type="button"
                    className="live-btn"
                    onClick={() => openGoogleMaps(selectedHospital)}
                  >
                    Open in Google Maps
                  </button>
                </div>

                <div className="table-card">
                  <h2>Hospital Staff</h2>

                  {selectedHospital.staff ? (
                    <div className="role-profile-grid">
                      <div className="role-profile-item">
                        <span>Staff Name</span>
                        <b>{selectedHospital.staff.full_name || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Login ID / Employee ID</span>
                        <b>{selectedHospital.staff.employee_code || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Email</span>
                        <b>{selectedHospital.staff.email || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Phone</span>
                        <b>{selectedHospital.staff.phone || "-"}</b>
                      </div>
                    </div>
                  ) : selectedHospital.staff_user ? (
                    <div className="role-profile-grid">
                      <div className="role-profile-item">
                        <span>Staff Name</span>
                        <b>{selectedHospital.staff_user.full_name || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Login ID / Employee ID</span>
                        <b>{selectedHospital.staff_user.employee_code || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Email</span>
                        <b>{selectedHospital.staff_user.email || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Phone</span>
                        <b>{selectedHospital.staff_user.phone || "-"}</b>
                      </div>
                    </div>
                  ) : (
                    <p>No linked hospital staff details found.</p>
                  )}
                </div>
              </div>

              <div className="table-card">
                <h2>Trips Linked to this Hospital</h2>

                {trips.length === 0 ? (
                  <p>No trips found for this hospital.</p>
                ) : (
                  <div className="hospital-popup-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Ambulance</th>
                          <th>Driver</th>
                          <th>Patient</th>
                          <th>Severity</th>
                          <th>Status</th>
                          <th>ETA</th>
                        </tr>
                      </thead>

                      <tbody>
                        {trips.map((trip) => (
                          <tr key={trip.id}>
                            <td>{trip.ambulance_number || "-"}</td>
                            <td>
                              {trip.ambulance_driver_name ||
                                trip.driver_name ||
                                "-"}
                            </td>
                            <td>
                              {trip.patient_name ||
                                trip.patient_full_name ||
                                trip.patient_reference ||
                                "-"}
                            </td>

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
                  </div>
                )}
              </div>

              <div className="table-card hospital-hold-history-card">
                <h2>Hospital Hold History</h2>
                <p>
                  Complete history of hold and remove-hold actions for this
                  hospital.
                </p>

                {holdHistory.length === 0 ? (
                  <p>No hold history found for this hospital.</p>
                ) : (
                  <div className="hospital-popup-table-wrap hold-history-table-wrap">
                    <table className="hold-history-table">
                      <thead>
                        <tr>
                          <th>Date / Time</th>
                          <th>Action</th>
                          <th>Reason</th>
                          <th>Done By</th>
                        </tr>
                      </thead>

                      <tbody>
                        {holdHistory.map((item) => (
                          <tr key={item.id}>
                            <td>{formatDateTime(item.created_at)}</td>

                            <td>
                              <span
                                className={`status-badge ${
                                  item.action === "put_on_hold"
                                    ? "on_hold"
                                    : "active"
                                }`}
                              >
                                {item.action === "put_on_hold"
                                  ? "Put On Hold"
                                  : "Remove Hold"}
                              </span>
                            </td>

                            <td>{item.reason || "-"}</td>

                            <td>
                              {item.created_by_name ||
                                item.created_by_employee_code ||
                                "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default HospitalDetails;