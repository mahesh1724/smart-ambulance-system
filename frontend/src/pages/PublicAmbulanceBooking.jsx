import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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

function MapFlyTo({ position, zoom = 14 }) {
  const map = useMap();

  useEffect(() => {
    if (position?.lat && position?.lng) {
      map.flyTo([Number(position.lat), Number(position.lng)], zoom, {
        duration: 1,
      });
    }
  }, [position, zoom, map]);

  return null;
}

function PublicAmbulanceBooking() {
  const navigate = useNavigate();

  const defaultCenter = {
    lat: 16.5062,
    lng: 80.648,
  };

  const [publicProfile, setPublicProfile] = useState(() => {
    const savedProfile = localStorage.getItem("public_profile");
    return savedProfile ? JSON.parse(savedProfile) : null;
  });

  const [pickupLocation, setPickupLocation] = useState(null);
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [lastLocationUpdate, setLastLocationUpdate] = useState(null);
  const [mapCenter, setMapCenter] = useState(defaultCenter);

  const [hospitals, setHospitals] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");

  const [booking, setBooking] = useState(null);

  const [loading, setLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectedHospital = useMemo(() => {
    return hospitals.find(
      (hospital) => String(hospital.id) === String(selectedHospitalId)
    );
  }, [hospitals, selectedHospitalId]);

  const hospitalsWithBeds = useMemo(() => {
    return hospitals.filter(
      (hospital) => Number(hospital.emergency_beds_available || 0) > 0
    );
  }, [hospitals]);

  const getProfileLocation = (profile) => {
    if (profile?.lat && profile?.lng) {
      return {
        lat: Number(profile.lat),
        lng: Number(profile.lng),
      };
    }

    return null;
  };

  const refreshProfileFromStorage = () => {
    const savedProfile = localStorage.getItem("public_profile");
    const parsedProfile = savedProfile ? JSON.parse(savedProfile) : null;

    setPublicProfile(parsedProfile);

    const savedLocation = getProfileLocation(parsedProfile);

    if (savedLocation) {
      setPickupLocation(savedLocation);
      setMapCenter(savedLocation);
    }

    if (parsedProfile?.address) {
      setPickupAddress(parsedProfile.address);
    }
  };

  const fetchMapData = async () => {
    setLoading(true);
    setError("");

    try {
      const [hospitalResponse, ambulanceResponse] = await Promise.all([
        api.get("/hospitals/public-availability/"),
        api.get("/ambulances/public-available/"),
      ]);

      const visibleHospitals = (hospitalResponse.data || []).filter(
        (hospital) =>
          hospital.status !== "inactive" && hospital.lat && hospital.lng
      );

      const visibleAmbulances = (ambulanceResponse.data || []).filter(
        (ambulance) => ambulance.current_lat && ambulance.current_lng
      );

      setHospitals(visibleHospitals);
      setAmbulances(visibleAmbulances);

      if (!selectedHospitalId) {
        const firstHospitalWithBeds = visibleHospitals.find(
          (hospital) => Number(hospital.emergency_beds_available || 0) > 0
        );

        if (firstHospitalWithBeds) {
          setSelectedHospitalId(firstHospitalWithBeds.id);
        }
      }
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load ambulance booking map data.");
      }
    } finally {
      setLoading(false);
    }
  };

  const updatePickupLocation = () => {
    setMessage("");
    setError("");
    setLocationLoading(true);

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const updatedLocation = {
          lat: Number(position.coords.latitude.toFixed(7)),
          lng: Number(position.coords.longitude.toFixed(7)),
        };

        const accuracy = Math.round(position.coords.accuracy || 0);
        const now = new Date();

        setPickupLocation(updatedLocation);
        setMapCenter(updatedLocation);
        setLocationAccuracy(accuracy);
        setLastLocationUpdate(now);
        setPickupAddress((previous) => previous || "Updated Current Location");

        setMessage(
          `Pickup location updated successfully. Latitude: ${updatedLocation.lat}, Longitude: ${updatedLocation.lng}`
        );

        setLocationLoading(false);
      },
      (locationError) => {
        if (locationError.code === 1) {
          setError("Location permission denied. Please allow location access.");
        } else if (locationError.code === 2) {
          setError("Location unavailable. Check GPS/internet.");
        } else if (locationError.code === 3) {
          setError("Location request timed out. Try again.");
        } else {
          setError("Failed to update pickup location.");
        }

        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  };

  const validateBooking = () => {
    if (!publicProfile?.id) {
      return "Please login as public patient before booking ambulance.";
    }

    if (!publicProfile.phone_verified) {
      return "Please verify your phone number in My Patient Profile before booking ambulance.";
    }

    if (!selectedHospitalId) {
      return "Please select destination hospital.";
    }

    if (!selectedHospital) {
      return "Selected hospital is not available.";
    }

    if (Number(selectedHospital.emergency_beds_available || 0) <= 0) {
      return "Selected hospital has no emergency beds available. Please select another hospital.";
    }

    if (!pickupLocation?.lat || !pickupLocation?.lng) {
      return "Pickup latitude and longitude are required. Click Update Location before booking.";
    }

    if (!lastLocationUpdate) {
      return "Please click Update Location before booking ambulance.";
    }

    return "";
  };

  const bookAmbulance = async () => {
    setMessage("");
    setError("");

    const validationError = validateBooking();

    if (validationError) {
      setError(validationError);
      return;
    }

    setBookingLoading(true);

    try {
      const payload = {
        patient_profile: publicProfile.id,
        destination_hospital: selectedHospitalId,
        pickup_address:
          pickupAddress || publicProfile.address || "Updated patient pickup location",
        pickup_lat: pickupLocation.lat,
        pickup_lng: pickupLocation.lng,
      };

      const response = await api.post("/bookings/", payload);

      setBooking(response.data.booking);
      setMessage(
        response.data.message ||
          "Nearest ambulance assigned successfully. Driver will go to your updated pickup location."
      );
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to book ambulance.");
      }
    } finally {
      setBookingLoading(false);
    }
  };

  useEffect(() => {
    refreshProfileFromStorage();
    fetchMapData();
  }, []);

  useEffect(() => {
    const interval = setInterval(fetchMapData, 10000);
    return () => clearInterval(interval);
  }, [selectedHospitalId]);

  if (!publicProfile) {
    return (
      <Layout>
        <div className="page public-booking-page">
          <div className="error-box">
            Please login as public patient to book an ambulance.
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={() => navigate("/login")}
          >
            Login
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="page public-booking-page">
        <div className="public-booking-hero">
          <div>
            <span className="booking-kicker">Emergency Ambulance Booking</span>
            <h1>Book Ambulance</h1>
            <p>
              Click Update Location once before booking. The updated latitude and
              longitude will be sent to the assigned ambulance driver.
            </p>
          </div>

          <button
            type="button"
            className="danger-btn big-btn"
            onClick={bookAmbulance}
            disabled={bookingLoading}
          >
            {bookingLoading ? "Booking..." : "Book Ambulance"}
          </button>
        </div>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="public-booking-control-card">
          <div className="public-booking-patient-card">
            <span>Patient</span>
            <b>{publicProfile.full_name}</b>
            <p>{publicProfile.patient_code}</p>
          </div>

          <div>
            <label>Destination Hospital</label>
            <select
              value={selectedHospitalId}
              onChange={(e) => setSelectedHospitalId(e.target.value)}
            >
              <option value="">Select hospital</option>
              {hospitalsWithBeds.map((hospital) => (
                <option key={hospital.id} value={hospital.id}>
                  {hospital.hospital_code || "NO-ID"} - {hospital.name} - Beds:{" "}
                  {hospital.emergency_beds_available}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label>Pickup Address</label>
            <input
              type="text"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Pickup location/address"
            />
          </div>

          <div className="public-booking-actions">
            <button
              type="button"
              className="live-btn"
              onClick={updatePickupLocation}
              disabled={locationLoading}
            >
              {locationLoading ? "Updating..." : "Update Location"}
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={fetchMapData}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        <div className="booking-summary-grid">
          <div className="booking-summary-card">
            <span>Hospitals</span>
            <b>{hospitals.length}</b>
          </div>

          <div className="booking-summary-card success">
            <span>Hospitals With Beds</span>
            <b>{hospitalsWithBeds.length}</b>
          </div>

          <div className="booking-summary-card warning">
            <span>Available Ambulances</span>
            <b>{ambulances.length}</b>
          </div>

          <div className="booking-summary-card">
            <span>Location Status</span>
            <b>{lastLocationUpdate ? "Updated" : "Not Updated"}</b>
          </div>
        </div>

        {pickupLocation && (
          <div className="location-preview">
            <b>Pickup Latitude:</b> {pickupLocation.lat}
            {" | "}
            <b>Pickup Longitude:</b> {pickupLocation.lng}
            {locationAccuracy !== null && (
              <>
                {" | "}
                <b>Accuracy:</b> {locationAccuracy} meters
              </>
            )}
            {lastLocationUpdate && (
              <>
                {" | "}
                <b>Updated At:</b> {lastLocationUpdate.toLocaleTimeString()}
              </>
            )}
          </div>
        )}

        {booking && (
          <div className="form-card public-booking-result-card">
            <h2>Ambulance Assigned</h2>

            <div className="public-booking-result-grid">
              <div>
                <span>Booking ID</span>
                <b>{booking.booking_code}</b>
              </div>

              <div>
                <span>Ambulance</span>
                <b>{booking.ambulance_number}</b>
              </div>

              <div>
                <span>Driver</span>
                <b>{booking.driver_name || "-"}</b>
              </div>

              <div>
                <span>Driver Phone</span>
                <b>{booking.driver_phone || "-"}</b>
              </div>

              <div>
                <span>Distance</span>
                <b>{booking.ambulance_distance_km || "-"} km</b>
              </div>

              <div>
                <span>Status</span>
                <b>{booking.status?.replaceAll("_", " ")}</b>
              </div>
            </div>
          </div>
        )}

        <div className="form-card public-booking-map-card">
          <div className="public-booking-map-header">
            <div>
              <h2>Ambulance Booking Map</h2>
              <p>
                Your updated pickup location, hospitals, and available ambulances
                are shown on this Leaflet map.
              </p>
            </div>

            <div className="booking-selected-pill">
              <span>Selected Hospital</span>
              <b>{selectedHospital?.name || "Not selected"}</b>
            </div>
          </div>

          <div className="public-booking-map-wrapper">
            <MapContainer
              center={[Number(mapCenter.lat), Number(mapCenter.lng)]}
              zoom={13}
              scrollWheelZoom
              className="public-booking-map"
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapFlyTo position={mapCenter} />

              {pickupLocation && (
                <Marker
                  position={[
                    Number(pickupLocation.lat),
                    Number(pickupLocation.lng),
                  ]}
                >
                  <Popup>
                    <div className="booking-leaflet-popup">
                      <h3>Updated Pickup Location</h3>
                      <p>Latitude: {pickupLocation.lat}</p>
                      <p>Longitude: {pickupLocation.lng}</p>
                      {locationAccuracy !== null && (
                        <p>Accuracy: {locationAccuracy} meters</p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              )}

              {hospitals.map((hospital) => (
                <Marker
                  key={`hospital-${hospital.id}`}
                  position={[Number(hospital.lat), Number(hospital.lng)]}
                  eventHandlers={{
                    click: () => {
                      setSelectedHospitalId(hospital.id);
                      setMapCenter({
                        lat: Number(hospital.lat),
                        lng: Number(hospital.lng),
                      });
                    },
                  }}
                >
                  <Popup>
                    <div className="booking-leaflet-popup">
                      <h3>{hospital.name}</h3>
                      <p>Hospital ID: {hospital.hospital_code || "-"}</p>
                      <p>Beds: {hospital.emergency_beds_available}</p>
                      <p>Trauma Ready: {hospital.trauma_ready ? "Yes" : "No"}</p>
                      <button
                        type="button"
                        onClick={() => setSelectedHospitalId(hospital.id)}
                      >
                        Select Hospital
                      </button>
                    </div>
                  </Popup>
                </Marker>
              ))}

              {ambulances.map((ambulance) => (
                <Marker
                  key={`ambulance-${ambulance.id}`}
                  position={[
                    Number(ambulance.current_lat),
                    Number(ambulance.current_lng),
                  ]}
                >
                  <Popup>
                    <div className="booking-leaflet-popup">
                      <h3>Available Ambulance</h3>
                      <p>Vehicle: {ambulance.vehicle_number}</p>
                      <p>Type: {ambulance.ambulance_type}</p>
                      <p>Status: {ambulance.status}</p>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default PublicAmbulanceBooking;