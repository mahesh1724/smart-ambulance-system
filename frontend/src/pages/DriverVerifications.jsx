import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function DriverVerifications() {
  const [drivers, setDrivers] = useState([]);
  const [statusFilter, setStatusFilter] = useState("submitted");
  const [remarks, setRemarks] = useState({});
  const [loading, setLoading] = useState(true);
  const [reviewLoadingId, setReviewLoadingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchDriverVerifications = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get(
        `/users/driver-verifications/?status=${statusFilter}`
      );

      setDrivers(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to load driver verification requests.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDriverVerifications();
  }, [statusFilter]);

  const updateRemarks = (driverId, value) => {
    setRemarks((previous) => ({
      ...previous,
      [driverId]: value,
    }));
  };

  const reviewFaceVideo = async (driverId, reviewStatus) => {
    setMessage("");
    setError("");
    setReviewLoadingId(driverId);

    const remarkText =
      remarks[driverId] ||
      (reviewStatus === "approved"
        ? "Face matched with driver profile."
        : "");

    if (reviewStatus === "rejected" && !remarkText.trim()) {
      setError("Remarks are required when rejecting a video.");
      setReviewLoadingId(null);
      return;
    }

    try {
      const response = await api.patch(
        `/users/${driverId}/review-face-video/`,
        {
          status: reviewStatus,
          remarks: remarkText,
        }
      );

      setMessage(response.data.message || "Review updated successfully.");

      setRemarks((previous) => ({
        ...previous,
        [driverId]: "",
      }));

      fetchDriverVerifications();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to update verification review.");
      }
    } finally {
      setReviewLoadingId(null);
    }
  };

  const getStatusLabel = (status) => {
    const labels = {
      not_submitted: "Not Submitted",
      submitted: "Submitted",
      approved: "Approved",
      rejected: "Rejected",
    };

    return labels[status] || status || "-";
  };

  const submittedCount = drivers.filter(
    (driver) => driver.driver_profile?.face_verification_status === "submitted"
  ).length;

  const approvedCount = drivers.filter(
    (driver) => driver.driver_profile?.face_verification_status === "approved"
  ).length;

  const rejectedCount = drivers.filter(
    (driver) => driver.driver_profile?.face_verification_status === "rejected"
  ).length;

  return (
    <Layout>
      <div className="page">
        <h1>Driver Verification Review</h1>
        <p>
          Review submitted driver face verification videos and approve or reject
          them before drivers can create trips.
        </p>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="verification-review-summary">
          <div className="verification-review-stat">
            <span>Current Filter</span>
            <b>{getStatusLabel(statusFilter)}</b>
          </div>

          <div className="verification-review-stat">
            <span>Displayed Requests</span>
            <b>{drivers.length}</b>
          </div>

          <div className="verification-review-stat">
            <span>Submitted</span>
            <b>{submittedCount}</b>
          </div>

          <div className="verification-review-stat">
            <span>Approved</span>
            <b>{approvedCount}</b>
          </div>

          <div className="verification-review-stat">
            <span>Rejected</span>
            <b>{rejectedCount}</b>
          </div>
        </div>

        <div className="form-card">
          <h2>Filter Verification Requests</h2>

          <div className="data-form">
            <div>
              <label>Video Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Drivers</option>
                <option value="submitted">Submitted - Waiting Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="not_submitted">Not Submitted</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="table-card">
            <p>Loading driver verification requests...</p>
          </div>
        ) : (
          <div className="driver-verification-grid">
            {drivers.length === 0 ? (
              <div className="table-card">
                <p>No driver verification records found.</p>
              </div>
            ) : (
              drivers.map((driver) => {
                const profile = driver.driver_profile;
                const videoUrl = profile?.face_verification_video_url;
                const status = profile?.face_verification_status;

                return (
                  <div className="driver-verification-card" key={driver.id}>
                    <div className="driver-verification-header">
                      <div className="driver-review-avatar">
                        {driver.profile_picture_url ? (
                          <img
                            src={driver.profile_picture_url}
                            alt={driver.full_name || driver.employee_code || "Driver"}
                          />
                        ) : (
                          (driver.full_name || driver.employee_code || "D")
                            .charAt(0)
                            .toUpperCase()
                        )}
                      </div>

                      <div>
                        <h2>{driver.full_name || "-"}</h2>
                        <p>Login ID / Employee ID: {driver.employee_code || "-"}</p>

                        <span className={`status-badge ${status}`}>
                          {getStatusLabel(status)}
                        </span>
                      </div>
                    </div>

                    <div className="driver-review-details">
                      <div>
                        <span>Phone</span>
                        <b>{driver.phone || "-"}</b>
                      </div>

                      <div>
                        <span>Email</span>
                        <b>{driver.email || "-"}</b>
                      </div>

                      <div>
                        <span>Aadhaar Verified</span>
                        <b>{profile?.aadhaar_verified ? "Yes" : "No"}</b>
                      </div>

                      <div>
                        <span>Aadhaar Name</span>
                        <b>{profile?.aadhaar_verified_name || "-"}</b>
                      </div>

                      <div>
                        <span>PAN</span>
                        <b>{profile?.pan_card_number || "-"}</b>
                      </div>

                      <div>
                        <span>Native Location</span>
                        <b>{profile?.native_location || "-"}</b>
                      </div>

                      <div>
                        <span>Video Driver Name</span>
                        <b>{profile?.face_verification_driver_name || "-"}</b>
                      </div>

                      <div>
                        <span>Submitted At</span>
                        <b>{profile?.face_verification_submitted_at || "-"}</b>
                      </div>

                      <div>
                        <span>Reviewed By</span>
                        <b>
                          {profile?.face_verification_reviewed_by?.full_name ||
                            profile?.face_verification_reviewed_by?.employee_code ||
                            "-"}
                        </b>
                      </div>

                      <div>
                        <span>Reviewed At</span>
                        <b>{profile?.face_verification_reviewed_at || "-"}</b>
                      </div>
                    </div>

                    <div className="driver-review-address">
                      <span>Address</span>
                      <b>{profile?.address || "-"}</b>
                    </div>

                    {videoUrl ? (
                      <div className="driver-review-video">
                        <video src={videoUrl} controls />
                      </div>
                    ) : (
                      <div className="empty-profile-box">
                        No face verification video submitted.
                      </div>
                    )}

                    <div className="driver-review-remarks">
                      <label>Admin Remarks</label>
                      <textarea
                        value={remarks[driver.id] || ""}
                        onChange={(e) =>
                          updateRemarks(driver.id, e.target.value)
                        }
                        placeholder={
                          status === "rejected"
                            ? "Reason for rejection"
                            : "Face matched with driver profile."
                        }
                      />

                      {profile?.face_verification_remarks && (
                        <small>
                          Existing remarks: {profile.face_verification_remarks}
                        </small>
                      )}
                    </div>

                    <div className="driver-review-actions">
                      <button
                        type="button"
                        className="live-btn"
                        disabled={
                          reviewLoadingId === driver.id ||
                          !videoUrl ||
                          status === "approved"
                        }
                        onClick={() => reviewFaceVideo(driver.id, "approved")}
                      >
                        {reviewLoadingId === driver.id
                          ? "Updating..."
                          : "Approve Video"}
                      </button>

                      <button
                        type="button"
                        className="danger-btn"
                        disabled={reviewLoadingId === driver.id || !videoUrl}
                        onClick={() => reviewFaceVideo(driver.id, "rejected")}
                      >
                        {reviewLoadingId === driver.id
                          ? "Updating..."
                          : "Reject Video"}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}

export default DriverVerifications;