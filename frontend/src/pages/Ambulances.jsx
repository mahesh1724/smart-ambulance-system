import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function Ambulances() {
  const [ambulances, setAmbulances] = useState([]);
  const [users, setUsers] = useState([]);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    vehicle_number: "",
    device_id: "",
    driver: "",
    ambulance_type: "BLS",
    status: "available",
    current_lat: "",
    current_lng: "",
    notes: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchAmbulances = async () => {
    try {
      const response = await api.get("/ambulances/");
      setAmbulances(response.data);
    } catch (err) {
      setError("Failed to load ambulances.");
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await api.get("/users/");
      setUsers(response.data);
    } catch (err) {
      setError("Failed to load users.");
    }
  };

  useEffect(() => {
    fetchAmbulances();
    fetchUsers();
  }, []);

  const driverUsers = users.filter(
    (user) => user.role === "driver" && user.is_active
  );

  const handleChange = (e) => {
    setFormData((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      vehicle_number: "",
      device_id: "",
      driver: "",
      ambulance_type: "BLS",
      status: "available",
      current_lat: "",
      current_lng: "",
      notes: "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    const payload = {
      vehicle_number: formData.vehicle_number,
      device_id: formData.device_id || null,
      driver: formData.driver || null,
      ambulance_type: formData.ambulance_type,
      status: formData.status,
      current_lat: formData.current_lat || null,
      current_lng: formData.current_lng || null,
      notes: formData.notes || "",
    };

    try {
      if (editingId) {
        await api.patch(`/ambulances/${editingId}/`, payload);
        setMessage("Ambulance updated successfully.");
      } else {
        await api.post("/ambulances/", payload);
        setMessage("Ambulance added successfully.");
      }

      resetForm();
      fetchAmbulances();
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to save ambulance.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (ambulance) => {
    setEditingId(ambulance.id);

    setFormData({
      vehicle_number: ambulance.vehicle_number || "",
      device_id: ambulance.device_id || "",
      driver: ambulance.driver || "",
      ambulance_type: ambulance.ambulance_type || "BLS",
      status: ambulance.status || "available",
      current_lat: ambulance.current_lat || "",
      current_lng: ambulance.current_lng || "",
      notes: ambulance.notes || "",
    });

    setMessage("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleDelete = async (ambulanceId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this ambulance?"
    );

    if (!confirmDelete) return;

    setMessage("");
    setError("");

    try {
      await api.delete(`/ambulances/${ambulanceId}/`);
      setMessage("Ambulance deleted successfully.");
      fetchAmbulances();
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to delete ambulance.");
      }
    }
  };

  return (
    <Layout>
      <div className="page">
        <h1>Ambulance Management</h1>
        <p>Add, edit, delete, and assign ambulance vehicles to driver users.</p>

        <div className="form-card">
          <h2>{editingId ? "Edit Ambulance" : "Add Ambulance"}</h2>

          {message && <div className="success-box">{message}</div>}
          {error && <div className="error-box">{error}</div>}

          <form onSubmit={handleSubmit} className="data-form">
            <div>
              <label>Vehicle Number</label>
              <input
                type="text"
                name="vehicle_number"
                value={formData.vehicle_number}
                onChange={handleChange}
                placeholder="AP16 AB 1234"
                required
              />
            </div>

            <div>
              <label>Device ID</label>
              <input
                type="text"
                name="device_id"
                value={formData.device_id}
                onChange={handleChange}
                placeholder="AMB-001"
              />
            </div>

            <div>
              <label>Assign Driver</label>
              <select
                name="driver"
                value={formData.driver}
                onChange={handleChange}
              >
                <option value="">No Driver Assigned</option>
                {driverUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.full_name || user.username} ({user.username})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>Ambulance Type</label>
              <select
                name="ambulance_type"
                value={formData.ambulance_type}
                onChange={handleChange}
              >
                <option value="ALS">ALS - Advanced Life Support</option>
                <option value="BLS">BLS - Basic Life Support</option>
                <option value="PTV">PTV - Patient Transport Vehicle</option>
              </select>
            </div>

            <div>
              <label>Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
              >
                <option value="available">Available</option>
                <option value="dispatched">Dispatched</option>
                <option value="maintenance">Maintenance</option>
                <option value="offline">Offline</option>
              </select>
            </div>

            <div>
              <label>Current Latitude</label>
              <input
                type="number"
                step="0.000001"
                name="current_lat"
                value={formData.current_lat}
                onChange={handleChange}
                placeholder="16.506200"
              />
            </div>

            <div>
              <label>Current Longitude</label>
              <input
                type="number"
                step="0.000001"
                name="current_lng"
                value={formData.current_lng}
                onChange={handleChange}
                placeholder="80.648000"
              />
            </div>

            <div className="full-width">
              <label>Notes</label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                placeholder="Any ambulance notes..."
              />
            </div>

            <div className="full-width form-actions">
              <button type="submit" disabled={loading}>
                {loading
                  ? "Saving..."
                  : editingId
                  ? "Update Ambulance"
                  : "Add Ambulance"}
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
          <h2>Ambulance List</h2>

          <table>
            <thead>
              <tr>
                <th>Vehicle Number</th>
                <th>Device ID</th>
                <th>Driver</th>
                <th>Type</th>
                <th>Status</th>
                <th>Latitude</th>
                <th>Longitude</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {ambulances.length === 0 ? (
                <tr>
                  <td colSpan="8" className="empty-cell">
                    No ambulances found.
                  </td>
                </tr>
              ) : (
                ambulances.map((ambulance) => (
                  <tr key={ambulance.id}>
                    <td>{ambulance.vehicle_number}</td>
                    <td>{ambulance.device_id || "-"}</td>
                    <td>{ambulance.driver_name || "-"}</td>
                    <td>{ambulance.ambulance_type}</td>
                    <td>
                      <span className={`status-badge ${ambulance.status}`}>
                        {ambulance.status}
                      </span>
                    </td>
                    <td>{ambulance.current_lat || "-"}</td>
                    <td>{ambulance.current_lng || "-"}</td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="edit-btn"
                          onClick={() => handleEdit(ambulance)}
                        >
                          Edit
                        </button>

                        <button
                          className="danger-btn"
                          onClick={() => handleDelete(ambulance.id)}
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

export default Ambulances;