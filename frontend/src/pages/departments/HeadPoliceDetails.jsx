import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../../components/Layout";
import api from "../../api/axios";

function HeadPoliceDetails() {
  const { headId } = useParams();
  const navigate = useNavigate();

  const [head, setHead] = useState(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const formatDateTime = (value) => {
    if (!value) return "-";
    return new Date(value).toLocaleString();
  };

  const formatDateOnly = (value) => {
    if (!value) return "";

    const date = new Date(value);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  const formatSeconds = (seconds) => {
    const total = Number(seconds || 0);

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
    if (minutes > 0) return `${minutes}m ${secs}s`;
    return `${secs}s`;
  };

  const fetchHeadDetails = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get(`/users/${headId}/head-police-details/`);
      setHead(response.data);
      setSelectedDate("");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to load Head of Police details."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHeadDetails();
  }, [headId]);

  const dailyActivities = normalizeList(head?.daily_activities);
  const recentActivityLogs = normalizeList(head?.recent_activity_logs);
  const createdPoliceStaff = normalizeList(head?.created_police_staff);
  const createdSignals = normalizeList(head?.created_signals);

  const selectedDayActivity =
    dailyActivities.find((item) => item.activity_date === selectedDate) || null;

  const selectedDayLogs =
    recentActivityLogs.filter(
      (log) => formatDateOnly(log.created_at) === selectedDate
    ) || [];

  const selectedDayPoliceStaff =
    createdPoliceStaff.filter(
      (police) => formatDateOnly(police.created_at) === selectedDate
    ) || [];

  const selectedDaySignals =
    createdSignals.filter(
      (signal) => formatDateOnly(signal.created_at) === selectedDate
    ) || [];

  if (loading) {
    return (
      <Layout>
        <div className="page">
          <div className="table-card">
            <p>Loading Head of Police details...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="page">
          <div className="error-box">{error}</div>

          <button
            type="button"
            className="secondary-btn"
            onClick={() => navigate("/departments/head-police")}
          >
            Back
          </button>
        </div>
      </Layout>
    );
  }

  if (!head) {
    return (
      <Layout>
        <div className="page">
          <div className="table-card">
            <p>No details found.</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>
              {head.employee_code} - {head.full_name || "-"}
            </h1>
            <p>Complete Admin monitoring profile for Head of Police.</p>
          </div>

          <div className="bulk-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/departments/head-police")}
            >
              Back
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={fetchHeadDetails}
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="dashboard-grid">
          <div className="stat-card">
            <span>Police Staff Created</span>
            <b>{head.created_police_count || createdPoliceStaff.length || 0}</b>
          </div>

          <div className="stat-card">
            <span>Signals Created</span>
            <b>{head.created_signals_count || createdSignals.length || 0}</b>
          </div>

          <div className="stat-card">
            <span>Account Status</span>
            <b>{head.is_active ? "Active" : "Inactive"}</b>
          </div>
        </div>

        <div className="form-card">
          <h2>Profile Details</h2>

          <div className="profile-detail-box">
            <div className="profile-photo-box">
              {head.profile_picture_url ? (
                <img
                  src={head.profile_picture_url}
                  alt={head.full_name || head.employee_code || "Head of Police"}
                  className="profile-large-photo"
                />
              ) : (
                <div className="profile-large-photo empty-avatar">
                  {(head.full_name || head.employee_code || "P")
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}
            </div>

            <div className="details-grid">
              <div>
                <label>Login ID / Employee ID</label>
                <p>{head.employee_code || "-"}</p>
              </div>

              <div>
                <label>Full Name</label>
                <p>{head.full_name || "-"}</p>
              </div>

              <div>
                <label>Role</label>
                <p>{head.role || "-"}</p>
              </div>

              <div>
                <label>Email</label>
                <p>{head.email || "-"}</p>
              </div>

              <div>
                <label>Phone</label>
                <p>{head.phone || "-"}</p>
              </div>

              <div>
                <label>Active</label>
                <p>{head.is_active ? "Yes" : "No"}</p>
              </div>

              <div>
                <label>Last Seen</label>
                <p>{formatDateTime(head.last_seen_at)}</p>
              </div>

              <div>
                <label>Created At</label>
                <p>{formatDateTime(head.created_at)}</p>
              </div>

              <div>
                <label>Updated At</label>
                <p>{formatDateTime(head.updated_at)}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="form-card day-filter-card">
          <div>
            <h2>Day by Day Activity</h2>
            <p>Select one day to see only that day's activity.</p>
          </div>

          <div className="day-selector-row">
            <label>Select Date</label>

            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            >
              <option value="">None - Select Date</option>

              {dailyActivities.map((item) => (
                <option
                  key={item.id || item.activity_date}
                  value={item.activity_date}
                >
                  {item.activity_date}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedDate && (
          <>
            <div className="dashboard-grid">
              <div className="stat-card">
                <span>Selected Day</span>
                <b>{selectedDate}</b>
              </div>

              <div className="stat-card">
                <span>Time Spent That Day</span>
                <b>{formatSeconds(selectedDayActivity?.total_time_seconds)}</b>
              </div>

              <div className="stat-card">
                <span>Page Visits That Day</span>
                <b>{selectedDayActivity?.page_visit_count || 0}</b>
              </div>

              <div className="stat-card">
                <span>Actions That Day</span>
                <b>{selectedDayActivity?.action_count || 0}</b>
              </div>

              <div className="stat-card">
                <span>Police Created That Day</span>
                <b>
                  {selectedDayActivity?.police_created_count ||
                    selectedDayPoliceStaff.length ||
                    0}
                </b>
              </div>

              <div className="stat-card">
                <span>Signals Created That Day</span>
                <b>
                  {selectedDayActivity?.signals_created_count ||
                    selectedDaySignals.length ||
                    0}
                </b>
              </div>

              <div className="stat-card">
                <span>Most Visited Page That Day</span>
                <b>{selectedDayActivity?.most_visited_page || "Not tracked"}</b>
              </div>

              <div className="stat-card">
                <span>Last Active That Day</span>
                <b>{formatDateTime(selectedDayActivity?.last_active_at)}</b>
              </div>
            </div>

            <div className="table-card">
              <h2>Activity Summary for {selectedDate}</h2>

              {!selectedDayActivity ? (
                <p className="empty-cell">No activity found for this date.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Total Time</th>
                      <th>Page Visits</th>
                      <th>Actions</th>
                      <th>Police Created</th>
                      <th>Signals Created</th>
                      <th>Most Visited Page</th>
                      <th>Last Active</th>
                    </tr>
                  </thead>

                  <tbody>
                    <tr>
                      <td>{selectedDayActivity.activity_date}</td>
                      <td>{formatSeconds(selectedDayActivity.total_time_seconds)}</td>
                      <td>{selectedDayActivity.page_visit_count}</td>
                      <td>{selectedDayActivity.action_count}</td>
                      <td>
                        {selectedDayActivity.police_created_count ||
                          selectedDayPoliceStaff.length ||
                          0}
                      </td>
                      <td>
                        {selectedDayActivity.signals_created_count ||
                          selectedDaySignals.length ||
                          0}
                      </td>
                      <td>{selectedDayActivity.most_visited_page || "-"}</td>
                      <td>{formatDateTime(selectedDayActivity.last_active_at)}</td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            <div className="table-card">
              <h2>Police Staff Created on {selectedDate}</h2>

              <table>
                <thead>
                  <tr>
                    <th>Police ID</th>
                    <th>Name</th>
                    <th>Login ID / Employee ID</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Duty</th>
                    <th>Created</th>
                  </tr>
                </thead>

                <tbody>
                  {selectedDayPoliceStaff.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="empty-cell">
                        No police staff created on this date.
                      </td>
                    </tr>
                  ) : (
                    selectedDayPoliceStaff.map((police) => (
                      <tr key={police.id}>
                        <td>{police.employee_code || police.id}</td>
                        <td>{police.full_name || "-"}</td>
                        <td>{police.employee_code || "-"}</td>
                        <td>{police.phone || "-"}</td>
                        <td>{police.email || "-"}</td>
                        <td>
                          {police.police_is_on_duty ||
                          police.police_profile?.police_is_on_duty
                            ? "On Duty"
                            : "Off Duty"}
                        </td>
                        <td>{formatDateTime(police.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="table-card">
              <h2>Traffic Signals Created on {selectedDate}</h2>

              <table>
                <thead>
                  <tr>
                    <th>Signal</th>
                    <th>Road</th>
                    <th>Assigned Police</th>
                    <th>Mode</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>

                <tbody>
                  {selectedDaySignals.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="empty-cell">
                        No traffic signals created on this date.
                      </td>
                    </tr>
                  ) : (
                    selectedDaySignals.map((signal) => (
                      <tr key={signal.id}>
                        <td>{signal.junction_name || "-"}</td>
                        <td>{signal.road_label || "-"}</td>
                        <td>
                          {signal.police_name ||
                            signal.police_employee_code ||
                            signal.assigned_police_employee_code ||
                            "-"}
                        </td>
                        <td>{signal.control_mode || "-"}</td>
                        <td>{signal.is_active ? "Active" : "Inactive"}</td>
                        <td>{formatDateTime(signal.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="table-card">
              <h2>Actions on {selectedDate}</h2>

              <table className="activity-actions-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Action</th>
                    <th>Page</th>
                    <th>Details</th>
                    <th>Time Spent</th>
                  </tr>
                </thead>

                <tbody>
                  {selectedDayLogs.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="empty-cell">
                        No actions tracked for this date.
                      </td>
                    </tr>
                  ) : (
                    selectedDayLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{formatDateTime(log.created_at)}</td>
                        <td>{log.action_type}</td>
                        <td>{log.page_name || log.page_path || "-"}</td>
                        <td>{log.action_label || log.object_label || "-"}</td>
                        <td>{formatSeconds(log.time_spent_seconds)}</td>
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

export default HeadPoliceDetails;