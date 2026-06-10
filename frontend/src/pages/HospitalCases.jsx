import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function HospitalCases() {
  const navigate = useNavigate();
  const { hospitalId } = useParams();

  const storedUser = JSON.parse(localStorage.getItem("user"));
  const role = storedUser?.is_superuser ? "admin" : storedUser?.role;

  const isHeadHospitals = role === "head_hospitals";
  const isHospitalStaff = role === "hospital";

  const [currentUser, setCurrentUser] = useState(storedUser);
  const [linkedHospital, setLinkedHospital] = useState(null);

  const [hospitals, setHospitals] = useState([]);
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [selectedPatient, setSelectedPatient] = useState(null);

  const [bedFormData, setBedFormData] = useState({
    emergency_beds_available: "",
  });

  const [trips, setTrips] = useState([]);
  const [statusLoadingId, setStatusLoadingId] = useState(null);
  const [bedUpdateLoading, setBedUpdateLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  const [searchText, setSearchText] = useState("");
  const [patientSearchText, setPatientSearchText] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const linkedHospitalId =
    currentUser?.linked_entity_id || storedUser?.linked_entity_id;

  const currentTripStatuses = ["created", "en_route_pickup", "en_route_hospital", "arrived"];
  const endedTripStatuses = ["closed", "cancelled"];

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const formatDateTime = (value) => {
    if (!value) return "-";
    return new Date(value).toLocaleString();
  };

  const getPatientId = (trip) => {
    return (
      trip.patient_id ||
      trip.patient_reference ||
      trip.patient?.id ||
      trip.public_patient_id ||
      "-"
    );
  };

  const getPatientName = (trip) => {
    return (
      trip.patient_full_name ||
      trip.patient_name ||
      trip.patient?.full_name ||
      trip.patient?.name ||
      trip.patient_reference ||
      "-"
    );
  };

  const getPatientPhone = (trip) => {
    return (
      trip.patient_phone ||
      trip.patient_contact ||
      trip.patient?.phone ||
      trip.patient?.contact_phone ||
      "-"
    );
  };

  const getDateJoined = (trip) => {
    return trip.arrived_at || trip.started_at || trip.created_at || null;
  };

  const getDateLeft = (trip) => {
    return trip.closed_at || trip.cancelled_at || null;
  };

  const getHospitalIdFromTrip = (trip) => {
    return (
      trip.destination_hospital ||
      trip.destination_hospital_id ||
      trip.hospital ||
      trip.hospital_id ||
      trip.hospital_details?.id ||
      null
    );
  };

  const getHospitalNameFromTrip = (trip) => {
    return (
      trip.hospital_name ||
      trip.destination_hospital_name ||
      trip.hospital_details?.name ||
      "-"
    );
  };

  const tripBelongsToHospital = (trip, hospital) => {
    if (!hospital) return false;

    const tripHospitalId = getHospitalIdFromTrip(trip);
    const tripHospitalName = getHospitalNameFromTrip(trip);

    return (
      String(tripHospitalId) === String(hospital.id) ||
      String(tripHospitalName).toLowerCase() ===
        String(hospital.name).toLowerCase()
    );
  };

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

  const fetchHospitals = async () => {
    try {
      const response = await api.get("/hospitals/");
      const data = normalizeList(response.data);
      setHospitals(data);

      if (hospitalId) {
        const foundHospital = data.find(
          (hospital) => String(hospital.id) === String(hospitalId)
        );

        setSelectedHospital(foundHospital || null);
      }

      return data;
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Failed to load hospitals."
      );
      return [];
    }
  };

  const fetchLinkedHospital = async (hospitalIdValue = linkedHospitalId) => {
    if (!hospitalIdValue) {
      return null;
    }

    try {
      const response = await api.get(`/hospitals/${hospitalIdValue}/`);
      setLinkedHospital(response.data);

      setBedFormData({
        emergency_beds_available:
          response.data.emergency_beds_available !== null &&
          response.data.emergency_beds_available !== undefined
            ? String(response.data.emergency_beds_available)
            : "0",
      });

      return response.data;
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Failed to load linked hospital bed details."
      );
      return null;
    }
  };

  const fetchTrips = async () => {
    try {
      const response = await api.get("/trips/");
      const data = normalizeList(response.data);
      setTrips(data);
      return data;
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Failed to load hospital cases."
      );
      return [];
    }
  };

  const loadInitialData = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    const freshUser = await fetchCurrentUser();

    await fetchTrips();

    if (isHeadHospitals) {
      await fetchHospitals();
    }

    if (isHospitalStaff) {
      const userHospitalId = freshUser?.linked_entity_id || linkedHospitalId;

      if (userHospitalId) {
        await fetchLinkedHospital(userHospitalId);
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    loadInitialData();

    const interval = setInterval(() => {
      fetchTrips();

      if (isHospitalStaff && linkedHospitalId) {
        fetchLinkedHospital(linkedHospitalId);
      }

      if (isHeadHospitals) {
        fetchHospitals();
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [linkedHospitalId, hospitalId, role]);

  const updateTripStatus = async (tripId, newStatus) => {
    setStatusLoadingId(tripId);
    setMessage("");
    setError("");

    try {
      await api.patch(`/trips/${tripId}/status/`, {
        status: newStatus,
      });

      setMessage("Case status updated successfully.");
      await fetchTrips();

      if (linkedHospitalId) {
        await fetchLinkedHospital(linkedHospitalId);
      }
    } catch (err) {
      setError(
        err.response?.data
          ? JSON.stringify(err.response.data)
          : "Failed to update case status."
      );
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
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to update hospital beds."
      );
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

  const filteredHospitals = hospitals.filter((hospital) => {
    const text = `${hospital.hospital_code || ""} ${hospital.name || ""} ${
      hospital.address || ""
    } ${hospital.status || ""}`.toLowerCase();

    return text.includes(searchText.toLowerCase());
  });

  const hospitalForStaff = linkedHospital;
  const hospitalForHead = selectedHospital;

  const currentHospital = isHospitalStaff ? hospitalForStaff : hospitalForHead;

  const hospitalTrips = currentHospital
    ? trips.filter((trip) => tripBelongsToHospital(trip, currentHospital))
    : trips;

    const filteredHospitalTrips = hospitalTrips.filter((trip) => {
  const searchValue = patientSearchText.toLowerCase();

  const text = `
    ${getPatientId(trip)}
    ${getPatientName(trip)}
    ${getPatientPhone(trip)}
    ${getHospitalNameFromTrip(trip)}
    ${trip.patient_reference || ""}
    ${trip.ambulance_number || ""}
    ${trip.ambulance_driver_name || ""}
    ${trip.driver_name || ""}
    ${trip.ambulance_driver_phone || ""}
    ${trip.driver_phone || ""}
    ${trip.severity || ""}
    ${trip.status || ""}
    ${trip.pickup_address || ""}
    ${trip.created_at || ""}
    ${trip.started_at || ""}
    ${trip.arrived_at || ""}
    ${trip.closed_at || ""}
  `.toLowerCase();

  return text.includes(searchValue);
});

  const activeCases = hospitalTrips.filter((trip) =>
  currentTripStatuses.includes(trip.status)
);

const completedCases = hospitalTrips.filter((trip) =>
  endedTripStatuses.includes(trip.status)
);

const criticalCases = hospitalTrips.filter(
  (trip) => trip.severity === "critical"
);

const filteredActiveCases = filteredHospitalTrips.filter((trip) =>
  currentTripStatuses.includes(trip.status)
);

const filteredCompletedCases = filteredHospitalTrips.filter((trip) =>
  endedTripStatuses.includes(trip.status)
);

  const openPatientPopup = (trip) => {
    setSelectedPatient(trip);
  };

  const closePatientPopup = () => {
    setSelectedPatient(null);
  };

  const renderHeadHospitalList = () => {
    return (
      <>
        <div className="dashboard-hero">
          <div>
            <h1>Hospital Cases</h1>
            <p>
              Select a hospital to view patients admitted, discharged, and still
              in hospital.
            </p>
          </div>

          <button className="secondary-btn" onClick={loadInitialData}>
            Refresh
          </button>
        </div>

        <div className="table-card">
          <div className="dashboard-table-header">
            <div>
              <h2>Hospitals</h2>
              <p>Click hospital ID or name to open hospital patient cases.</p>
            </div>

            <input
              type="text"
              className="search-input"
              placeholder="Search hospital..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>

          {loading ? (
            <p>Loading hospitals...</p>
          ) : filteredHospitals.length === 0 ? (
            <p>No hospitals found.</p>
          ) : (
            <div className="hospital-case-button-grid">
              {filteredHospitals.map((hospital) => (
                <button
                  type="button"
                  key={hospital.id}
                  className="hospital-case-button"
                  onClick={() => navigate(`/hospital-cases/${hospital.id}`)}
                >
                  <span className="hospital-case-id">
                    {hospital.hospital_code || hospital.id}
                  </span>

                  <strong>{hospital.name}</strong>

                  <small>
                    Beds: {hospital.emergency_beds_available ?? "-"} | Status:{" "}
                    {hospital.status || "-"}
                  </small>
                </button>
              ))}
            </div>
          )}
        </div>
      </>
    );
  };

  const renderHeadHospitalDetail = () => {
    if (!selectedHospital) {
      return (
        <>
          <div className="dashboard-hero">
            <div>
              <h1>Hospital Cases</h1>
              <p>Hospital not found or still loading.</p>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/hospital-cases")}
            >
              Back to Hospitals
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        <div className="dashboard-hero">
          <div>
            <h1>
              {selectedHospital.hospital_code || "Hospital"} -{" "}
              {selectedHospital.name}
            </h1>
            <p>
              Patient admission and discharge records for this hospital.
            </p>
          </div>

          <div className="bulk-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/hospital-cases")}
            >
              Back
            </button>

            <button className="secondary-btn" onClick={loadInitialData}>
              Refresh
            </button>
          </div>
        </div>

        <div className="hospital-stats-grid">
          <div className="hospital-stat-card">
            <h3>Active / Still In Hospital</h3>
            <p>{activeCases.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Completed / Left</h3>
            <p>{completedCases.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Critical Cases</h3>
            <p>{criticalCases.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Available Beds</h3>
            <p>{selectedHospital?.emergency_beds_available ?? "-"}</p>
          </div>
        </div>

        <div className="table-card">
  <div className="dashboard-table-header">
    <div>
      <h2>Patient Hospital Records</h2>
      <p>
        Showing {filteredHospitalTrips.length} of {hospitalTrips.length} records.
      </p>
    </div>

    <input
      type="text"
      className="search-input"
      placeholder="Search patient by ID, name, phone, ambulance, driver, status..."
      value={patientSearchText}
      onChange={(event) => setPatientSearchText(event.target.value)}
    />
  </div>

          <table className="hospital-patient-table">
            <thead>
              <tr>
                <th>Patient ID</th>
                <th>Patient Name</th>
                <th>Date Joined</th>
                <th>Date Left</th>
                <th>Current Status</th>
                <th>Patient Details</th>
              </tr>
            </thead>

            <tbody>
              {filteredHospitalTrips.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-cell">
                    No patient records found for this search.
                  </td>
                </tr>
              ) : (
                filteredHospitalTrips.map((trip) => {
                  const dateLeft = getDateLeft(trip);
                  const stillInHospital = !dateLeft && !endedTripStatuses.includes(trip.status);

                  return (
                    <tr key={trip.id}>
                      <td>
                        <span className="status-badge info">
                          {getPatientId(trip)}
                        </span>
                      </td>

                      <td>{getPatientName(trip)}</td>

                      <td>{formatDateTime(getDateJoined(trip))}</td>

                      <td>
                        {dateLeft ? (
                          formatDateTime(dateLeft)
                        ) : (
                          <span className="status-badge active">
                            Still in hospital
                          </span>
                        )}
                      </td>

                      <td>
                        <span className={`status-badge ${trip.status}`}>
                          {trip.status?.replaceAll("_", " ") || "-"}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="edit-btn"
                          onClick={() => openPatientPopup(trip)}
                        >
                          View Patient Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  const renderHospitalStaffCases = () => {
    return (
      <>
        <h1>Hospital Incoming Cases</h1>
        <p>
          Monitor incoming ambulance trips, live route, ETA, severity, patient
          handover status, and emergency bed availability.
        </p>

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
      </>
    );
  };

  const renderPatientPopup = () => {
    if (!selectedPatient) return null;

    const trip = selectedPatient;
    const dateLeft = getDateLeft(trip);

    return (
      <div className="patient-popup-overlay" onClick={closePatientPopup}>
        <div
          className="patient-popup-card"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="patient-popup-header">
            <div>
              <h2>{getPatientName(trip)}</h2>
              <p>Patient and ambulance trip details</p>
            </div>

            <button
              type="button"
              className="patient-popup-close"
              onClick={closePatientPopup}
            >
              ×
            </button>
          </div>

          <div className="role-profile-grid">
            <div className="role-profile-item">
              <span>Patient ID</span>
              <b>{getPatientId(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Patient Name</span>
              <b>{getPatientName(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Patient Contact</span>
              <b>{getPatientPhone(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Date Joined</span>
              <b>{formatDateTime(getDateJoined(trip))}</b>
            </div>

            <div className="role-profile-item">
              <span>Date Left</span>
              <b>
                {dateLeft ? (
                  formatDateTime(dateLeft)
                ) : (
                  <span className="status-badge active">
                    Still in hospital
                  </span>
                )}
              </b>
            </div>

            <div className="role-profile-item">
              <span>Hospital</span>
              <b>{getHospitalNameFromTrip(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Ambulance</span>
              <b>{trip.ambulance_number || "-"}</b>
            </div>

            <div className="role-profile-item">
              <span>Driver</span>
              <b>{trip.ambulance_driver_name || trip.driver_name || "-"}</b>
            </div>

            <div className="role-profile-item">
              <span>Driver Contact</span>
              <b>{trip.ambulance_driver_phone || trip.driver_phone || "-"}</b>
            </div>

            <div className="role-profile-item">
              <span>Severity</span>
              <b>
                <span className={`status-badge ${trip.severity}`}>
                  {trip.severity || "-"}
                </span>
              </b>
            </div>

            <div className="role-profile-item">
              <span>Status</span>
              <b>
                <span className={`status-badge ${trip.status}`}>
                  {trip.status?.replaceAll("_", " ") || "-"}
                </span>
              </b>
            </div>

            <div className="role-profile-item full-width">
              <span>Pickup Location</span>
              <b>{trip.pickup_address || "-"}</b>
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate(`/trips/${trip.id}/route-map`)}
            >
              View Route Map
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={closePatientPopup}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Layout>
      <div className="page">
        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        {isHeadHospitals && !hospitalId && renderHeadHospitalList()}
        {isHeadHospitals && hospitalId && renderHeadHospitalDetail()}

        {!isHeadHospitals && renderHospitalStaffCases()}

        {renderPatientPopup()}
      </div>
    </Layout>
  );
}

export default HospitalCases;