import { useEffect, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import Layout from "../components/Layout";
import api from "../api/axios";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

function LiveMapFlyTo({ position }) {
  const map = useMap();

  useEffect(() => {
    if (position?.lat && position?.lng) {
      map.flyTo([Number(position.lat), Number(position.lng)], 14);
    }
  }, [position, map]);

  return null;
}

function PatientLiveMap({ profile }) {
  const [liveProfile, setLiveProfile] = useState(profile);
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    setLiveProfile(profile);
  }, [profile]);

  useEffect(() => {
    if (!profile?.latest_trip_id) return;

    const fetchLiveTripLocation = async () => {
      try {
        const response = await api.get(`/trips/${profile.latest_trip_id}/`);
        const trip = response.data;

        setLiveProfile((previous) => ({
          ...previous,

          lat: trip.patient_location_allowed ? trip.pickup_lat : previous.lat,
          lng: trip.patient_location_allowed ? trip.pickup_lng : previous.lng,
          patient_location_allowed: trip.patient_location_allowed,

          latest_pickup_address: trip.pickup_address,
          latest_pickup_lat: trip.pickup_lat,
          latest_pickup_lng: trip.pickup_lng,

          hospital_lat: trip.hospital_lat,
          hospital_lng: trip.hospital_lng,
          latest_hospital: trip.hospital_name,

          ambulance_number: trip.ambulance_number,
          ambulance_current_lat: trip.ambulance_current_lat,
          ambulance_current_lng: trip.ambulance_current_lng,
          ambulance_driver_name: trip.ambulance_driver_name,

          latest_trip_status: trip.status,
          latest_severity: trip.severity,
        }));

        setMapError("");
      } catch (err) {
        setMapError("Live map update failed.");
      }
    };

    const interval = setInterval(fetchLiveTripLocation, 1000);

    return () => clearInterval(interval);
  }, [profile?.latest_trip_id]);

  const center = {
    lat:
      liveProfile.lat ||
      liveProfile.latest_pickup_lat ||
      liveProfile.ambulance_current_lat ||
      liveProfile.hospital_lat,
    lng:
      liveProfile.lng ||
      liveProfile.latest_pickup_lng ||
      liveProfile.ambulance_current_lng ||
      liveProfile.hospital_lng,
  };

  if (!center.lat || !center.lng) {
    return <span className="check-bad">Live location not available</span>;
  }

  return (
    <div className="patient-live-map-box">
      <MapContainer
        center={[Number(center.lat), Number(center.lng)]}
        zoom={14}
        scrollWheelZoom={true}
        className="patient-live-map"
      >
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <LiveMapFlyTo position={center} />

        {liveProfile.lat && liveProfile.lng && (
          <Marker position={[Number(liveProfile.lat), Number(liveProfile.lng)]}>
            <Popup>
              <b>Emergency Pickup Location</b>
              <br />
              Patient: {liveProfile.full_name || "-"}
              <br />
              Patient ID: {liveProfile.patient_code}
              <br />
              Pickup: {liveProfile.latest_pickup_address || "-"}
            </Popup>
          </Marker>
        )}

        {liveProfile.ambulance_current_lat &&
          liveProfile.ambulance_current_lng && (
            <Marker
              position={[
                Number(liveProfile.ambulance_current_lat),
                Number(liveProfile.ambulance_current_lng),
              ]}
            >
              <Popup>
                <b>Ambulance Live Location</b>
                <br />
                Vehicle: {liveProfile.ambulance_number || "-"}
                <br />
                Driver: {liveProfile.ambulance_driver_name || "-"}
              </Popup>
            </Marker>
          )}

        {liveProfile.hospital_lat && liveProfile.hospital_lng && (
          <Marker
            position={[
              Number(liveProfile.hospital_lat),
              Number(liveProfile.hospital_lng),
            ]}
          >
            <Popup>
              <b>Destination Hospital</b>
              <br />
              {liveProfile.latest_hospital || "-"}
            </Popup>
          </Marker>
        )}
      </MapContainer>

      <small className="helper-text">
        Only this map updates every 1 second. Page data refreshes only when you
        click Refresh.
      </small>

      {mapError && <small className="check-bad">{mapError}</small>}
    </div>
  );
}

function HospitalPatients({ defaultTab = "history" }) {
  const loggedUser = JSON.parse(localStorage.getItem("user"));
  const role = loggedUser?.is_superuser ? "admin" : loggedUser?.role;

  const isAdmin = role === "admin";
  const isHospital = role === "hospital";

  const [activeTab, setActiveTab] = useState(defaultTab);

  const [publicProfiles, setPublicProfiles] = useState([]);
  const [trips, setTrips] = useState([]);

  const [profilesLoading, setProfilesLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [profileActionLoading, setProfileActionLoading] = useState(false);

  const [profileSearch, setProfileSearch] = useState("");
  const [profileStatusFilter, setProfileStatusFilter] = useState("all");
  const [profileCompletedFilter, setProfileCompletedFilter] = useState("all");
  const [profileVerifiedFilter, setProfileVerifiedFilter] = useState("all");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchPublicProfiles = async () => {
    if (!isAdmin) return;

    setProfilesLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (profileSearch.trim()) {
        params.append("search", profileSearch.trim());
      }

      if (profileStatusFilter !== "all") {
        params.append("status", profileStatusFilter);
      }

      if (profileCompletedFilter !== "all") {
        params.append("completed", profileCompletedFilter);
      }

      if (profileVerifiedFilter !== "all") {
        params.append("verified", profileVerifiedFilter);
      }

      const queryString = params.toString();
      const endpoint = queryString
        ? `/public-profiles/?${queryString}`
        : "/public-profiles/";

      const response = await api.get(endpoint);
      setPublicProfiles(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load public patient profiles.");
      }
    } finally {
      setProfilesLoading(false);
    }
  };

  const fetchPatientHistory = async () => {
    setHistoryLoading(true);
    setError("");

    try {
      const response = await api.get("/trips/");
      setTrips(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load patient history.");
      }
    } finally {
      setHistoryLoading(false);
    }
  };

  const refreshCurrentPage = () => {
    setMessage("");
    fetchPatientHistory();

    if (isAdmin) {
      fetchPublicProfiles();
    }
  };

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    fetchPublicProfiles();
    fetchPatientHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getHospitalPatientProfilesFromTrips = () => {
    const patientMap = {};

    trips.forEach((trip) => {
      if (!trip.patient_profile_found) return;

      const patientKey = trip.patient_code || trip.patient_reference;

      if (!patientKey) return;

      if (!patientMap[patientKey]) {
        patientMap[patientKey] = {
          id: trip.patient_profile_id || patientKey,
          latest_trip_id: trip.id,

          patient_code: trip.patient_code || trip.patient_reference,
          full_name: trip.patient_full_name,
          phone: trip.patient_phone,
          phone_verified: trip.patient_phone_verified,
          profile_photo_url: trip.patient_profile_photo_url,
          aadhaar_demo_id: trip.patient_aadhaar_demo_id,
          address: trip.patient_address,
          street: trip.patient_street,
          city: trip.patient_city,
          district: trip.patient_district,
          state: trip.patient_state,
          pincode: trip.patient_pincode,

          lat: trip.patient_location_allowed ? trip.pickup_lat : null,
          lng: trip.patient_location_allowed ? trip.pickup_lng : null,
          patient_location_allowed: trip.patient_location_allowed,

          emergency_contact_name: trip.patient_emergency_contact_name,
          emergency_contact_phone: trip.patient_emergency_contact_phone,
          is_profile_completed: trip.patient_profile_completed,

          latest_hospital: trip.hospital_name,
          latest_trip_status: trip.status,
          latest_severity: trip.severity,
          latest_pickup_address: trip.pickup_address,
          latest_pickup_lat: trip.pickup_lat,
          latest_pickup_lng: trip.pickup_lng,
          hospital_lat: trip.hospital_lat,
          hospital_lng: trip.hospital_lng,
          latest_trip_created_at: trip.created_at,

          ambulance_number: trip.ambulance_number,
          ambulance_current_lat: trip.ambulance_current_lat,
          ambulance_current_lng: trip.ambulance_current_lng,
          ambulance_driver_name: trip.ambulance_driver_name,

          total_visits: 0,
        };
      }

      patientMap[patientKey].total_visits += 1;

      if (
        trip.created_at &&
        (!patientMap[patientKey].latest_trip_created_at ||
          new Date(trip.created_at) >
            new Date(patientMap[patientKey].latest_trip_created_at))
      ) {
        patientMap[patientKey] = {
          ...patientMap[patientKey],

          latest_trip_id: trip.id,

          latest_hospital: trip.hospital_name,
          latest_trip_status: trip.status,
          latest_severity: trip.severity,
          latest_pickup_address: trip.pickup_address,
          latest_pickup_lat: trip.pickup_lat,
          latest_pickup_lng: trip.pickup_lng,
          hospital_lat: trip.hospital_lat,
          hospital_lng: trip.hospital_lng,
          latest_trip_created_at: trip.created_at,

          lat: trip.patient_location_allowed ? trip.pickup_lat : null,
          lng: trip.patient_location_allowed ? trip.pickup_lng : null,
          patient_location_allowed: trip.patient_location_allowed,

          ambulance_number: trip.ambulance_number,
          ambulance_current_lat: trip.ambulance_current_lat,
          ambulance_current_lng: trip.ambulance_current_lng,
          ambulance_driver_name: trip.ambulance_driver_name,
        };
      }
    });

    return Object.values(patientMap);
  };

  const hospitalPatientProfiles = getHospitalPatientProfilesFromTrips();

  const profilesToShow = isAdmin ? publicProfiles : hospitalPatientProfiles;

  const getTotalPatientCountFromHistory = () => {
    const uniquePatients = new Set();

    trips.forEach((trip) => {
      uniquePatients.add(trip.patient_reference || "Unknown Patient");
    });

    return uniquePatients.size;
  };

  const activeTrips = trips.filter(
    (trip) => !["closed", "cancelled"].includes(trip.status)
  );

  const criticalTrips = trips.filter((trip) => trip.severity === "critical");

  const completedTrips = trips.filter((trip) =>
    ["closed", "cancelled"].includes(trip.status)
  );

  const verifiedProfiles = profilesToShow.filter(
    (profile) => profile.phone_verified
  );

  const completedProfiles = profilesToShow.filter(
    (profile) => profile.is_profile_completed
  );

  const activeProfiles = profilesToShow.filter((profile) => profile.is_active);

  const updatePatientStatus = async (profile, actionType) => {
    if (!isAdmin) return;

    const actionText = actionType === "activate" ? "activate" : "deactivate";

    const confirmAction = window.confirm(
      `Are you sure you want to ${actionText} ${profile.patient_code}?`
    );

    if (!confirmAction) return;

    setMessage("");
    setError("");
    setProfileActionLoading(true);

    try {
      const response = await api.patch(
        `/public-profiles/${profile.id}/${actionType}/`,
        {}
      );

      setMessage(
        response.data.message || `Patient profile ${actionText}d successfully.`
      );

      await fetchPublicProfiles();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError(`Failed to ${actionText} patient profile.`);
      }
    } finally {
      setProfileActionLoading(false);
    }
  };

  const deletePatientProfile = async (profile) => {
    if (!isAdmin) return;

    const confirmDelete = window.confirm(
      `Are you sure you want to delete ${profile.patient_code}? This cannot be undone.`
    );

    if (!confirmDelete) return;

    setMessage("");
    setError("");
    setProfileActionLoading(true);

    try {
      await api.delete(`/public-profiles/${profile.id}/`);
      setMessage("Patient profile deleted successfully.");
      await fetchPublicProfiles();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to delete patient profile.");
      }
    } finally {
      setProfileActionLoading(false);
    }
  };

  const clearProfileFilters = () => {
    setProfileSearch("");
    setProfileStatusFilter("all");
    setProfileCompletedFilter("all");
    setProfileVerifiedFilter("all");
  };

  const renderAdminProfileFilters = () => {
    if (!isAdmin) return null;

    return (
      <div className="form-card patient-filter-card">
        <h2>Search Patient Profiles</h2>
        <p>
          Search by Patient ID, name, phone, Aadhaar/demo ID, city, district,
          state, pincode, or emergency contact.
        </p>

        <div className="bulk-upload-grid">
          <div>
            <label>Search</label>
            <input
              type="text"
              value={profileSearch}
              onChange={(e) => setProfileSearch(e.target.value)}
              placeholder="PAT-0001, patient name, phone, city..."
            />
          </div>

          <div>
            <label>Status</label>
            <select
              value={profileStatusFilter}
              onChange={(e) => setProfileStatusFilter(e.target.value)}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div>
            <label>Profile Completed</label>
            <select
              value={profileCompletedFilter}
              onChange={(e) => setProfileCompletedFilter(e.target.value)}
            >
              <option value="all">All</option>
              <option value="yes">Completed</option>
              <option value="no">Incomplete</option>
            </select>
          </div>

          <div>
            <label>Phone Verified</label>
            <select
              value={profileVerifiedFilter}
              onChange={(e) => setProfileVerifiedFilter(e.target.value)}
            >
              <option value="all">All</option>
              <option value="yes">Verified</option>
              <option value="no">Unverified</option>
            </select>
          </div>
        </div>

        <div className="dashboard-action-row">
          <button
            type="button"
            className="live-btn"
            onClick={fetchPublicProfiles}
            disabled={profilesLoading || profileActionLoading}
          >
            {profilesLoading ? "Searching..." : "Apply Filters"}
          </button>

          <button
            type="button"
            className="secondary-btn"
            onClick={clearProfileFilters}
            disabled={profilesLoading || profileActionLoading}
          >
            Clear Filters
          </button>
        </div>
      </div>
    );
  };

  const renderPatientProfiles = () => (
    <div>
      <div className="hospital-stats-grid">
        <div className="hospital-stat-card">
          <h3>
            {isHospital ? "Incoming Patient Profiles" : "Total Public Profiles"}
          </h3>
          <p>{profilesToShow.length}</p>
        </div>

        <div className="hospital-stat-card">
          <h3>Phone Verified</h3>
          <p>{verifiedProfiles.length}</p>
        </div>

        <div className="hospital-stat-card">
          <h3>Completed Profiles</h3>
          <p>{completedProfiles.length}</p>
        </div>

        <div className="hospital-stat-card">
          <h3>{isAdmin ? "Active Profiles" : "Refresh Mode"}</h3>
          <p>{isAdmin ? activeProfiles.length : "Manual"}</p>
        </div>
      </div>

      {renderAdminProfileFilters()}

      <div className="table-card">
        <div className="table-header">
          <div>
            <h2>
              {isHospital
                ? "Patients Coming To This Hospital"
                : "All Public Patient Profiles"}
            </h2>
            <p>
              {isHospital
                ? "Only live maps update every second. Page data refreshes manually."
                : "Admin can view, search, activate/deactivate, and delete public patient profiles. Patient live location is hidden from admin."}
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={refreshCurrentPage}
            disabled={profilesLoading || historyLoading || profileActionLoading}
          >
            {profilesLoading || historyLoading || profileActionLoading
              ? "Refreshing..."
              : "Refresh Page Data"}
          </button>
        </div>

        <table>
          <thead>
            <tr>
              <th>Photo</th>
              <th>Patient ID</th>
              <th>Full Name</th>
              <th>Phone</th>
              <th>Verified</th>
              <th>Completed</th>
              {isAdmin && <th>Status</th>}
              <th>Aadhaar / Demo ID</th>
              <th>Address</th>
              <th>Emergency Contact</th>
              {isHospital && <th>Latest Trip</th>}
              {isHospital && <th>Live Map</th>}
              {isAdmin && <th>Actions</th>}
            </tr>
          </thead>

          <tbody>
            {profilesToShow.length === 0 ? (
              <tr>
                <td colSpan={isHospital ? "11" : "11"} className="empty-cell">
                  {isHospital
                    ? "No incoming patient profiles found. Make sure the driver entered a valid Patient ID like PAT-0001 while creating the trip."
                    : "No public patient profiles found."}
                </td>
              </tr>
            ) : (
              profilesToShow.map((profile) => (
                <tr key={profile.id || profile.patient_code}>
                  <td>
                    {profile.profile_photo_url ? (
                      <img
                        src={profile.profile_photo_url}
                        alt={profile.full_name}
                        className="patient-profile-table-photo"
                      />
                    ) : (
                      "-"
                    )}
                  </td>

                  <td>
                    <span className="status-badge info">
                      {profile.patient_code}
                    </span>
                  </td>

                  <td>{profile.full_name || "-"}</td>

                  <td>{profile.phone || "-"}</td>

                  <td>
                    <span
                      className={
                        profile.phone_verified ? "check-ok" : "check-bad"
                      }
                    >
                      {profile.phone_verified ? "Yes" : "No"}
                    </span>
                  </td>

                  <td>
                    <span
                      className={
                        profile.is_profile_completed ? "check-ok" : "check-bad"
                      }
                    >
                      {profile.is_profile_completed ? "Yes" : "No"}
                    </span>
                  </td>

                  {isAdmin && (
                    <td>
                      <span
                        className={
                          profile.is_active ? "status-badge active" : "status-badge inactive"
                        }
                      >
                        {profile.is_active ? "active" : "inactive"}
                      </span>
                    </td>
                  )}

                  <td>{profile.aadhaar_demo_id || "-"}</td>

                  <td>
                    {profile.address || "-"}
                    <br />
                    <small>
                      {profile.city || "-"}, {profile.district || "-"},{" "}
                      {profile.state || "-"} - {profile.pincode || "-"}
                    </small>
                  </td>

                  <td>
                    {profile.emergency_contact_name || "-"}
                    <br />
                    <small>{profile.emergency_contact_phone || "-"}</small>
                  </td>

                  {isHospital && (
                    <td>
                      <b>{profile.latest_severity || "-"}</b>
                      <br />
                      <small>
                        Status:{" "}
                        {profile.latest_trip_status
                          ? profile.latest_trip_status.replaceAll("_", " ")
                          : "-"}
                      </small>
                      <br />
                      <small>Visits: {profile.total_visits || 0}</small>
                      <br />
                      <small>
                        Ambulance: {profile.ambulance_number || "-"}
                      </small>
                    </td>
                  )}

                  {isHospital && (
                    <td>
                      {profile.patient_location_allowed ? (
                        <PatientLiveMap profile={profile} />
                      ) : (
                        <span className="check-bad">
                          Live map is available only for valid live trip with
                          Patient ID.
                        </span>
                      )}
                    </td>
                  )}

                  {isAdmin && (
                    <td>
                      <div className="action-buttons">
                        {profile.is_active ? (
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={() =>
                              updatePatientStatus(profile, "deactivate")
                            }
                            disabled={profileActionLoading}
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="live-btn"
                            onClick={() => updatePatientStatus(profile, "activate")}
                            disabled={profileActionLoading}
                          >
                            Activate
                          </button>
                        )}

                        <button
                          type="button"
                          className="danger-btn"
                          onClick={() => deletePatientProfile(profile)}
                          disabled={profileActionLoading}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderPatientHistory = () => (
    <div>
      <div className="hospital-stats-grid">
        <div className="hospital-stat-card">
          <h3>Total Patients</h3>
          <p>{getTotalPatientCountFromHistory()}</p>
        </div>

        <div className="hospital-stat-card">
          <h3>Live / Active Cases</h3>
          <p>{activeTrips.length}</p>
        </div>

        <div className="hospital-stat-card">
          <h3>Critical Cases</h3>
          <p>{criticalTrips.length}</p>
        </div>

        <div className="hospital-stat-card">
          <h3>Completed Cases</h3>
          <p>{completedTrips.length}</p>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <div>
            <h2>
              {isHospital ? "Hospital Patient History" : "Live Patients History"}
            </h2>
            <p>
              {isHospital
                ? "This shows only trips linked to your hospital."
                : "Admin can monitor patient trip history without seeing patient live location."}{" "}
              Refresh mode: <b>Manual</b>
            </p>
          </div>

          <div className="telemetry-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={refreshCurrentPage}
              disabled={historyLoading || profilesLoading || profileActionLoading}
            >
              {historyLoading || profilesLoading || profileActionLoading
                ? "Refreshing..."
                : "Refresh Page Data"}
            </button>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Patient Ref</th>
              <th>Patient Name</th>
              <th>Patient Phone</th>
              <th>Hospital</th>
              <th>Hospital Beds</th>
              <th>Bed Reserved</th>
              <th>Ambulance</th>
              <th>Driver</th>
              <th>Severity</th>
              <th>Status</th>
              <th>Pickup Location</th>
              <th>ETA</th>
              <th>Created At</th>
            </tr>
          </thead>

          <tbody>
            {trips.length === 0 ? (
              <tr>
                <td colSpan="13" className="empty-cell">
                  No patient history records found.
                </td>
              </tr>
            ) : (
              trips.map((trip) => (
                <tr key={trip.id}>
                  <td>
                    {trip.patient_reference || "-"}
                    {trip.patient_profile_found && (
                      <>
                        <br />
                        <small className="check-ok">Profile linked</small>
                      </>
                    )}
                  </td>

                  <td>{trip.patient_full_name || "-"}</td>

                  <td>{trip.patient_phone || "-"}</td>

                  <td>{trip.hospital_name || "-"}</td>

                  <td>
                    {trip.hospital_emergency_beds_available !== null &&
                    trip.hospital_emergency_beds_available !== undefined
                      ? trip.hospital_emergency_beds_available
                      : "-"}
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

                  <td>{trip.ambulance_number || "-"}</td>

                  <td>{trip.ambulance_driver_name || "-"}</td>

                  <td>
                    <span className={`status-badge ${trip.severity}`}>
                      {trip.severity || "-"}
                    </span>
                  </td>

                  <td>
                    <span className={`status-badge ${trip.status}`}>
                      {trip.status ? trip.status.replaceAll("_", " ") : "-"}
                    </span>
                  </td>

                  <td>{trip.pickup_address || "-"}</td>

                  <td>
                    {trip.estimated_arrival_minutes
                      ? `${trip.estimated_arrival_minutes} min`
                      : "-"}
                  </td>

                  <td>
                    {trip.created_at
                      ? new Date(trip.created_at).toLocaleString()
                      : "-"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <Layout>
      <div className="page">
        <h1>Patients</h1>

        <p>
          {isHospital
            ? "Page data loads like a deployed website. Only the live map updates every second."
            : "Admin can view all public patient profiles and patient history. Patient live location is hidden from admin."}
        </p>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="patients-tab-actions">
          <button
            type="button"
            className={activeTab === "profiles" ? "live-btn" : "secondary-btn"}
            onClick={() => setActiveTab("profiles")}
          >
            Patient Profiles
          </button>

          <button
            type="button"
            className={activeTab === "history" ? "live-btn" : "secondary-btn"}
            onClick={() => setActiveTab("history")}
          >
            Patients History
          </button>
        </div>

        {activeTab === "profiles" && renderPatientProfiles()}
        {activeTab === "history" && renderPatientHistory()}
      </div>
    </Layout>
  );
}

export default HospitalPatients;
