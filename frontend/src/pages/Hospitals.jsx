import { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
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

function MapClickPicker({ onPickLocation }) {
  useMapEvents({
    click(e) {
      onPickLocation(e.latlng.lat, e.latlng.lng);
    },
  });

  return null;
}

function MapFlyTo({ position }) {
  const map = useMap();

  useEffect(() => {
    if (position?.lat && position?.lng) {
      map.flyTo([Number(position.lat), Number(position.lng)], 16);
    }
  }, [position, map]);

  return null;
}

function Hospitals() {
  const defaultMapCenter = {
    lat: 16.5062,
    lng: 80.648,
  };

  const bulkUploadInputRef = useRef(null);

  const [hospitals, setHospitals] = useState([]);
  const [editingId, setEditingId] = useState(null);

  const [mapPosition, setMapPosition] = useState(defaultMapCenter);
  const [searchText, setSearchText] = useState("");
  const [mapSearching, setMapSearching] = useState(false);

  const [bulkUploadFile, setBulkUploadFile] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const [createdLoginDetails, setCreatedLoginDetails] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    address: "",
    contact_phone: "",
    emergency_contact_name: "",
    lat: "",
    lng: "",
    trauma_ready: false,
    emergency_beds_available: 0,
    status: "active",
    integration_mode: "dashboard",

    staff_username: "",
    staff_password: "User@12345",
    staff_full_name: "",
    staff_email: "",
    staff_phone: "",
  });

  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [credentialSending, setCredentialSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const cleanPhone = (value) => {
    return String(value || "").replace(/\D/g, "");
  };

  const fetchHospitals = async () => {
    try {
      const response = await api.get("/hospitals/");
      setHospitals(response.data);
    } catch (err) {
      setError("Failed to load hospitals.");
    }
  };

  useEffect(() => {
    fetchHospitals();
  }, []);

  const downloadBlobFile = async (endpoint, filename) => {
    setMessage("");
    setError("");

    try {
      const response = await api.get(endpoint, {
        responseType: "blob",
      });

      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");

      link.href = blobUrl;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(blobUrl);

      setMessage(`${filename} downloaded successfully.`);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to download file.");
      }
    }
  };

  const downloadHospitalTemplate = () => {
    downloadBlobFile(
      "/hospitals/bulk-template/",
      "hospital_with_staff_upload_template.xlsx"
    );
  };

  const exportHospitals = () => {
    downloadBlobFile("/hospitals/export/", "hospitals_export.xlsx");
  };

  const sendAllHospitalStaffCredentials = async () => {
    const confirmSend = window.confirm(
      "This will email login credentials to all hospital staff using the default password. Continue?"
    );

    if (!confirmSend) return;

    setMessage("");
    setError("");
    setCredentialSending(true);

    try {
      const response = await api.post(
        "/hospitals/send-staff-login-credentials/",
        {}
      );

      setMessage(
        `Credentials sent successfully. Sent: ${response.data.sent_count}, Failed: ${response.data.failed_count}`
      );
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to send hospital staff credentials.");
      }
    } finally {
      setCredentialSending(false);
    }
  };

  const uploadHospitalExcel = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setBulkResult(null);

    if (!bulkUploadFile) {
      setError("Please select a filled hospital Excel file first.");
      return;
    }

    const uploadData = new FormData();
    uploadData.append("file", bulkUploadFile);

    setBulkLoading(true);

    try {
      const response = await api.post("/hospitals/bulk-upload/", uploadData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setBulkResult(response.data);

      setMessage(
        `Bulk upload completed. Created: ${response.data.created_count}, Errors: ${response.data.error_count}`
      );

      setBulkUploadFile(null);

      if (bulkUploadInputRef.current) {
        bulkUploadInputRef.current.value = "";
      }

      fetchHospitals();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to upload hospital Excel file.");
      }
    } finally {
      setBulkLoading(false);
    }
  };

  const updateLocationFields = (lat, lng) => {
    const fixedLat = Number(lat).toFixed(6);
    const fixedLng = Number(lng).toFixed(6);

    setFormData((previous) => ({
      ...previous,
      lat: fixedLat,
      lng: fixedLng,
    }));

    setMapPosition({
      lat: fixedLat,
      lng: fixedLng,
    });
  };

  const handleMapPickLocation = (lat, lng) => {
    updateLocationFields(lat, lng);
    setMessage("Location selected from map. Latitude and longitude filled.");
    setError("");
  };

  const searchLocationOnMap = async () => {
    setMessage("");
    setError("");

    const queryParts = [];

    if (formData.name.trim()) {
      queryParts.push(formData.name.trim());
    }

    if (formData.address.trim()) {
      queryParts.push(formData.address.trim());
    }

    if (searchText.trim()) {
      queryParts.push(searchText.trim());
    }

    const finalQuery = queryParts.join(", ");

    if (!finalQuery) {
      setError("Enter hospital name, address, or search text first.");
      return;
    }

    setMapSearching(true);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          finalQuery
        )}&limit=1`
      );

      const data = await response.json();

      if (!data || data.length === 0) {
        setError(
          "No location found. Try adding city name or more address details."
        );
        return;
      }

      const result = data[0];

      updateLocationFields(result.lat, result.lon);

      setFormData((previous) => ({
        ...previous,
        address: previous.address || result.display_name || "",
      }));

      setMessage("Location found and latitude/longitude auto-filled.");
    } catch (err) {
      setError("Failed to search location on map.");
    } finally {
      setMapSearching(false);
    }
  };

  const getCurrentLocationForMap = () => {
    setMessage("");
    setError("");
    setLocationLoading(true);

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateLocationFields(
          position.coords.latitude,
          position.coords.longitude
        );

        setMessage("Current location selected.");
        setLocationLoading(false);
      },
      (locationError) => {
        if (locationError.code === 1) {
          setError("Location permission denied. Please allow location access.");
        } else if (locationError.code === 2) {
          setError("Location unavailable. Check GPS/internet.");
        } else if (locationError.code === 3) {
          setError("Location request timed out. Try again.");
        } else {
          setError("Failed to get current location.");
        }

        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const generateStaffUsername = () => {
    const hospitalName = formData.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");

    if (!hospitalName) {
      setError("Enter hospital name first to generate staff username.");
      return;
    }

    setFormData((previous) => ({
      ...previous,
      staff_username: `${hospitalName}_staff`,
    }));

    setError("");
    setMessage("Staff username generated from hospital name.");
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    let finalValue = type === "checkbox" ? checked : value;

    if (name === "contact_phone" || name === "staff_phone") {
      finalValue = cleanPhone(value);
    }

    setFormData((previous) => ({
      ...previous,
      [name]: finalValue,
    }));

    if (name === "lat" || name === "lng") {
      const nextLat = name === "lat" ? value : formData.lat;
      const nextLng = name === "lng" ? value : formData.lng;

      if (nextLat && nextLng) {
        setMapPosition({
          lat: nextLat,
          lng: nextLng,
        });
      }
    }
  };

  const resetForm = ({ keepCreatedLoginDetails = false } = {}) => {
    setEditingId(null);

    if (!keepCreatedLoginDetails) {
      setCreatedLoginDetails(null);
    }

    setFormData({
      name: "",
      address: "",
      contact_phone: "",
      emergency_contact_name: "",
      lat: "",
      lng: "",
      trauma_ready: false,
      emergency_beds_available: 0,
      status: "active",
      integration_mode: "dashboard",

      staff_username: "",
      staff_password: "User@12345",
      staff_full_name: "",
      staff_email: "",
      staff_phone: "",
    });

    setSearchText("");
    setMapPosition(defaultMapCenter);
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      return "Hospital name is required.";
    }

    if (!formData.contact_phone.trim()) {
      return "Hospital contact phone is required.";
    }

    if (!formData.address.trim()) {
      return "Hospital address is required.";
    }

    if (!formData.lat || !formData.lng) {
      return "Please select hospital location from map or search location.";
    }

    if (!editingId) {
      if (!formData.staff_full_name.trim()) {
        return "Hospital staff full name is required.";
      }

      if (!formData.staff_username.trim()) {
        return "Hospital staff username is required.";
      }

      if (!formData.staff_password.trim()) {
        return "Hospital staff password is required.";
      }

      if (!formData.staff_email.trim()) {
        return "Hospital staff email is required.";
      }

      if (!formData.staff_phone.trim()) {
        return "Hospital staff phone number is required.";
      }

      if (!/^\d{10}$/.test(formData.staff_phone)) {
        return "Hospital staff phone number must be exactly 10 digits.";
      }
    }

    return "";
  };

  const buildHospitalPayload = () => ({
    name: formData.name.trim(),
    address: formData.address.trim(),
    contact_phone: cleanPhone(formData.contact_phone),
    emergency_contact_name: formData.emergency_contact_name || "",
    lat: formData.lat,
    lng: formData.lng,
    trauma_ready: formData.trauma_ready,
    emergency_beds_available: Number(formData.emergency_beds_available),
    status: formData.status,
    integration_mode: formData.integration_mode,
  });

  const buildHospitalWithStaffPayload = () => ({
    hospital: buildHospitalPayload(),
    staff: {
      username: formData.staff_username.trim(),
      password: formData.staff_password,
      full_name: formData.staff_full_name.trim(),
      email: formData.staff_email.trim().toLowerCase(),
      phone: cleanPhone(formData.staff_phone),
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");
    setCreatedLoginDetails(null);

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      setLoading(false);
      return;
    }

    try {
      if (editingId) {
        const payload = buildHospitalPayload();

        await api.patch(`/hospitals/${editingId}/`, payload);
        setMessage("Hospital updated successfully.");
        resetForm();
      } else {
        const payload = buildHospitalWithStaffPayload();

        const response = await api.post("/hospitals/create-with-staff/", payload);

        const hospital = response.data.hospital;
        const staff = response.data.staff;
        const credentials = response.data.login_credentials;

        const loginDetails = {
          hospital_code: hospital?.hospital_code,
          hospital_name: hospital?.name,
          staff_employee_code: staff?.employee_code,
          staff_username: staff?.username,
          staff_full_name: staff?.full_name,
          staff_email: staff?.email,
          temporary_password:
            credentials?.password || credentials?.temporary_password,
        };

        setCreatedLoginDetails(loginDetails);

        setMessage(
          `Hospital and staff created successfully. Staff Employee ID: ${
            staff?.employee_code || "-"
          }`
        );

        resetForm({ keepCreatedLoginDetails: true });
      }

      fetchHospitals();
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to save hospital and staff.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (hospital) => {
    setEditingId(hospital.id);
    setCreatedLoginDetails(null);

    const lat = hospital.lat || "";
    const lng = hospital.lng || "";

    setFormData({
      name: hospital.name || "",
      address: hospital.address || "",
      contact_phone: hospital.contact_phone || "",
      emergency_contact_name: hospital.emergency_contact_name || "",
      lat,
      lng,
      trauma_ready: hospital.trauma_ready || false,
      emergency_beds_available: hospital.emergency_beds_available || 0,
      status: hospital.status || "active",
      integration_mode: hospital.integration_mode || "dashboard",

      staff_username: "",
      staff_password: "User@12345",
      staff_full_name: "",
      staff_email: "",
      staff_phone: "",
    });

    if (lat && lng) {
      setMapPosition({
        lat,
        lng,
      });
    }

    setSearchText("");
    setMessage("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleDelete = async (hospitalId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this hospital?"
    );

    if (!confirmDelete) return;

    setMessage("");
    setError("");

    try {
      await api.delete(`/hospitals/${hospitalId}/`);
      setMessage("Hospital deleted successfully.");
      fetchHospitals();
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to delete hospital.");
      }
    }
  };

  const openHospitalInGoogleMaps = (hospital) => {
    if (!hospital.lat || !hospital.lng) return;

    window.open(
      `https://www.google.com/maps?q=${hospital.lat},${hospital.lng}`,
      "_blank"
    );
  };

  return (
    <Layout>
      <div className="page">
        <h1>Hospital Management</h1>
        <p>
          Create hospital and hospital staff together from one form. Existing
          hospital records can still be edited normally.
        </p>

        <div className="hospital-bulk-card">
          <div>
            <h2>Bulk Hospital + Staff Upload</h2>
            <p>
              Download the Excel template, fill hospital and staff details, then
              upload it to create many hospitals with linked hospital staff
              accounts at once.
            </p>
            <p>
              <b>Note:</b> Hospital ID and Staff Employee ID are generated
              automatically.
            </p>
          </div>

          <div className="hospital-bulk-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={downloadHospitalTemplate}
            >
              Download Template
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={exportHospitals}
            >
              Export Hospitals
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={sendAllHospitalStaffCredentials}
              disabled={credentialSending}
            >
              {credentialSending
                ? "Sending Credentials..."
                : "Send Staff Login Credentials"}
            </button>
          </div>

          <form onSubmit={uploadHospitalExcel} className="hospital-bulk-upload">
            <input
              ref={bulkUploadInputRef}
              type="file"
              accept=".xlsx,.xlsm"
              onChange={(e) => setBulkUploadFile(e.target.files[0])}
            />

            <button type="submit" className="live-btn" disabled={bulkLoading}>
              {bulkLoading ? "Uploading..." : "Upload Filled Excel"}
            </button>
          </form>

          {bulkResult && (
            <div className="bulk-result-box">
              <h3>Bulk Upload Result</h3>

              <div className="bulk-result-summary">
                <span>Created: {bulkResult.created_count}</span>
                <span>Errors: {bulkResult.error_count}</span>
              </div>

              {bulkResult.created_items?.length > 0 && (
                <div className="bulk-result-section">
                  <h4>Created Hospitals + Staff</h4>

                  <ul>
                    {bulkResult.created_items.map((item) => (
                      <li key={`${item.row}-${item.hospital?.id}`}>
                        Row {item.row}:{" "}
                        {item.hospital?.hospital_code
                          ? `${item.hospital.hospital_code} - `
                          : ""}
                        {item.hospital?.name} | Staff:{" "}
                        {item.staff?.employee_code || "-"} -{" "}
                        {item.staff?.username || "-"} | Password:{" "}
                        {item.login_credentials?.password ||
                          item.login_credentials?.temporary_password ||
                          "-"}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {bulkResult.created_hospitals?.length > 0 && (
                <div className="bulk-result-section">
                  <h4>Created Hospitals</h4>

                  <ul>
                    {bulkResult.created_hospitals.map((item) => (
                      <li key={`${item.row}-${item.id}`}>
                        Row {item.row}:{" "}
                        {item.hospital_code ? `${item.hospital_code} - ` : ""}
                        {item.name} ({item.lat}, {item.lng})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {bulkResult.errors?.length > 0 && (
                <div className="bulk-result-section error-result-section">
                  <h4>Errors</h4>

                  <ul>
                    {bulkResult.errors.map((item, index) => (
                      <li key={`${item.row}-${index}`}>
                        Row {item.row}: {item.name || "Unknown"} -{" "}
                        {typeof item.error === "string"
                          ? item.error
                          : JSON.stringify(item.error)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="form-card">
          <h2>
            {editingId
              ? "Edit Hospital"
              : "Create Hospital + Hospital Staff"}
          </h2>

          <p>
            {editingId
              ? "Editing only updates hospital details. Staff accounts are managed separately after creation."
              : "This form creates the hospital and one linked hospital staff login account together."}
          </p>

          {message && <div className="success-box">{message}</div>}
          {error && <div className="error-box">{error}</div>}

          {createdLoginDetails && (
            <div className="success-box">
              <h3>Hospital + Staff Created</h3>
              <p>
                <b>Hospital:</b> {createdLoginDetails.hospital_code || "-"} -{" "}
                {createdLoginDetails.hospital_name || "-"}
              </p>
              <p>
                <b>Staff:</b> {createdLoginDetails.staff_full_name || "-"}
              </p>
              <p>
                <b>Employee ID:</b>{" "}
                {createdLoginDetails.staff_employee_code || "-"}
              </p>
              <p>
                <b>Username:</b> {createdLoginDetails.staff_username || "-"}
              </p>
              <p>
                <b>Email:</b> {createdLoginDetails.staff_email || "-"}
              </p>
              <p>
                <b>Password:</b>{" "}
                {createdLoginDetails.temporary_password || "-"}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="data-form">
            <div className="section-title full-width">Hospital Details</div>

            <div>
              <label>Hospital Name</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Government General Hospital"
                required
              />
            </div>

            <div>
              <label>Hospital Contact Phone</label>
              <input
                type="text"
                name="contact_phone"
                value={formData.contact_phone}
                onChange={handleChange}
                placeholder="9876543210"
                maxLength="10"
                required
              />
            </div>

            <div className="full-width">
              <label>Hospital Address</label>
              <textarea
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="Example: Government Hospital, Vijayawada, Andhra Pradesh"
                required
              />
            </div>

            <div className="full-width hospital-map-tools">
              <div>
                <label>Search Hospital / Area on Map</label>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Example: Manipal Hospital Vijayawada"
                />
              </div>

              <button
                type="button"
                className="live-btn"
                onClick={searchLocationOnMap}
                disabled={mapSearching}
              >
                {mapSearching ? "Searching..." : "Search on Map"}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={getCurrentLocationForMap}
                disabled={locationLoading}
              >
                {locationLoading ? "Getting..." : "Use Current Location"}
              </button>
            </div>

            <div className="full-width hospital-map-card">
              <div className="hospital-map-header">
                <div>
                  <h3>Pick Hospital Location</h3>
                  <p>
                    Search location or click directly on the map. Latitude and
                    longitude will auto-fill.
                  </p>
                </div>

                <div className="hospital-map-coordinates">
                  <span>Lat: {formData.lat || "-"}</span>
                  <span>Lng: {formData.lng || "-"}</span>
                </div>
              </div>

              <div className="hospital-map-wrapper">
                <MapContainer
                  center={[Number(mapPosition.lat), Number(mapPosition.lng)]}
                  zoom={13}
                  scrollWheelZoom={true}
                  className="hospital-picker-map"
                >
                  <TileLayer
                    attribution='&copy; OpenStreetMap contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />

                  <MapClickPicker onPickLocation={handleMapPickLocation} />
                  <MapFlyTo position={mapPosition} />

                  {formData.lat && formData.lng && (
                    <Marker
                      position={[Number(formData.lat), Number(formData.lng)]}
                    />
                  )}
                </MapContainer>
              </div>
            </div>

            <div>
              <label>Emergency Contact Name</label>
              <input
                type="text"
                name="emergency_contact_name"
                value={formData.emergency_contact_name}
                onChange={handleChange}
                placeholder="Dr. Kumar"
              />
            </div>

            <div>
              <label>Emergency Beds Available</label>
              <input
                type="number"
                name="emergency_beds_available"
                value={formData.emergency_beds_available}
                onChange={handleChange}
                min="0"
              />
            </div>

            <div>
              <label>Latitude</label>
              <input
                type="number"
                step="0.000001"
                name="lat"
                value={formData.lat}
                onChange={handleChange}
                placeholder="Auto-filled from map"
                required
              />
            </div>

            <div>
              <label>Longitude</label>
              <input
                type="number"
                step="0.000001"
                name="lng"
                value={formData.lng}
                onChange={handleChange}
                placeholder="Auto-filled from map"
                required
              />
            </div>

            <div>
              <label>Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
              >
                <option value="active">Active</option>
                <option value="full">Full</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div>
              <label>Integration Mode</label>
              <select
                name="integration_mode"
                value={formData.integration_mode}
                onChange={handleChange}
              >
                <option value="dashboard">Dashboard</option>
                <option value="webhook">Webhook</option>
                <option value="future_his">Future HIS</option>
              </select>
            </div>

            <div className="checkbox-row full-width">
              <input
                type="checkbox"
                name="trauma_ready"
                checked={formData.trauma_ready}
                onChange={handleChange}
              />
              <label>Trauma Ready Hospital</label>
            </div>

            {!editingId && (
              <>
                <div className="section-title full-width">
                  Hospital Staff Login Details
                </div>

                <div>
                  <label>Staff Full Name</label>
                  <input
                    type="text"
                    name="staff_full_name"
                    value={formData.staff_full_name}
                    onChange={handleChange}
                    placeholder="Ramesh Kumar"
                    required={!editingId}
                  />
                </div>

                <div>
                  <label>Staff Email</label>
                  <input
                    type="email"
                    name="staff_email"
                    value={formData.staff_email}
                    onChange={handleChange}
                    placeholder="hospitalstaff@gmail.com"
                    required={!editingId}
                  />
                </div>

                <div>
                  <label>Staff Phone</label>
                  <input
                    type="text"
                    name="staff_phone"
                    value={formData.staff_phone}
                    onChange={handleChange}
                    placeholder="9876543210"
                    maxLength="10"
                    required={!editingId}
                  />
                </div>

                <div>
                  <label>Staff Username</label>
                  <div className="inline-input-action">
                    <input
                      type="text"
                      name="staff_username"
                      value={formData.staff_username}
                      onChange={handleChange}
                      placeholder="citycare_staff"
                      required={!editingId}
                    />

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={generateStaffUsername}
                    >
                      Generate
                    </button>
                  </div>
                </div>

                <div>
                  <label>Password</label>
                  <input
                    type="text"
                    name="staff_password"
                    value={formData.staff_password}
                    onChange={handleChange}
                    placeholder="User@12345"
                    required={!editingId}
                  />
                </div>
              </>
            )}

            <div className="full-width form-actions">
              <button type="submit" disabled={loading}>
                {loading
                  ? "Saving..."
                  : editingId
                  ? "Update Hospital"
                  : "Create Hospital + Staff"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => resetForm()}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="table-card">
          <h2>Hospital List</h2>

          <table>
            <thead>
              <tr>
                <th>Hospital ID</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Beds</th>
                <th>Trauma Ready</th>
                <th>Status</th>
                <th>Latitude</th>
                <th>Longitude</th>
                <th>Map</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {hospitals.length === 0 ? (
                <tr>
                  <td colSpan="10" className="empty-cell">
                    No hospitals found.
                  </td>
                </tr>
              ) : (
                hospitals.map((hospital) => (
                  <tr key={hospital.id}>
                    <td>
                      <span className="status-badge info">
                        {hospital.hospital_code || "-"}
                      </span>
                    </td>
                    <td>{hospital.name}</td>
                    <td>{hospital.contact_phone}</td>
                    <td>{hospital.emergency_beds_available}</td>
                    <td>{hospital.trauma_ready ? "Yes" : "No"}</td>
                    <td>
                      <span className={`status-badge ${hospital.status}`}>
                        {hospital.status}
                      </span>
                    </td>
                    <td>{hospital.lat}</td>
                    <td>{hospital.lng}</td>
                    <td>
                      <button
                        className="secondary-btn"
                        onClick={() => openHospitalInGoogleMaps(hospital)}
                      >
                        Open
                      </button>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="edit-btn"
                          onClick={() => handleEdit(hospital)}
                        >
                          Edit
                        </button>

                        <button
                          className="danger-btn"
                          onClick={() => handleDelete(hospital.id)}
                        >
                          Delete
                        </button>
                      </div>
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

export default Hospitals;