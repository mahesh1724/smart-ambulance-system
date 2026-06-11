import { useEffect, useState } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import Layout from "../components/Layout";
import api from "../api/axios";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

function MessageMapFlyTo({ position }) {
  const map = useMap();

  useEffect(() => {
    if (position?.lat && position?.lng) {
      map.flyTo([Number(position.lat), Number(position.lng)], 15, {
        duration: 1,
      });
    }
  }, [position, map]);

  return null;
}

function MessageLocationMap({ message }) {
  if (!message?.lat || !message?.lng) {
    return <div className="empty-profile-box">Location not shared.</div>;
  }

  const position = {
    lat: Number(message.lat),
    lng: Number(message.lng),
  };

  return (
    <div className="admin-message-map-wrapper">
      <MapContainer
        center={[position.lat, position.lng]}
        zoom={15}
        scrollWheelZoom
        className="admin-message-map"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MessageMapFlyTo position={position} />

        <Marker position={[position.lat, position.lng]}>
          <Popup>
            <b>{message.full_name || "User Location"}</b>
            <br />
            {message.user_identifier || "-"}
            <br />
            {message.contact_number || "-"}
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}

function AdminMessages() {
  const [messages, setMessages] = useState([]);
  const [summary, setSummary] = useState(null);

  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [userTypeFilter, setUserTypeFilter] = useState("");
  const [search, setSearch] = useState("");

  const [messageText, setMessageText] = useState("");
  const [error, setError] = useState("");

  const fetchMessages = async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (statusFilter) params.append("status", statusFilter);
      if (userTypeFilter) params.append("user_type", userTypeFilter);
      if (search.trim()) params.append("search", search.trim());

      const response = await api.get(`/contact-messages/?${params.toString()}`);
      setMessages(response.data || []);

      const summaryResponse = await api.get("/contact-messages/summary/");
      setSummary(summaryResponse.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to load admin messages.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  const updateMessageStatus = async (messageId, newStatus) => {
    setActionLoadingId(messageId);
    setMessageText("");
    setError("");

    try {
      const response = await api.patch(
        `/contact-messages/${messageId}/update-status/`,
        {
          status: newStatus,
        }
      );

      setMessageText(response.data.message || "Message updated successfully.");
      await fetchMessages();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to update message status.");
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <Layout>
      <div className="page admin-messages-page">
        <div className="admin-messages-hero">
          <div>
            <span className="patient-profile-kicker">Admin Support Inbox</span>
            <h1>Messages</h1>
            <p>
              View contact requests from public patients, drivers, hospital
              staff, police, dispatchers, and other users.
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={fetchMessages}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {messageText && <div className="success-box">{messageText}</div>}
        {error && <div className="error-box">{error}</div>}

        {summary && (
          <div className="admin-message-summary-grid">
            <div>
              <span>Total</span>
              <b>{summary.total_messages}</b>
            </div>

            <div>
              <span>New</span>
              <b>{summary.new_messages}</b>
            </div>

            <div>
              <span>Read</span>
              <b>{summary.read_messages}</b>
            </div>

            <div>
              <span>Resolved</span>
              <b>{summary.resolved_messages}</b>
            </div>
          </div>
        )}

        <div className="form-card admin-message-filter-card">
          <div className="data-form">
            <div>
              <label>Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All</option>
                <option value="new">New</option>
                <option value="read">Read</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            <div>
              <label>User Type</label>
              <select
                value={userTypeFilter}
                onChange={(e) => setUserTypeFilter(e.target.value)}
              >
                <option value="">All</option>
                <option value="public">Public Patient</option>
                <option value="driver">Driver</option>
                <option value="hospital">Hospital</option>
                <option value="police">Police</option>
                <option value="dispatcher">Dispatcher</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div>
              <label>Search</label>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, ID, phone, message"
              />
            </div>

            <div>
              <label>Apply</label>
              <button type="button" onClick={fetchMessages}>
                Search
              </button>
            </div>
          </div>
        </div>

        {messages.length === 0 ? (
          <div className="form-card empty-driver-bookings">
            <h2>No Messages</h2>
            <p>No contact admin messages found.</p>
          </div>
        ) : (
          <div className="admin-message-list">
            {messages.map((item) => (
              <div className="form-card admin-message-card" key={item.id}>
                <div className="admin-message-card-header">
                  <div>
                    <span className={`status-badge ${item.status}`}>
                      {item.status}
                    </span>

                    <h2>{item.subject || "Contact Admin Request"}</h2>

                    <p>
                      {item.full_name || "-"} | {item.user_type || "-"} |{" "}
                      {item.user_identifier || "-"}
                    </p>
                  </div>

                  <div className="admin-message-date">
                    {item.created_at
                      ? new Date(item.created_at).toLocaleString()
                      : "-"}
                  </div>
                </div>

                <div className="admin-message-details-grid">
                  <div>
                    <span>User Type</span>
                    <b>{item.user_type || "-"}</b>
                  </div>

                  <div>
                    <span>User ID</span>
                    <b>{item.user_identifier || "-"}</b>
                  </div>

                  <div>
                    <span>Name</span>
                    <b>{item.full_name || "-"}</b>
                  </div>

                  <div>
                    <span>Contact Number</span>
                    <b>{item.contact_number || "-"}</b>
                  </div>

                  <div>
                    <span>Latitude</span>
                    <b>{item.lat || "-"}</b>
                  </div>

                  <div>
                    <span>Longitude</span>
                    <b>{item.lng || "-"}</b>
                  </div>
                </div>

                <div className="admin-message-body">
                  <span>Message</span>
                  <p>{item.message}</p>
                </div>

                <MessageLocationMap message={item} />

                <div className="admin-message-actions">
                  {item.status === "new" && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => updateMessageStatus(item.id, "read")}
                      disabled={actionLoadingId === item.id}
                    >
                      {actionLoadingId === item.id ? "Updating..." : "Mark Read"}
                    </button>
                  )}

                  {item.status !== "resolved" && (
                    <button
                      type="button"
                      className="live-btn"
                      onClick={() => updateMessageStatus(item.id, "resolved")}
                      disabled={actionLoadingId === item.id}
                    >
                      {actionLoadingId === item.id
                        ? "Resolving..."
                        : "Mark Resolved"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}

export default AdminMessages;