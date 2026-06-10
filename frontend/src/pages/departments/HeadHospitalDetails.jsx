import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../../components/Layout";
import api from "../../api/axios";

function HeadHospitalDetails() {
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

  const getPersonName = (name, employeeCode) => {
  if (name) return name;
  if (employeeCode) return employeeCode;
  return "-";
};

  const fetchHeadDetails = async () => {
    setLoading(true);
    setError("");

    try {
      let response;

      try {
        response = await api.get(`/users/${headId}/head-hospital-details/`);
      } catch (firstError) {
        response = await api.get(`/users/${headId}/head-hospitals-details/`);
      }

      setHead(response.data);
      setSelectedDate("");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to load Head of Hospitals details."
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
  const createdHospitals = normalizeList(head?.created_hospitals);
  const createdStaff = normalizeList(head?.created_hospital_staff);
  const holdHistory = normalizeList(
    head?.hold_actions || head?.hospital_hold_history || head?.hold_history
  );

  const selectedDayActivity =
    dailyActivities.find((item) => item.activity_date === selectedDate) || null;

  const selectedDayLogs =
    recentActivityLogs.filter(
      (log) => formatDateOnly(log.created_at) === selectedDate
    ) || [];

  const selectedDayHospitals =
    createdHospitals.filter(
      (hospital) => formatDateOnly(hospital.created_at) === selectedDate
    ) || [];

  const selectedDayStaff =
    createdStaff.filter((staff) => formatDateOnly(staff.created_at) === selectedDate) || [];

  const selectedDayHoldHistory =
    holdHistory.filter((item) => formatDateOnly(item.created_at) === selectedDate) || [];

  if (loading) {
    return (
      <Layout>
        <div className="page">
          <div className="table-card">
            <p>Loading Head of Hospitals details...</p>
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
            onClick={() => navigate("/departments/head-hospitals")}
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
              <h1>
  {head.employee_code} - {head.full_name || "-"}
</h1>
            </h1>
            <p>Complete Admin monitoring profile for Head of Hospitals.</p>
          </div>

          <div className="bulk-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/departments/head-hospitals")}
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
            <span>Hospitals Created</span>
            <b>{head.created_hospitals_count || createdHospitals.length || 0}</b>
          </div>

          <div className="stat-card">
            <span>Hospital Staff Created</span>
            <b>{head.created_hospital_staff_count || createdStaff.length || 0}</b>
          </div>

          <div className="stat-card">
            <span>Hold Actions</span>
            <b>{head.hold_actions_count || head.hospital_hold_actions_count || holdHistory.length || 0}</b>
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
                  alt={head.full_name || head.employee_code || "Head of Hospitals"}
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

              {dailyActivities.map((item) => (
                <option key={item.id || item.activity_date} value={item.activity_date}>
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
                <span>Hospitals Created That Day</span>
                <b>
                  {selectedDayActivity?.hospitals_created_count ||
                    selectedDayHospitals.length ||
                    0}
                </b>
              </div>

              <div className="stat-card">
                <span>Staff Created That Day</span>
                <b>
                  {selectedDayActivity?.hospital_staff_created_count ||
                    selectedDayStaff.length ||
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
                      <th>Hospitals Created</th>
                      <th>Staff Created</th>
                      <th>Hold Actions</th>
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
                        {selectedDayActivity.hospitals_created_count ||
                          selectedDayHospitals.length ||
                          0}
                      </td>
                      <td>
                        {selectedDayActivity.hospital_staff_created_count ||
                          selectedDayStaff.length ||
                          0}
                      </td>
                      <td>
                        {selectedDayActivity.hospital_hold_actions_count ||
                          selectedDayHoldHistory.length ||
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
              <h2>Hospitals Created on {selectedDate}</h2>

              <table>
                <thead>
                  <tr>
                    <th>Hospital ID</th>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Emergency Beds</th>
                    <th>Trauma Ready</th>
                    <th>Created</th>
                  </tr>
                </thead>

                <tbody>
                  {selectedDayHospitals.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="empty-cell">
                        No hospitals created on this date.
                      </td>
                    </tr>
                  ) : (
                    selectedDayHospitals.map((hospital) => (
                      <tr key={hospital.id}>
                        <td>{hospital.hospital_code || hospital.id}</td>
                        <td>{hospital.name || "-"}</td>
                        <td>{hospital.status || "-"}</td>
                        <td>{hospital.emergency_beds_available ?? "-"}</td>
                        <td>{hospital.trauma_ready ? "Yes" : "No"}</td>
                        <td>{formatDateTime(hospital.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="table-card">
              <h2>Hospital Staff Created on {selectedDate}</h2>

              <table>
                <thead>
                  <tr>
                    <th>Staff ID</th>
                    <th>Name</th>
                    <th>Login ID / Employee ID</th>
                    <th>Linked Hospital</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Created</th>
                  </tr>
                </thead>

                <tbody>
                  {selectedDayStaff.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="empty-cell">
                        No hospital staff created on this date.
                      </td>
                    </tr>
                  ) : (
                    selectedDayStaff.map((staff) => (
                      <tr key={staff.id}>
                        <td>{staff.employee_code || staff.id}</td>
                        <td>{staff.full_name || "-"}</td>
                        <td>{staff.employee_code || "-"}</td>
                        <td>{staff.hospital_name || staff.hospital?.name || "-"}</td>
                        <td>{staff.phone || "-"}</td>
                        <td>{staff.email || "-"}</td>
                        <td>{formatDateTime(staff.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="table-card">
              <h2>Hospital Hold Actions on {selectedDate}</h2>
              <p>Hold and remove-hold actions done by this head.</p>

              <div className="head-hospital-table-wrap">
                <table className="head-hospital-monitor-table hold-actions-table">
                  <thead>
                    <tr>
                      <th>Date / Time</th>
                      <th>Hospital</th>
                      <th>Action</th>
                      <th>Reason</th>
                      <th>Done By</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedDayHoldHistory.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="empty-cell">
                          No hold actions found for this date.
                        </td>
                      </tr>
                    ) : (
                      selectedDayHoldHistory.map((item) => {
                        const actionLabel =
                          item.action === "put_on_hold"
                            ? "Put On Hold"
                            : item.action === "remove_hold"
                            ? "Remove Hold"
                            : item.action || "-";

                        return (
                          <tr key={item.id}>
                            <td>{formatDateTime(item.created_at)}</td>

                            <td>
                              {item.hospital_code
                                ? `${item.hospital_code} - ${
                                    item.hospital_name ||
                                    item.hospital?.name ||
                                    "Hospital"
                                  }`
                                : item.hospital_name || item.hospital?.name || "-"}
                            </td>

                            <td>
                              <span
                                className={`status-badge ${
                                  item.action === "put_on_hold"
                                    ? "on_hold"
                                    : "active"
                                }`}
                              >
                                {actionLabel}
                              </span>
                            </td>

                            <td>{item.reason || "-"}</td>

                            <td>
                              {getPersonName(
  item.created_by_name,
  item.created_by_employee_code
)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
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

export default HeadHospitalDetails;
