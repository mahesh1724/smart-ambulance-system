import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function Users() {
  const [users, setUsers] = useState([]);

  const [formData, setFormData] = useState({
    username: "",
    password: "",
    full_name: "",
    email: "",
    phone: "",
    role: "driver",
    linked_entity_id: "",
    is_active: true,
    is_staff: false,
    is_superuser: false,

    aadhaar_number: "",
    address: "",
    pan_card_number: "",
    native_location: "",

    ambulance_vehicle_number: "",
    ambulance_type: "BLS",
    ambulance_device_id: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [bulkRole, setBulkRole] = useState("driver");
  const [bulkExcelFile, setBulkExcelFile] = useState(null);
  const [bulkUploadResult, setBulkUploadResult] = useState(null);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkExporting, setBulkExporting] = useState(false);
  const [credentialSending, setCredentialSending] = useState(false);

  const roleUploadLabels = {
    all: "All Users",
    driver: "Ambulance Drivers",
    police: "Traffic Police",
    dispatcher: "Dispatchers",
    admin: "Admin Users",
  };

  const fetchUsers = async () => {
    try {
      const response = await api.get("/users/");
      setUsers(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load users.");
      }
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((previous) => {
      const updated = {
        ...previous,
        [name]: type === "checkbox" ? checked : value,
      };

      if (name === "role" && value !== "driver") {
        updated.aadhaar_number = "";
        updated.address = "";
        updated.pan_card_number = "";
        updated.native_location = "";
        updated.ambulance_vehicle_number = "";
        updated.ambulance_type = "BLS";
        updated.ambulance_device_id = "";
      }

      return updated;
    });
  };

  const resetForm = () => {
    setFormData({
      username: "",
      password: "",
      full_name: "",
      email: "",
      phone: "",
      role: "driver",
      linked_entity_id: "",
      is_active: true,
      is_staff: false,
      is_superuser: false,

      aadhaar_number: "",
      address: "",
      pan_card_number: "",
      native_location: "",

      ambulance_vehicle_number: "",
      ambulance_type: "BLS",
      ambulance_device_id: "",
    });
  };

  const buildPayload = () => {
    const payload = {
      username: formData.username,
      password: formData.password,
      full_name: formData.full_name,
      email: formData.email || null,
      phone: formData.phone || null,
      role: formData.role,
      linked_entity_id: formData.linked_entity_id || null,
      is_active: formData.is_active,
      is_staff: formData.is_staff,
      is_superuser: formData.is_superuser,
    };

    if (formData.role === "driver") {
      payload.aadhaar_number = formData.aadhaar_number;
      payload.address = formData.address;
      payload.pan_card_number = formData.pan_card_number.toUpperCase();
      payload.native_location = formData.native_location;
      payload.ambulance_vehicle_number =
        formData.ambulance_vehicle_number.toUpperCase();
      payload.ambulance_type = formData.ambulance_type;
      payload.ambulance_device_id = formData.ambulance_device_id || null;
    }

    return payload;
  };

  const validateFrontend = () => {
    if (!formData.username.trim()) return "Username is required.";
    if (!formData.password.trim()) return "Password is required.";
    if (!formData.full_name.trim()) return "Full name is required.";

    if (formData.role === "driver") {
      if (!formData.phone.trim()) return "Contact number is required for driver.";

      if (!/^\d{10}$/.test(formData.phone)) {
        return "Contact number must be exactly 10 digits.";
      }

      if (!formData.aadhaar_number.trim()) {
        return "Aadhaar number is required for driver.";
      }

      if (!/^\d{12}$/.test(formData.aadhaar_number)) {
        return "Aadhaar number must be exactly 12 digits.";
      }

      if (!formData.address.trim()) {
        return "Address is required for driver.";
      }

      if (!formData.pan_card_number.trim()) {
        return "PAN card number is required for driver.";
      }

      if (formData.pan_card_number.length !== 10) {
        return "PAN card number must be exactly 10 characters.";
      }

      if (!formData.native_location.trim()) {
        return "Native location is required for driver.";
      }

      if (!formData.ambulance_vehicle_number.trim()) {
        return "Ambulance vehicle number is required for driver.";
      }

      if (!formData.ambulance_type.trim()) {
        return "Ambulance type is required for driver.";
      }
    }

    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    const validationError = validateFrontend();

    if (validationError) {
      setError(validationError);
      setLoading(false);
      return;
    }

    try {
      const payload = buildPayload();

      const response = await api.post("/users/", payload);
      const createdUser = response.data;

      if (formData.role === "driver") {
        setMessage(
          `Driver created successfully. Employee ID: ${
            createdUser.employee_code || "-"
          }. Ambulance was automatically created and assigned.`
        );
      } else {
        setMessage(
          `User created successfully. Employee ID: ${
            createdUser.employee_code || "-"
          }.`
        );
      }

      resetForm();
      fetchUsers();
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to create user.");
      }
    } finally {
      setLoading(false);
    }
  };

  const downloadBulkTemplate = async () => {
    setMessage("");
    setError("");

    try {
      const response = await api.get(`/users/bulk-template/?role=${bulkRole}`, {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));

      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${bulkRole}_upload_template.xlsx`);

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);

      setMessage(`${roleUploadLabels[bulkRole]} Excel template downloaded.`);
    } catch (err) {
      setError("Failed to download Excel template.");
    }
  };

  const uploadBulkExcel = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setBulkUploadResult(null);

    if (!bulkExcelFile) {
      setError("Please select an Excel file first.");
      return;
    }

    const form = new FormData();
    form.append("file", bulkExcelFile);

    setBulkUploading(true);

    try {
      const response = await api.post(
        `/users/bulk-upload/?role=${bulkRole}`,
        form,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setBulkUploadResult(response.data);

      setMessage(
        `${roleUploadLabels[bulkRole]} upload completed. Created: ${response.data.created_count}, Errors: ${response.data.error_count}`
      );

      setBulkExcelFile(null);
      fetchUsers();
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to upload Excel file.");
      }
    } finally {
      setBulkUploading(false);
    }
  };

  const exportUsersByRole = async () => {
    setMessage("");
    setError("");

    const exportRole = bulkRole || "all";

    setBulkExporting(true);

    try {
      const response = await api.get(`/users/export/?role=${exportRole}`, {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));

      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${exportRole}_users_export.xlsx`);

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);

      setMessage(`${roleUploadLabels[exportRole]} exported successfully.`);
    } catch (err) {
      setError("Failed to export users.");
    } finally {
      setBulkExporting(false);
    }
  };


  const sendUserLoginCredentials = async (roles = null) => {
    const roleText = roles?.length ? roles.join(", ") : "all users";

    const confirmSend = window.confirm(
      `This will email login credentials to ${roleText} using the default password. Continue?`
    );

    if (!confirmSend) return;

    setMessage("");
    setError("");
    setCredentialSending(true);

    try {
      const payload = roles ? { roles } : {};

      const response = await api.post("/users/send-login-credentials/", payload);

      setMessage(
        `Credentials sent successfully. Sent: ${response.data.sent_count}, Failed: ${response.data.failed_count}`
      );
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to send login credentials.");
      }
    } finally {
      setCredentialSending(false);
    }
  };

  const deleteUser = async (userId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this user?"
    );

    if (!confirmDelete) return;

    setMessage("");
    setError("");

    try {
      await api.delete(`/users/${userId}/`);
      setMessage("User deleted successfully.");
      fetchUsers();
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to delete user.");
      }
    }
  };

  return (
    <Layout>
      <div className="page">
        <h1>Users Management</h1>
        <p>
          Create Admin, Dispatcher, Driver, and Traffic Police users. Hospital
          Staff is now created from the Hospitals page using the single
          Hospital + Staff form.
        </p>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="form-card bulk-upload-card">
          <div className="bulk-upload-header">
            <div>
              <h2>Bulk User Registration with Excel</h2>
              <p>
                Select a role, download the correct Excel format, fill multiple
                records, and upload it to create users in bulk.
              </p>
              <p>
                <b>Note:</b> Hospital Staff bulk creation is moved to the
                Hospitals module.
              </p>
            </div>

            <div className="bulk-role-pill">{roleUploadLabels[bulkRole]}</div>
          </div>

          <div className="bulk-upload-grid">
            <div>
              <label>Select Role</label>
              <select
                value={bulkRole}
                onChange={(e) => {
                  setBulkRole(e.target.value);
                  setBulkExcelFile(null);
                  setBulkUploadResult(null);
                }}
              >
                <option value="driver">Ambulance Drivers</option>
                <option value="police">Traffic Police</option>
                <option value="dispatcher">Dispatchers</option>
                <option value="admin">Admin Users</option>
              </select>
            </div>

            <div className="bulk-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={downloadBulkTemplate}
              >
                Download Format
              </button>

              <button
                type="button"
                className="export-btn"
                onClick={exportUsersByRole}
                disabled={bulkExporting}
              >
                {bulkExporting ? "Exporting..." : "Export Existing"}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => sendUserLoginCredentials()}
                disabled={credentialSending}
              >
                {credentialSending ? "Sending..." : "Send All Credentials"}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => sendUserLoginCredentials([bulkRole])}
                disabled={credentialSending}
              >
                {credentialSending
                  ? "Sending..."
                  : `Send ${roleUploadLabels[bulkRole]} Credentials`}
              </button>
            </div>
          </div>

          <form onSubmit={uploadBulkExcel} className="excel-upload-form">
            <input
              key={bulkRole}
              type="file"
              accept=".xlsx,.xlsm"
              onChange={(e) => setBulkExcelFile(e.target.files[0])}
            />

            <button type="submit" disabled={bulkUploading}>
              {bulkUploading
                ? "Uploading..."
                : `Upload ${roleUploadLabels[bulkRole]} Excel`}
            </button>
          </form>

          <div className="excel-help-box">
            <b>Selected Role:</b> {roleUploadLabels[bulkRole]}

            {bulkRole === "driver" && (
              <p>
                Driver Excel creates driver profile and automatically
                creates/assigns ambulance.
              </p>
            )}

            {bulkRole === "police" && (
              <p>
                Police Excel creates traffic police users. Assign police to
                traffic signals after upload.
              </p>
            )}

            {bulkRole === "dispatcher" && (
              <p>
                Dispatcher Excel creates dispatcher users for operations
                monitoring.
              </p>
            )}

            {bulkRole === "admin" && (
              <p>
                Admin Excel creates admin role users. For safety, bulk-created
                admin users are not superusers.
              </p>
            )}
          </div>

          {bulkUploadResult && (
            <div className="upload-result-box">
              <h3>Bulk Upload Result</h3>

              <div className="upload-result-summary">
                <div>
                  <span>Role</span>
                  <b>{bulkUploadResult.role}</b>
                </div>

                <div>
                  <span>Created</span>
                  <b>{bulkUploadResult.created_count}</b>
                </div>

                <div>
                  <span>Errors</span>
                  <b>{bulkUploadResult.error_count}</b>
                </div>
              </div>

              {bulkUploadResult.created_users?.length > 0 && (
                <div>
                  <h4>Created Users</h4>

                  <ul>
                    {bulkUploadResult.created_users.map((item, index) => (
                      <li key={index}>
                        Row {item.row}:{" "}
                        <b>{item.employee_code || "Employee ID pending"}</b> -{" "}
                        {item.full_name} ({item.username}) - {item.role}
                        {item.temporary_password && (
                          <>
                            {" "}
                            - Temporary Password:{" "}
                            <b>{item.temporary_password}</b>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {bulkUploadResult.errors?.length > 0 && (
                <div>
                  <h4>Error Details</h4>

                  <ul>
                    {bulkUploadResult.errors.map((item, index) => (
                      <li key={index}>
                        Row {item.row}: {JSON.stringify(item.error)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="form-card">
          <h2>Create User</h2>
          <p>
            Create only Admin, Dispatcher, Ambulance Driver, and Traffic Police
            from this page. Hospital Staff will be created with Hospital from
            the Hospitals page.
          </p>

          <form onSubmit={handleSubmit} className="data-form">
            <div>
              <label>Username</label>
              <input
                type="text"
                name="username"
                value={formData.username}
                onChange={handleChange}
                placeholder="driver1"
                required
              />
            </div>

            <div>
              <label>Password</label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="User@12345"
                required
              />
            </div>

            <div>
              <label>Full Name</label>
              <input
                type="text"
                name="full_name"
                value={formData.full_name}
                onChange={handleChange}
                placeholder="Driver Kumar"
                required
              />
            </div>

            <div>
              <label>Contact Number</label>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="9876543210"
                required={formData.role === "driver"}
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
              <label>Role</label>
              <select name="role" value={formData.role} onChange={handleChange}>
                <option value="admin">Admin</option>
                <option value="dispatcher">Dispatcher</option>
                <option value="driver">Ambulance Driver</option>
                <option value="police">Traffic Police</option>
              </select>
            </div>

            {formData.role === "driver" && (
              <>
                <div className="section-title full-width">
                  Driver Mandatory Details
                </div>

                <div>
                  <label>Aadhaar Number</label>
                  <input
                    type="text"
                    name="aadhaar_number"
                    value={formData.aadhaar_number}
                    onChange={handleChange}
                    placeholder="123412341234"
                    maxLength="12"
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
                    maxLength="10"
                    required
                  />
                </div>

                <div className="full-width">
                  <label>Address</label>
                  <textarea
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="Driver full address"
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

                <div className="section-title full-width">
                  Ambulance Details
                </div>

                <div>
                  <label>Ambulance Vehicle Number</label>
                  <input
                    type="text"
                    name="ambulance_vehicle_number"
                    value={formData.ambulance_vehicle_number}
                    onChange={handleChange}
                    placeholder="AP16 AB 1234"
                    required
                  />
                </div>

                <div>
                  <label>Ambulance Type</label>
                  <select
                    name="ambulance_type"
                    value={formData.ambulance_type}
                    onChange={handleChange}
                    required
                  >
                    <option value="ALS">ALS - Advanced Life Support</option>
                    <option value="BLS">BLS - Basic Life Support</option>
                    <option value="PTV">PTV - Patient Transport Vehicle</option>
                  </select>
                </div>

                <div>
                  <label>Ambulance Device ID</label>
                  <input
                    type="text"
                    name="ambulance_device_id"
                    value={formData.ambulance_device_id}
                    onChange={handleChange}
                    placeholder="Optional: AMB-001"
                  />
                </div>
              </>
            )}

            {formData.role !== "driver" && (
              <div className="full-width">
                <label>Linked Entity ID</label>
                <input
                  type="text"
                  name="linked_entity_id"
                  value={formData.linked_entity_id}
                  onChange={handleChange}
                  placeholder="Optional UUID"
                />
              </div>
            )}

            <div className="checkbox-row">
              <input
                type="checkbox"
                name="is_active"
                checked={formData.is_active}
                onChange={handleChange}
              />
              <label>Active User</label>
            </div>

            <div className="checkbox-row">
              <input
                type="checkbox"
                name="is_staff"
                checked={formData.is_staff}
                onChange={handleChange}
              />
              <label>Can access Django Admin</label>
            </div>

            <div className="checkbox-row">
              <input
                type="checkbox"
                name="is_superuser"
                checked={formData.is_superuser}
                onChange={handleChange}
              />
              <label>Superuser</label>
            </div>

            <div className="full-width">
              <button type="submit" disabled={loading}>
                {loading ? "Creating..." : "Create User"}
              </button>
            </div>
          </form>
        </div>

        <div className="table-card">
          <h2>User List</h2>

          <table>
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Username</th>
                <th>Full Name</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Driver Details</th>
                <th>Assigned Ambulance</th>
                <th>Linked Entity</th>
                <th>Active</th>
                <th>Staff</th>
                <th>Superuser</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan="12" className="empty-cell">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <span className="status-badge info">
                        {user.employee_code || "-"}
                      </span>
                    </td>

                    <td>{user.username}</td>
                    <td>{user.full_name || "-"}</td>
                    <td>{user.phone || "-"}</td>

                    <td>
                      <span className={`status-badge ${user.role}`}>
                        {user.role}
                      </span>
                    </td>

                    <td>
                      {user.driver_profile ? (
                        <div className="mini-details">
                          <div>
                            <b>Aadhaar:</b>{" "}
                            {user.driver_profile.aadhaar_number}
                          </div>
                          <div>
                            <b>PAN:</b> {user.driver_profile.pan_card_number}
                          </div>
                          <div>
                            <b>Native:</b>{" "}
                            {user.driver_profile.native_location}
                          </div>
                        </div>
                      ) : (
                        "-"
                      )}
                    </td>

                    <td>
                      {user.assigned_ambulance ? (
                        <div className="mini-details">
                          <div>
                            <b>{user.assigned_ambulance.vehicle_number}</b>
                          </div>
                          <div>{user.assigned_ambulance.ambulance_type}</div>
                          <div>{user.assigned_ambulance.status}</div>
                        </div>
                      ) : (
                        "-"
                      )}
                    </td>

                    <td>{user.linked_entity_id || "-"}</td>

                    <td>{user.is_active ? "Yes" : "No"}</td>
                    <td>{user.is_staff ? "Yes" : "No"}</td>
                    <td>{user.is_superuser ? "Yes" : "No"}</td>

                    <td>
                      {!user.is_superuser && (
                        <button
                          className="danger-btn"
                          onClick={() => deleteUser(user.id)}
                        >
                          Delete
                        </button>
                      )}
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

export default Users;