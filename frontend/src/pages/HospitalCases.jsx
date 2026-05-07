import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function HospitalCases() {
  const navigate = useNavigate();

  const storedUser = JSON.parse(localStorage.getItem("user"));

  const [currentUser, setCurrentUser] = useState(storedUser);
  const [linkedHospital, setLinkedHospital] = useState(null);
  const [bedFormData, setBedFormData] = useState({
    emergency_beds_available: "",
  });

  const [trips, setTrips] = useState([]);
  const [statusLoadingId, setStatusLoadingId] = useState(null);
  const [bedUpdateLoading, setBedUpdateLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const linkedHospitalId =
    currentUser?.linked_entity_id || storedUser?.linked_entity_id;

  const fetchCurrentUser = async () => {
    try {
      const response = await api.get("/auth/me/");
      setCurrentUser(response.data);
      localStorage.setItem("user", JSON.stringify(response.data));
      return response.data;
    } catch (err) {
      return storedUser;
    }
  };

  const fetchLinkedHospital = async (hospitalId = linkedHospitalId) => {
    if (!hospitalId) {
      return;
    }

    try {
      const response = await api.get(`/hospitals/${hospitalId}/`);
      setLinkedHospital(response.data);

      setBedFormData({
        emergency_beds_available:
          response.data.emergency_beds_available !== null &&
          response.data.emergency_beds_available !== undefined
            ? String(response.data.emergency_beds_available)
            : "0",
      });
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load linked hospital bed details.");
      }
    }
  };

  const fetchTrips = async () => {
    try {
      const response = await api.get("/trips/");
      setTrips(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load incoming hospital cases.");
      }
    }
  };

  const loadInitialData = async () => {
    const freshUser = await fetchCurrentUser();
    await fetchTrips();

    const hospitalId = freshUser?.linked_entity_id || linkedHospitalId;

    if (hospitalId) {
      await fetchLinkedHospital(hospitalId);
    }
  };

  useEffect(() => {
    loadInitialData();

    const interval = setInterval(() => {
      fetchTrips();

      if (linkedHospitalId) {
        fetchLinkedHospital(linkedHospitalId);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [linkedHospitalId]);

  const updateTripStatus = async (tripId, newStatus) => {
    setStatusLoadingId(tripId);
    setMessage("");
    setError("");

    try {
      await api.patch(`/trips/${tripId}/status/`, {
        status: newStatus,
      });

      setMessage("Case status updated successfully.");
      fetchTrips();

      if (linkedHospitalId) {
        fetchLinkedHospital(linkedHospitalId);
      }
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to update case status.");
      }
    } finally {
      setStatusLoadingId(null);
    }
  };

  const handleBedChange = (e) => {
    setBedFormData({
      emergency_beds_available: e.target.value,
    });

    setMessage("");
    setError("");
  };

  const updateAvailableBeds = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!linkedHospitalId) {
      setError("This hospital staff account is not linked to any hospital.");
      return;
    }

    if (
      bedFormData.emergency_beds_available === "" ||
      bedFormData.emergency_beds_available === null
    ) {
      setError("Emergency beds value is required.");
      return;
    }

    const bedsValue = Number(bedFormData.emergency_beds_available);

    if (Number.isNaN(bedsValue)) {
      setError("Emergency beds must be a valid number.");
      return;
    }

    if (bedsValue < 0) {
      setError("Emergency beds cannot be negative.");
      return;
    }

    setBedUpdateLoading(true);

    try {
      const response = await api.patch(
        `/hospitals/${linkedHospitalId}/update-beds/`,
        {
          emergency_beds_available: bedsValue,
        }
      );

      setMessage(
        response.data?.message ||
          "Hospital emergency bed availability updated successfully."
      );

      if (response.data?.hospital) {
        setLinkedHospital(response.data.hospital);
        setBedFormData({
          emergency_beds_available: String(
            response.data.hospital.emergency_beds_available
          ),
        });
      } else {
        fetchLinkedHospital(linkedHospitalId);
      }
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to update hospital beds.");
      }
    } finally {
      setBedUpdateLoading(false);
    }
  };

  const increaseBeds = () => {
    setBedFormData((previous) => ({
      emergency_beds_available: String(
        Number(previous.emergency_beds_available || 0) + 1
      ),
    }));
  };

  const decreaseBeds = () => {
    setBedFormData((previous) => ({
      emergency_beds_available: String(
        Math.max(0, Number(previous.emergency_beds_available || 0) - 1)
      ),
    }));
  };

  const activeCases = trips.filter(
    (trip) => !["closed", "cancelled"].includes(trip.status)
  );

  const completedCases = trips.filter(
    (trip) => trip.status === "closed" || trip.status === "cancelled"
  );

  const criticalCases = trips.filter((trip) => trip.severity === "critical");

  return (
    <Layout>
      <div className="page">
        <h1>Hospital Incoming Cases</h1>
        <p>
          Monitor incoming ambulance trips, live route, ETA, severity, patient
          handover status, and emergency bed availability.
        </p>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="hospital-stats-grid">
          <div className="hospital-stat-card">
            <h3>Active Incoming Cases</h3>
            <p>{activeCases.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Completed Cases</h3>
            <p>{completedCases.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Critical Cases</h3>
            <p>{criticalCases.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Available Beds</h3>
            <p>{linkedHospital?.emergency_beds_available ?? "-"}</p>
          </div>
        </div>

        <div className="form-card hospital-bed-card">
          <div className="duty-mode-header">
            <div>
              <h2>Emergency Bed Availability</h2>
              <p>
                When a driver creates a trip to this hospital, one emergency bed
                is reserved automatically. When a patient leaves or a bed becomes
                free, update the available bed count here.
              </p>
            </div>

            {linkedHospital && (
              <span
                className={`status-badge ${
                  linkedHospital.status || "active"
                }`}
              >
                {linkedHospital.status}
              </span>
            )}
          </div>

          {linkedHospital ? (
            <>
              <div className="duty-status-grid">
                <div className="duty-status-item">
                  <span>Hospital</span>
                  <b>{linkedHospital.name}</b>
                </div>

                <div className="duty-status-item">
                  <span>Current Available Beds</span>
                  <b>{linkedHospital.emergency_beds_available}</b>
                </div>

                <div className="duty-status-item">
                  <span>Status</span>
                  <b>{linkedHospital.status}</b>
                </div>
              </div>

              <form onSubmit={updateAvailableBeds} className="data-form">
                <div>
                  <label>Available Emergency Beds</label>
                  <input
                    type="number"
                    min="0"
                    name="emergency_beds_available"
                    value={bedFormData.emergency_beds_available}
                    onChange={handleBedChange}
                    placeholder="Example: 5"
                    required
                  />
                </div>

                <div className="form-actions" style={{ alignItems: "end" }}>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={decreaseBeds}
                    disabled={bedUpdateLoading}
                  >
                    -1 Bed
                  </button>

                  <button
                    type="button"
                    className="live-btn"
                    onClick={increaseBeds}
                    disabled={bedUpdateLoading}
                  >
                    +1 Bed
                  </button>

                  <button type="submit" disabled={bedUpdateLoading}>
                    {bedUpdateLoading ? "Updating..." : "Update Beds"}
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </div>

        <div className="table-card">
          <h2>Active Incoming Ambulances</h2>

          <table>
            <thead>
              <tr>
                <th>Ambulance</th>
                <th>Patient Ref</th>
                <th>Severity</th>
                <th>ETA</th>
                <th>Pickup Location</th>
                <th>Bed Reserved</th>
                <th>Hospital Beds</th>
                <th>Status</th>
                <th>Route Map</th>
                <th>Hospital Action</th>
              </tr>
            </thead>

            <tbody>
              {activeCases.length === 0 ? (
                <tr>
                  <td colSpan="10" className="empty-cell">
                    No active incoming ambulance cases.
                  </td>
                </tr>
              ) : (
                activeCases.map((trip) => (
                  <tr key={trip.id}>
                    <td>{trip.ambulance_number}</td>
                    <td>{trip.patient_reference || "-"}</td>

                    <td>
                      <span className={`status-badge ${trip.severity}`}>
                        {trip.severity}
                      </span>
                    </td>

                    <td>
                      {trip.estimated_arrival_minutes
                        ? `${trip.estimated_arrival_minutes} min`
                        : "-"}
                    </td>

                    <td>{trip.pickup_address}</td>

                    <td>
                      <span
                        className={
                          trip.hospital_bed_reserved ? "check-ok" : "check-bad"
                        }
                      >
                        {trip.hospital_bed_reserved ? "Yes" : "No"}
                      </span>
                    </td>

                    <td>
                      {trip.hospital_emergency_beds_available !== null &&
                      trip.hospital_emergency_beds_available !== undefined
                        ? trip.hospital_emergency_beds_available
                        : "-"}
                    </td>

                    <td>
                      <span className={`status-badge ${trip.status}`}>
                        {trip.status.replaceAll("_", " ")}
                      </span>
                    </td>

                    <td>
                      <button
                        className="edit-btn"
                        onClick={() => navigate(`/trips/${trip.id}/route-map`)}
                      >
                        View Route
                      </button>
                    </td>

                    <td>
                      <div className="action-buttons">
                        <button
                          className="edit-btn"
                          disabled={statusLoadingId === trip.id}
                          onClick={() => updateTripStatus(trip.id, "arrived")}
                        >
                          Mark Arrived
                        </button>

                        <button
                          className="live-btn small-action-btn"
                          disabled={statusLoadingId === trip.id}
                          onClick={() => updateTripStatus(trip.id, "closed")}
                        >
                          Handover Complete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="table-card">
          <h2>Completed / Closed Cases</h2>

          <table>
            <thead>
              <tr>
                <th>Ambulance</th>
                <th>Patient Ref</th>
                <th>Severity</th>
                <th>Bed Reserved</th>
                <th>Final Status</th>
                <th>Pickup Location</th>
                <th>Route Map</th>
              </tr>
            </thead>

            <tbody>
              {completedCases.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-cell">
                    No completed cases yet.
                  </td>
                </tr>
              ) : (
                completedCases.map((trip) => (
                  <tr key={trip.id}>
                    <td>{trip.ambulance_number}</td>
                    <td>{trip.patient_reference || "-"}</td>

                    <td>
                      <span className={`status-badge ${trip.severity}`}>
                        {trip.severity}
                      </span>
                    </td>

                    <td>
                      <span
                        className={
                          trip.hospital_bed_reserved ? "check-ok" : "check-bad"
                        }
                      >
                        {trip.hospital_bed_reserved ? "Yes" : "No"}
                      </span>
                    </td>

                    <td>
                      <span className={`status-badge ${trip.status}`}>
                        {trip.status}
                      </span>
                    </td>

                    <td>{trip.pickup_address}</td>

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
      </div>
    </Layout>
  );
}

export default HospitalCases;