import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MapContainer,
  Marker,
  Polyline,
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

function BookingMapFlyTo({ center }) {
  const map = useMap();

  useEffect(() => {
    if (center?.lat && center?.lng) {
      map.flyTo([Number(center.lat), Number(center.lng)], 14, {
        duration: 1,
      });
    }
  }, [center, map]);

  return null;
}

function BookingMiniMap({ booking }) {
  const hasPickupLocation = booking.pickup_lat && booking.pickup_lng;
  const hasAmbulanceLocation =
    booking.ambulance_current_lat && booking.ambulance_current_lng;
  const hasHospitalLocation = booking.hospital_lat && booking.hospital_lng;

  const center = {
    lat:
      booking.pickup_lat ||
      booking.ambulance_current_lat ||
      booking.hospital_lat,
    lng:
      booking.pickup_lng ||
      booking.ambulance_current_lng ||
      booking.hospital_lng,
  };

  const ambulanceToPatientRoute =
    hasAmbulanceLocation && hasPickupLocation
      ? [
          [
            Number(booking.ambulance_current_lat),
            Number(booking.ambulance_current_lng),
          ],
          [Number(booking.pickup_lat), Number(booking.pickup_lng)],
        ]
      : [];

  const patientToHospitalRoute =
    hasPickupLocation && hasHospitalLocation
      ? [
          [Number(booking.pickup_lat), Number(booking.pickup_lng)],
          [Number(booking.hospital_lat), Number(booking.hospital_lng)],
        ]
      : [];

  if (!center.lat || !center.lng) {
    return <div className="error-box">Map location not available.</div>;
  }

  return (
    <div className="driver-booking-map-wrapper">
      <MapContainer
        center={[Number(center.lat), Number(center.lng)]}
        zoom={13}
        scrollWheelZoom
        className="driver-booking-map"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <BookingMapFlyTo center={center} />

        {hasAmbulanceLocation && hasPickupLocation && (
          <Polyline
            positions={ambulanceToPatientRoute}
            pathOptions={{
              weight: 5,
              opacity: 0.9,
              dashArray: "8, 8",
            }}
          />
        )}

        {hasPickupLocation && hasHospitalLocation && (
          <Polyline
            positions={patientToHospitalRoute}
            pathOptions={{
              weight: 4,
              opacity: 0.65,
            }}
          />
        )}

        {hasAmbulanceLocation && (
          <Marker
            position={[
              Number(booking.ambulance_current_lat),
              Number(booking.ambulance_current_lng),
            ]}
          >
            <Popup>
              <b>Your Ambulance</b>
              <br />
              Vehicle: {booking.ambulance_number || "-"}
              <br />
              Status: {booking.status?.replaceAll("_", " ") || "-"}
            </Popup>
          </Marker>
        )}

        {hasPickupLocation && (
          <Marker
            position={[Number(booking.pickup_lat), Number(booking.pickup_lng)]}
          >
            <Popup>
              <b>Patient Pickup Location</b>
              <br />
              {booking.patient_name || "-"}
              <br />
              Patient ID: {booking.patient_code || "-"}
              <br />
              {booking.pickup_address || "-"}
            </Popup>
          </Marker>
        )}

        {hasHospitalLocation && (
          <Marker
            position={[Number(booking.hospital_lat), Number(booking.hospital_lng)]}
          >
            <Popup>
              <b>Destination Hospital</b>
              <br />
              {booking.hospital_name || "-"}
              <br />
              Beds: {booking.hospital_emergency_beds_available ?? "-"}
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}

function DriverBookings() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchBookings = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/bookings/driver-active/");
      setBookings(response.data || []);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load driver bookings.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();

    const interval = setInterval(fetchBookings, 1000);

    return () => clearInterval(interval);
  }, []);

  const markDriverEnRoute = async (bookingId) => {
    setActionLoadingId(bookingId);
    setMessage("");
    setError("");

    try {
      const response = await api.post(`/bookings/${bookingId}/driver-en-route/`);
      setMessage(response.data.message || "Marked as going to patient.");
      await fetchBookings();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to update booking status.");
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const markReachedPatient = async (booking) => {
    setActionLoadingId(booking.id);
    setMessage("");
    setError("");

    try {
      const response = await api.post(`/bookings/${booking.id}/reached-patient/`);
      const updatedBooking = response.data.booking || booking;

      const params = new URLSearchParams({
        booking_id: updatedBooking.id,
        patient_reference: updatedBooking.patient_code || "",
        hospital_id: updatedBooking.destination_hospital || "",
        pickup_address:
          updatedBooking.pickup_address || "Patient pickup location",
        pickup_lat: updatedBooking.pickup_lat || "",
        pickup_lng: updatedBooking.pickup_lng || "",
      });

      navigate(`/trips?${params.toString()}`);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to mark patient reached.");
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <Layout>
      <div className="page driver-bookings-page">
        <div className="driver-bookings-hero">
          <div>
            <span className="patient-profile-kicker">
              Assigned Emergency Bookings
            </span>
            <h1>Driver Bookings</h1>
            <p>
              Public patient ambulance bookings assigned to your ambulance appear
              here. Follow the route to the patient, mark arrived, then start the
              emergency trip.
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={fetchBookings}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh Bookings"}
          </button>
        </div>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        {bookings.length === 0 ? (
          <div className="form-card empty-driver-bookings">
            <h2>No Active Bookings</h2>
            <p>No public ambulance booking is currently assigned to you.</p>
          </div>
        ) : (
          <div className="driver-booking-grid">
            {bookings.map((booking) => (
              <div className="driver-booking-card" key={booking.id}>
                <div className="driver-booking-header">
                  <div>
                    <span className="status-badge active">
                      {booking.status?.replaceAll("_", " ")}
                    </span>

                    <h2>{booking.patient_name || "Patient"}</h2>

                    <p>
                      Patient ID: <b>{booking.patient_code || "-"}</b> | Booking:{" "}
                      <b>{booking.booking_code || "-"}</b>
                    </p>
                  </div>

                  <div className="driver-booking-distance">
                    <span>Distance</span>
                    <b>{booking.ambulance_distance_km || "-"} km</b>
                  </div>
                </div>

                <div className="driver-booking-details-grid">
                  <div>
                    <span>Patient Phone</span>
                    <b>{booking.patient_phone || "-"}</b>
                  </div>

                  <div>
                    <span>Emergency Contact</span>
                    <b>{booking.patient_emergency_contact_name || "-"}</b>
                  </div>

                  <div>
                    <span>Emergency Phone</span>
                    <b>{booking.patient_emergency_contact_phone || "-"}</b>
                  </div>

                  <div>
                    <span>Ambulance</span>
                    <b>{booking.ambulance_number || "-"}</b>
                  </div>

                  <div>
                    <span>Hospital</span>
                    <b>{booking.hospital_name || "-"}</b>
                  </div>

                  <div>
                    <span>Hospital Beds</span>
                    <b>{booking.hospital_emergency_beds_available ?? "-"}</b>
                  </div>

                  <div className="full-width">
                    <span>Pickup Address</span>
                    <b>{booking.pickup_address || "-"}</b>
                  </div>

                  <div className="full-width">
                    <span>Hospital Address</span>
                    <b>{booking.hospital_address || "-"}</b>
                  </div>
                </div>

                <div className="driver-booking-route-note">
                  <b>Route Guide:</b> dotted line shows ambulance to patient
                  pickup. Solid line shows patient pickup to selected hospital.
                </div>

                <BookingMiniMap booking={booking} />

                <div className="driver-booking-actions">
                  {booking.status === "assigned" && (
                    <button
                      type="button"
                      className="live-btn"
                      onClick={() => markDriverEnRoute(booking.id)}
                      disabled={actionLoadingId === booking.id}
                    >
                      {actionLoadingId === booking.id
                        ? "Updating..."
                        : "Going to Patient"}
                    </button>
                  )}

                  <button
                    type="button"
                    className="edit-btn"
                    onClick={() => markReachedPatient(booking)}
                    disabled={actionLoadingId === booking.id}
                  >
                    {actionLoadingId === booking.id
                      ? "Opening Trip..."
                      : "Arrived at Patient"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}

export default DriverBookings;