import { useEffect, useRef, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function TrafficSignals() {
  const bulkUploadInputRef = useRef(null);

  const loggedUser = JSON.parse(localStorage.getItem("user"));
  const role = loggedUser?.is_superuser ? "admin" : loggedUser?.role;
  const isHeadPolice = role === "head_police";

  const pageTitle = isHeadPolice ? "Creation" : "Traffic Signal Management";
  const pageDescription = isHeadPolice
    ? "Create, update, assign, upload, and manage traffic signal junctions under police operations."
    : "Add, edit, delete, bulk upload, export, and assign junctions to traffic police users.";

  const [signals, setSignals] = useState([]);
  const [users, setUsers] = useState([]);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    junction_name: "",
    road_label: "",
    lat: "",
    lng: "",
    police_user: "",
    control_mode: "manual",
    controller_endpoint: "",
    is_active: true,
  });

  const [bulkUploadFile, setBulkUploadFile] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [searchText, setSearchText] = useState("");

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const getPoliceDisplayName = (user) => {
    return user.full_name || user.employee_code || "Police User";
  };

  const getPoliceLoginId = (user) => {
    return user.employee_code || user.police_code || user.user_code || "-";
  };

  const getSignalPoliceLoginId = (signal) => {
    return (
      signal.police_employee_code ||
      signal.assigned_police_employee_code ||
      signal.police_code ||
      signal.user_code ||
      "-"
    );
  };

  const fetchSignals = async () => {
    setError("");

    try {
      const response = await api.get("/signals/");
      setSignals(normalizeList(response.data));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to load traffic signals."
      );
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await api.get("/users/");
      setUsers(normalizeList(response.data));
    } catch (err) {
      setUsers([]);
    }
  };

  useEffect(() => {
    fetchSignals();
    fetchUsers();
  }, []);

  const policeUsers = users.filter(
    (user) => user.role === "police" && user.is_active
  );

  const filteredSignals = signals.filter((signal) => {
    const text = `
      ${signal.junction_name || ""}
      ${signal.road_label || ""}
      ${signal.lat || ""}
      ${signal.lng || ""}
      ${signal.police_name || ""}
      ${signal.police_employee_code || ""}
      ${signal.assigned_police_employee_code || ""}
      ${signal.police_code || ""}
      ${signal.control_mode || ""}
      ${signal.is_active ? "active" : "inactive"}
    `.toLowerCase();

    return text.includes(searchText.toLowerCase());
  });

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
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to download file."
      );
    }
  };

  const downloadSignalTemplate = () => {
    downloadBlobFile(
      "/signals/bulk-template/",
      "traffic_signal_upload_template.xlsx"
    );
  };

  const exportSignals = () => {
    downloadBlobFile("/signals/export/", "traffic_signals_export.xlsx");
  };

  const uploadSignalExcel = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setBulkResult(null);

    if (!bulkUploadFile) {
      setError("Please select a filled traffic signal Excel file first.");
      return;
    }

    const uploadData = new FormData();
    uploadData.append("file", bulkUploadFile);

    setBulkLoading(true);

    try {
      const response = await api.post("/signals/bulk-upload/", uploadData, {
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

      fetchSignals();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to upload traffic signal Excel file."
      );
    } finally {
      setBulkLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const resetForm = () => {
    setEditingId(null);

    setFormData({
      junction_name: "",
      road_label: "",
      lat: "",
      lng: "",
      police_user: "",
      control_mode: "manual",
      controller_endpoint: "",
      is_active: true,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    const payload = {
      junction_name: formData.junction_name,
      road_label: formData.road_label || "",
      lat: formData.lat,
      lng: formData.lng,
      police_user: formData.police_user || null,
      control_mode: formData.control_mode,
      controller_endpoint: formData.controller_endpoint || null,
      is_active: formData.is_active,
    };

    try {
      if (editingId) {
        await api.patch(`/signals/${editingId}/`, payload);
        setMessage("Traffic signal updated successfully.");
      } else {
        await api.post("/signals/", payload);
        setMessage("Traffic signal added successfully.");
      }

      resetForm();
      fetchSignals();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to save traffic signal."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (signal) => {
    setEditingId(signal.id);

    setFormData({
      junction_name: signal.junction_name || "",
      road_label: signal.road_label || "",
      lat: signal.lat || "",
      lng: signal.lng || "",
      police_user: signal.police_user || "",
      control_mode: signal.control_mode || "manual",
      controller_endpoint: signal.controller_endpoint || "",
      is_active: signal.is_active ?? true,
    });

    setMessage("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleDelete = async (signalId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this traffic signal?"
    );

    if (!confirmDelete) return;

    setMessage("");
    setError("");

    try {
      await api.delete(`/signals/${signalId}/`);
      setMessage("Traffic signal deleted successfully.");
      fetchSignals();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to delete traffic signal."
      );
    }
  };

  const openSignalInGoogleMaps = (signal) => {
    if (!signal.lat || !signal.lng) return;

    window.open(
      `https://www.google.com/maps?q=${signal.lat},${signal.lng}`,
      "_blank"
    );
  };

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>{pageTitle}</h1>
            <p>{pageDescription}</p>
          </div>

          <button type="button" className="secondary-btn" onClick={fetchSignals}>
            Refresh
          </button>
        </div>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="hospital-bulk-card">
          <div>
            <h2>Bulk Traffic Signal Upload</h2>
            <p>
              Download the Excel template, fill traffic signal details, then
              upload it to create many signals at once.
            </p>
          </div>

          <div className="hospital-bulk-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={downloadSignalTemplate}
            >
              Download Template
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={exportSignals}
            >
              Export Signals
            </button>
          </div>

          <form onSubmit={uploadSignalExcel} className="hospital-bulk-upload">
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

              {bulkResult.created_signals?.length > 0 && (
                <div className="bulk-result-section">
                  <h4>Created Traffic Signals</h4>

                  <ul>
                    {bulkResult.created_signals.map((item) => (
                      <li key={`${item.row}-${item.id}`}>
                        Row {item.row}: {item.junction_name} ({item.lat},{" "}
                        {item.lng})
                        {item.police_employee_code
                          ? ` - Police ID: ${item.police_employee_code}`
                          : ""}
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
                        Row {item.row}: {item.junction_name || "Unknown Signal"}{" "}
                        -{" "}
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
          <h2>{editingId ? "Edit Traffic Signal" : "Add Traffic Signal"}</h2>

          <form onSubmit={handleSubmit} className="data-form">
            <div>
              <label>Junction Name</label>
              <input
                type="text"
                name="junction_name"
                value={formData.junction_name}
                onChange={handleChange}
                placeholder="Benz Circle Junction"
                required
              />
            </div>

            <div>
              <label>Road Label</label>
              <input
                type="text"
                name="road_label"
                value={formData.road_label}
                onChange={handleChange}
                placeholder="MG Road / NH16"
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
                placeholder="16.506200"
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
                placeholder="80.648000"
                required
              />
            </div>

            <div>
              <label>Assign Police User</label>
              <select
                name="police_user"
                value={formData.police_user}
                onChange={handleChange}
              >
                <option value="">No Police Assigned</option>
                {policeUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {getPoliceDisplayName(user)} ({getPoliceLoginId(user)})
                  </option>
                ))}
              </select>
              {isHeadPolice && policeUsers.length === 0 && (
                <small className="helper-text">
                  Police assignment list is not available for this account. You
                  can still create the signal without assigning police.
                </small>
              )}
            </div>

            <div>
              <label>Control Mode</label>
              <select
                name="control_mode"
                value={formData.control_mode}
                onChange={handleChange}
              >
                <option value="manual">Manual</option>
                <option value="assisted">Assisted</option>
                <option value="automatic">Automatic</option>
              </select>
            </div>

            <div className="full-width">
              <label>Controller Endpoint</label>
              <input
                type="text"
                name="controller_endpoint"
                value={formData.controller_endpoint}
                onChange={handleChange}
                placeholder="Optional IoT/controller API endpoint"
              />
            </div>

            <div className="checkbox-row full-width">
              <input
                type="checkbox"
                name="is_active"
                checked={formData.is_active}
                onChange={handleChange}
              />
              <label>Signal is active</label>
            </div>

            <div className="full-width form-actions">
              <button type="submit" disabled={loading}>
                {loading
                  ? "Saving..."
                  : editingId
                  ? "Update Traffic Signal"
                  : "Add Traffic Signal"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={resetForm}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="table-card">
          <div className="dashboard-table-header">
            <div>
              <h2>Traffic Signal List</h2>
              <p>
                Total Signals: {signals.length} | Showing:{" "}
                {filteredSignals.length}
              </p>
            </div>

            <input
              type="text"
              className="search-input"
              placeholder="Search signal, road, police, mode..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>

          <table>
            <thead>
              <tr>
                <th>Junction Name</th>
                <th>Road Label</th>
                <th>Latitude</th>
                <th>Longitude</th>
                <th>Police</th>
                <th>Police Duty</th>
                <th>Control Mode</th>
                <th>Status</th>
                <th>Map</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredSignals.length === 0 ? (
                <tr>
                  <td colSpan="10" className="empty-cell">
                    No traffic signals found.
                  </td>
                </tr>
              ) : (
                filteredSignals.map((signal) => (
                  <tr key={signal.id}>
                    <td>{signal.junction_name}</td>
                    <td>{signal.road_label || "-"}</td>
                    <td>{signal.lat}</td>
                    <td>{signal.lng}</td>
                    <td>
                      {signal.police_name ? (
                        <>
                          {signal.police_name}
                          <small className="helper-text">
                            {getSignalPoliceLoginId(signal)}
                          </small>
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      {signal.police_user ? (
                        <span
                          className={
                            signal.police_is_on_duty ? "check-ok" : "check-bad"
                          }
                        >
                          {signal.police_is_on_duty ? "On Duty" : "Off Duty"}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <span className={`status-badge ${signal.control_mode}`}>
                        {signal.control_mode}
                      </span>
                    </td>
                    <td>{signal.is_active ? "Active" : "Inactive"}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => openSignalInGoogleMaps(signal)}
                      >
                        Open
                      </button>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          type="button"
                          className="edit-btn"
                          onClick={() => handleEdit(signal)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="danger-btn"
                          onClick={() => handleDelete(signal.id)}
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

export default TrafficSignals;