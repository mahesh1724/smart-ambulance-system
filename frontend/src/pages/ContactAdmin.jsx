import { useEffect, useMemo, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function ContactAdmin() {
  const user = JSON.parse(localStorage.getItem("user"));
  const publicProfile = JSON.parse(localStorage.getItem("public_profile"));

  const currentUser = useMemo(() => {
    if (publicProfile) {
      return {
        user_type: "public",
        user_identifier: publicProfile.patient_code || publicProfile.id || "",
        full_name: publicProfile.full_name || "",
        contact_number: publicProfile.phone || "",
      };
    }

    if (user) {
      return {
        user_type: user.is_superuser ? "admin" : user.role || "unknown",
        user_identifier: user.employee_code || user.username || user.id || "",
        full_name: user.full_name || user.username || "",
        contact_number: user.phone || "",
      };
    }

    return {
      user_type: "unknown",
      user_identifier: "",
      full_name: "",
      contact_number: "",
    };
  }, [user, publicProfile]);

  const [formData, setFormData] = useState({
    subject: "",
    message: "",
    lat: "",
    lng: "",
  });

  const [sentMessages, setSentMessages] = useState([]);

  const [locationLoading, setLocationLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const [messageText, setMessageText] = useState("");
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const fetchMyMessages = async () => {
    setMessagesLoading(true);

    try {
      const params = new URLSearchParams();

      params.append("user_type", currentUser.user_type || "");
      params.append("user_identifier", currentUser.user_identifier || "");
      params.append("contact_number", currentUser.contact_number || "");

      const response = await api.get(
        `/contact-messages/my-messages/?${params.toString()}`
      );

      setSentMessages(response.data || []);
    } catch (err) {
      console.warn("Failed to load sent messages:", err);
      setSentMessages([]);
    } finally {
      setMessagesLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser.user_identifier) {
      fetchMyMessages();
    }
  }, [currentUser.user_identifier]);

  const captureLocation = () => {
    setMessageText("");
    setError("");
    setLocationLoading(true);

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData((previous) => ({
          ...previous,
          lat: position.coords.latitude.toFixed(7),
          lng: position.coords.longitude.toFixed(7),
        }));

        setMessageText("Location captured successfully.");
        setLocationLoading(false);
      },
      () => {
        setError(
          "Failed to capture location. You can still send message without location."
        );
        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  const submitMessage = async (e) => {
    e.preventDefault();

    setMessageText("");
    setError("");

    if (!formData.message.trim()) {
      setError("Message is required.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        user_type: currentUser.user_type,
        user_identifier: currentUser.user_identifier,
        full_name: currentUser.full_name,
        contact_number: currentUser.contact_number,
        subject: formData.subject.trim() || "Contact Admin Request",
        message: formData.message.trim(),
        lat: formData.lat || null,
        lng: formData.lng || null,
      };

      const response = await api.post("/contact-messages/", payload);

      setMessageText(
        response.data.message || "Your message has been sent to admin."
      );

      setFormData({
        subject: "",
        message: "",
        lat: "",
        lng: "",
      });

      await fetchMyMessages();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to send message to admin.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusLabel = (status) => {
    if (status === "new") return "Sent";
    if (status === "read") return "Read by Admin";
    if (status === "resolved") return "Resolved by Admin";
    return status || "-";
  };

  return (
    <Layout>
      <div className="page contact-admin-page">
        <div className="contact-admin-hero">
          <div>
            <span className="patient-profile-kicker">Support</span>
            <h1>Contact Admin</h1>
            <p>
              Send a message to the administrator. You can also track whether
              admin has read or resolved your message.
            </p>
          </div>
        </div>

        {messageText && <div className="success-box">{messageText}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="form-card contact-admin-card">
          <h2>Your Details</h2>

          <div className="contact-admin-user-grid">
            <div>
              <span>User Type</span>
              <b>{currentUser.user_type || "-"}</b>
            </div>

            <div>
              <span>User ID</span>
              <b>{currentUser.user_identifier || "-"}</b>
            </div>

            <div>
              <span>Name</span>
              <b>{currentUser.full_name || "-"}</b>
            </div>

            <div>
              <span>Contact Number</span>
              <b>{currentUser.contact_number || "-"}</b>
            </div>
          </div>

          <form onSubmit={submitMessage} className="data-form contact-admin-form">
            <div className="full-width">
              <label>Subject</label>
              <input
                type="text"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                placeholder="Example: Booking issue, profile issue, trip issue"
              />
            </div>

            <div className="full-width">
              <label>Message</label>
              <textarea
                name="message"
                value={formData.message}
                onChange={handleChange}
                placeholder="Explain your issue clearly"
                required
              />
            </div>

            <div>
              <label>Latitude</label>
              <input
                type="text"
                name="lat"
                value={formData.lat}
                onChange={handleChange}
                placeholder="Optional"
              />
            </div>

            <div>
              <label>Longitude</label>
              <input
                type="text"
                name="lng"
                value={formData.lng}
                onChange={handleChange}
                placeholder="Optional"
              />
            </div>

            <div className="full-width contact-admin-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={captureLocation}
                disabled={locationLoading}
              >
                {locationLoading ? "Capturing..." : "Share Current Location"}
              </button>

              <button type="submit" disabled={submitting}>
                {submitting ? "Sending..." : "Send Message"}
              </button>
            </div>
          </form>
        </div>

        <div className="form-card my-sent-messages-card">
          <div className="sent-messages-header">
            <div>
              <h2>My Sent Messages</h2>
              <p>
                Track your messages and see whether admin has read or resolved
                them.
              </p>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={fetchMyMessages}
              disabled={messagesLoading}
            >
              {messagesLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {sentMessages.length === 0 ? (
            <div className="empty-profile-box">
              No messages sent yet.
            </div>
          ) : (
            <div className="sent-message-list">
              {sentMessages.map((item) => (
                <div className="sent-message-card" key={item.id}>
                  <div className="sent-message-top">
                    <div>
                      <span className={`status-badge ${item.status}`}>
                        {getStatusLabel(item.status)}
                      </span>

                      <h3>{item.subject || "Contact Admin Request"}</h3>
                    </div>

                    <small>
                      {item.created_at
                        ? new Date(item.created_at).toLocaleString()
                        : "-"}
                    </small>
                  </div>

                  <p>{item.message}</p>

                  <div className="sent-message-meta">
                    <span>
                      <b>Status:</b> {getStatusLabel(item.status)}
                    </span>

                    <span>
                      <b>Read At:</b>{" "}
                      {item.read_at
                        ? new Date(item.read_at).toLocaleString()
                        : "-"}
                    </span>

                    <span>
                      <b>Resolved At:</b>{" "}
                      {item.resolved_at
                        ? new Date(item.resolved_at).toLocaleString()
                        : "-"}
                    </span>
                  </div>

                  {item.admin_note && (
                    <div className="sent-message-admin-note">
                      <b>Admin Note:</b> {item.admin_note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

export default ContactAdmin;