import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function Logs() {
  const [logs, setLogs] = useState([]);

  const [formData, setFormData] = useState({
    entity_type: "",
    entity_id: "",
    action: "",
    log_level: "info",
    details_json: "",
    ip_address: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchLogs = async () => {
    try {
      const response = await api.get("/logs/");
      setLogs(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load system logs.");
      }
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleChange = (e) => {
    setFormData((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    let parsedDetails = null;

    if (formData.details_json.trim() !== "") {
      try {
        parsedDetails = JSON.parse(formData.details_json);
      } catch (err) {
        setError("Details JSON is invalid. Example: {\"note\":\"test\"}");
        setLoading(false);
        return;
      }
    }

    const payload = {
      entity_type: formData.entity_type,
      entity_id: formData.entity_id || null,
      action: formData.action,
      log_level: formData.log_level,
      details_json: parsedDetails,
      ip_address: formData.ip_address || null,
    };

    try {
      await api.post("/logs/", payload);

      setMessage("System log created successfully.");

      setFormData({
        entity_type: "",
        entity_id: "",
        action: "",
        log_level: "info",
        details_json: "",
        ip_address: "",
      });

      fetchLogs();
    } catch (err) {
      if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to create system log.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="page">
        <h1>System Logs</h1>
        <p>View and create audit logs for system activities.</p>

        <div className="form-card">
          <h2>Create System Log</h2>

          {message && <div className="success-box">{message}</div>}
          {error && <div className="error-box">{error}</div>}

          <form onSubmit={handleSubmit} className="data-form">
            <div>
              <label>Entity Type</label>
              <input
                type="text"
                name="entity_type"
                value={formData.entity_type}
                onChange={handleChange}
                placeholder="trip, signal_alert, auth, ambulance"
                required
              />
            </div>

            <div>
              <label>Entity ID</label>
              <input
                type="text"
                name="entity_id"
                value={formData.entity_id}
                onChange={handleChange}
                placeholder="Optional UUID"
              />
            </div>

            <div>
              <label>Action</label>
              <input
                type="text"
                name="action"
                value={formData.action}
                onChange={handleChange}
                placeholder="created, updated, cleared, login"
                required
              />
            </div>

            <div>
              <label>Log Level</label>
              <select
                name="log_level"
                value={formData.log_level}
                onChange={handleChange}
              >
                <option value="info">Info</option>
                <option value="warn">Warning</option>
                <option value="error">Error</option>
                <option value="security">Security</option>
              </select>
            </div>

            <div>
              <label>IP Address</label>
              <input
                type="text"
                name="ip_address"
                value={formData.ip_address}
                onChange={handleChange}
                placeholder="127.0.0.1"
              />
            </div>

            <div className="full-width">
              <label>Details JSON</label>
              <textarea
                name="details_json"
                value={formData.details_json}
                onChange={handleChange}
                placeholder='Example: {"note":"Manual log from admin"}'
              />
            </div>

            <div className="full-width">
              <button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Create Log"}
              </button>
            </div>
          </form>
        </div>

        <div className="table-card">
          <h2>System Log List</h2>

          <table>
            <thead>
              <tr>
                <th>Entity Type</th>
                <th>Action</th>
                <th>Level</th>
                <th>Actor / Login ID</th>
                <th>IP Address</th>
                <th>Details</th>
                <th>Created At</th>
              </tr>
            </thead>

            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-cell">
                    No system logs found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.entity_type}</td>
                    <td>{log.action}</td>
                    <td>
                      <span className={`status-badge ${log.log_level}`}>
                        {log.log_level}
                      </span>
                    </td>
                    <td>{log.actor_name || log.actor_employee_code || "-"}</td>
                    <td>{log.ip_address || "-"}</td>
                    <td>
                      {log.details_json
                        ? JSON.stringify(log.details_json)
                        : "-"}
                    </td>
                    <td>{new Date(log.created_at).toLocaleString()}</td>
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

export default Logs;