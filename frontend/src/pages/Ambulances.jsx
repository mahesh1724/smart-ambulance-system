import useActivityTracker from "../hooks/useActivityTracker";
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function Ambulances() {
  const storedUser = JSON.parse(localStorage.getItem("user"));
  const role = storedUser?.is_superuser ? "admin" : storedUser?.role;
  const isHeadAmbulances = role === "head_ambulances";

  const [drivers, setDrivers] = useState([]);
  const [bulkFile, setBulkFile] = useState(null);
useActivityTracker("Creation", "/ambulances");
  const [formData, setFormData] = useState({
    password: "User@12345",
    full_name: "",
    email: "",
    phone: "",

    aadhaar_number: "",
    address: "",
    pan_card_number: "",
    native_location: "",

    ambulance_vehicle_number: "",
    ambulance_type: "BLS",
    ambulance_device_id: "",
  });

  const [loading, setLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [bulkResult, setBulkResult] = useState(null);

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const getErrorMessage = (err, fallback) => {
    return (
      err.response?.data?.detail ||
      JSON.stringify(err.response?.data) ||
      fallback
    );
  };

  const fetchDrivers = async () => {
    try {
      const response = await api.get("/users/?role=driver");
      setDrivers(normalizeList(response.data));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load drivers."));
    }
  };

  const loadPageData = async () => {
    setPageLoading(true);
    setMessage("");
    setError("");
    setBulkResult(null);

    await fetchDrivers();

    setPageLoading(false);
  };

  useEffect(() => {
    loadPageData();
  }, []);

  const handleChange = (e) => {
    setFormData((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  const resetForm = () => {
    setFormData({
      password: "User@12345",
      full_name: "",
      email: "",
      phone: "",

      aadhaar_number: "",
      address: "",
      pan_card_number: "",
      native_location: "",

      ambulance_vehicle_number: "",
      ambulance_type: "BLS",
      ambulance_device_id: "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");
    setBulkResult(null);

    const payload = {
      password: formData.password,
      full_name: formData.full_name,
      email: formData.email || null,
      phone: formData.phone,
      role: "driver",
      is_active: true,

      aadhaar_number: formData.aadhaar_number,
      address: formData.address,
      pan_card_number: formData.pan_card_number,
      native_location: formData.native_location,

      ambulance_vehicle_number: formData.ambulance_vehicle_number,
      ambulance_type: formData.ambulance_type,
      ambulance_device_id: formData.ambulance_device_id || null,
    };

    try {
      await api.post("/users/", payload);

      setMessage("Driver and ambulance created successfully. Login ID / Employee ID generated automatically.");
      resetForm();
      await fetchDrivers();
    } catch (err) {
      setError(
        getErrorMessage(err, "Failed to create driver with ambulance.")
      );
    } finally {
      setLoading(false);
    }
  };

  const downloadTemplate = async () => {
    setMessage("");
    setError("");
    setBulkResult(null);

    try {
      const response = await api.get("/users/bulk-template/?role=driver", {
        responseType: "blob",
      });

      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");

      link.href = blobUrl;
      link.setAttribute("download", "driver_upload_template.xlsx");

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(blobUrl);

      setMessage("Driver bulk upload template downloaded successfully.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to download template."));
    }
  };

  const handleBulkUpload = async (e) => {
    e.preventDefault();

    if (!bulkFile) {
      setError("Please select an Excel file before uploading.");
      return;
    }

    setBulkLoading(true);
    setMessage("");
    setError("");
    setBulkResult(null);

    const uploadData = new FormData();
    uploadData.append("file", bulkFile);

    try {
      const response = await api.post(
        "/users/bulk-upload/?role=driver",
        uploadData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setBulkResult(response.data);
      setMessage("Bulk upload completed.");
      setBulkFile(null);
      await fetchDrivers();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to upload bulk driver file."));
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>{isHeadAmbulances ? "Creation" : "Driver & Ambulance Creation"}</h1>
            <p>
              Create ambulance drivers together with their assigned ambulance
              details.
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={loadPageData}
          >
            Refresh
          </button>
        </div>

        {pageLoading ? (
          <div className="table-card">
            <p>Loading creation page...</p>
          </div>
        ) : (
          <>
            {message && <div className="success-box">{message}</div>}
            {error && <div className="error-box">{error}</div>}

            <div className="form-card">
              <h2>Create Driver with Ambulance</h2>

              <form onSubmit={handleSubmit} className="data-form">
                <div className="full-width">
                  <h3>Driver Details</h3>
                </div>

                <div>
                  <label>Full Name</label>
                  <input
                    type="text"
                    name="full_name"
                    value={formData.full_name}
                    onChange={handleChange}
                    placeholder="Ravi Kumar"
                    required
                  />
                </div>

                <div>
  <label>Login ID / Employee ID</label>
  <input
    type="text"
    value="Auto-generated after creation"
    disabled
  />
</div>

                <div>
                  <label>Password</label>
                  <input
                    type="text"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="User@12345"
                    required
                  />
                </div>

                <div>
                  <label>Phone</label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="9876543210"
                    required
                  />
                </div>

                <div>
                  <label>Email</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="driver@gmail.com"
                  />
                </div>

                <div>
                  <label>Aadhaar Number</label>
                  <input
                    type="text"
                    name="aadhaar_number"
                    value={formData.aadhaar_number}
                    onChange={handleChange}
                    placeholder="123412341234"
                    required
                  />
                </div>

                <div>
                  <label>PAN Card Number</label>
                  <input
                    type="text"
                    name="pan_card_number"
                    value={formData.pan_card_number}
                    onChange={handleChange}
                    placeholder="ABCDE1234F"
                    required
                  />
                </div>

                <div>
                  <label>Native Location</label>
                  <input
                    type="text"
                    name="native_location"
                    value={formData.native_location}
                    onChange={handleChange}
                    placeholder="Guntur"
                    required
                  />
                </div>

                <div className="full-width">
                  <label>Address</label>
                  <textarea
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="Driver full address..."
                    required
                  />
                </div>

                <div className="full-width">
                  <h3>Ambulance Details</h3>
                </div>

                <div>
                  <label>Ambulance Vehicle Number</label>
                  <input
                    type="text"
                    name="ambulance_vehicle_number"
                    value={formData.ambulance_vehicle_number}
                    onChange={handleChange}
                    placeholder="AP16AB1234"
                    required
                  />
                </div>

                <div>
                  <label>Ambulance Device ID</label>
                  <input
                    type="text"
                    name="ambulance_device_id"
                    value={formData.ambulance_device_id}
                    onChange={handleChange}
                    placeholder="AMB001"
                  />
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

                <div className="full-width form-actions">
                  <button type="submit" disabled={loading}>
                    {loading ? "Creating..." : "Create Driver with Ambulance"}
                  </button>

                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={resetForm}
                    disabled={loading}
                  >
                    Clear Form
                  </button>
                </div>
              </form>
            </div>

            <div className="form-card">
              <h2>Bulk Upload Drivers with Ambulances</h2>
              <p>
                Download the Excel template, fill driver and ambulance details,
                then upload the file.
              </p>

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={downloadTemplate}
                >
                  Download Driver Template
                </button>
              </div>

              <form onSubmit={handleBulkUpload} className="data-form">
                <div className="full-width">
                  <label>Upload Excel File</label>
                  <input
                    type="file"
                    accept=".xlsx,.xlsm"
                    onChange={(e) => setBulkFile(e.target.files[0] || null)}
                  />
                </div>

                <div className="full-width form-actions">
                  <button type="submit" disabled={bulkLoading}>
                    {bulkLoading ? "Uploading..." : "Upload Bulk Drivers"}
                  </button>
                </div>
              </form>

              {bulkResult && (
                <div className="table-card">
                  <h3>Bulk Upload Result</h3>

                  <p>Created Count: {bulkResult.created_count}</p>
                  <p>Error Count: {bulkResult.error_count}</p>

                  {bulkResult.created_users?.length > 0 && (
                    <>
                      <h4>Created Users</h4>
                      <table>
                        <thead>
                          <tr>
                            <th>Row</th>
                            <th>Login ID / Employee ID</th>
                            <th>Full Name</th>
                            <th>Role</th>
                            <th>Phone</th>
                          </tr>
                        </thead>

                        <tbody>
                          {bulkResult.created_users.map((item, index) => (
                            <tr key={`${item.employee_code || item.row}-${index}`}>
                              <td>{item.row}</td>
                              <td>{item.employee_code || "-"}</td>
                              <td>{item.full_name}</td>
                              <td>{item.role}</td>
                              <td>{item.phone || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}

                  {bulkResult.errors?.length > 0 && (
                    <>
                      <h4>Errors</h4>
                      <table>
                        <thead>
                          <tr>
                            <th>Row</th>
                            <th>Login ID / Employee ID</th>
                            <th>Error</th>
                          </tr>
                        </thead>

                        <tbody>
                          {bulkResult.errors.map((item, index) => (
                            <tr key={`${item.employee_code || item.row}-${index}`}>
  <td>{item.row}</td>
  <td>{item.employee_code || "-"}</td>
                              <td>{JSON.stringify(item.error)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="table-card">
              <div className="dashboard-table-header">
                <div>
                  <h2>Recently Created Drivers</h2>
                  <p>Total Drivers: {drivers.length}</p>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Login ID / Employee ID</th>
<th>Driver Name</th>
<th>Phone</th>
                    <th>Email</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {drivers.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="empty-cell">
                        No drivers found.
                      </td>
                    </tr>
                  ) : (
                    drivers.map((driver) => (
                      <tr key={driver.id}>
                        <td>{driver.employee_code || "-"}</td>
                        <td>{driver.full_name || "-"}</td>
                        
                        <td>{driver.phone || "-"}</td>
                        <td>{driver.email || "-"}</td>
                        <td>
                          <span
                            className={`status-badge ${
                              driver.is_active ? "active" : "inactive"
                            }`}
                          >
                            {driver.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}

export default Ambulances;