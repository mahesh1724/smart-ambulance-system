import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../../components/Layout";
import api from "../../api/axios";

function HeadAmbulanceDetails() {
  const { headId } = useParams();
  const navigate = useNavigate();

  const [head, setHead] = useState(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const formatDateTime = (value) => {
    if (!value) return "-";
    return new Date(value).toLocaleString();
  };

  const formatDateOnly = (value) => {
    if (!value) return "";
    return new Date(value).toISOString().slice(0, 10);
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
      const response = await api.get(
        `/users/${headId}/head-ambulance-details/`
      );

      setHead(response.data);

      setSelectedDate("");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to load Head of Ambulances details."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHeadDetails();
  }, [headId]);

  const selectedDayActivity =
    head?.daily_activities?.find(
      (item) => item.activity_date === selectedDate
    ) || null;

  const selectedDayLogs =
    head?.recent_activity_logs?.filter(
      (log) => formatDateOnly(log.created_at) === selectedDate
    ) || [];

  if (loading) {
    return (
      <Layout>
        <div className="page">
          <div className="table-card">
            <p>Loading Head of Ambulances details...</p>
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
            onClick={() => navigate("/departments/head-ambulances")}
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
            <p>Complete Admin monitoring profile for Head of Ambulances.</p>
          </div>

          <div className="bulk-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/departments/head-ambulances")}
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
            <span>Drivers Created</span>
            <b>{head.created_drivers_count || 0}</b>
          </div>

          <div className="stat-card">
            <span>Total Time Spent</span>
            <b>{formatSeconds(head.total_time_spent_seconds)}</b>
          </div>

          <div className="stat-card">
            <span>Most Visited Page</span>
            <b>{head.most_visited_page || "Not tracked yet"}</b>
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
                  alt={head.full_name || head.employee_code || "Head of Ambulances"}
                  className="profile-large-photo"
                />
              ) : (
                <div className="profile-large-photo empty-avatar">
                  {(head.full_name || head.employee_code || "H")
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

  {head.daily_activities?.map((item) => (
    <option key={item.id} value={item.activity_date}>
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
        <span>Drivers Created That Day</span>
        <b>{selectedDayActivity?.drivers_created_count || 0}</b>
      </div>

      <div className="stat-card">
        <span>Bulk Uploads That Day</span>
        <b>{selectedDayActivity?.bulk_upload_count || 0}</b>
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
              <th>Drivers Created</th>
              <th>Bulk Uploads</th>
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
              <td>{selectedDayActivity.drivers_created_count}</td>
              <td>{selectedDayActivity.bulk_upload_count}</td>
              <td>{selectedDayActivity.most_visited_page || "-"}</td>
              <td>{formatDateTime(selectedDayActivity.last_active_at)}</td>
            </tr>
          </tbody>
        </table>
      )}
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

export default HeadAmbulanceDetails;