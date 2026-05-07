import { useEffect, useState } from "react";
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

function MapFlyTo({ position }) {
  const map = useMap();

  useEffect(() => {
    if (position?.lat && position?.lng) {
      map.flyTo([Number(position.lat), Number(position.lng)], 14);
    }
  }, [position, map]);

  return null;
}

function PublicMap() {
  const navigate = useNavigate();

  const defaultCenter = {
    lat: 16.5062,
    lng: 80.648,
  };

  const [userLocation, setUserLocation] = useState(null);
  const [mapCenter, setMapCenter] = useState(defaultCenter);

  const [hospitals, setHospitals] = useState([]);
  const [ambulances, setAmbulances] = useState([]);

  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchMapData = async () => {
    setLoading(true);
    setError("");

    try {
      const [hospitalResponse, ambulanceResponse] = await Promise.all([
        api.get("/hospitals/public-availability/"),
        api.get("/ambulances/public-available/"),
      ]);

      const visibleHospitals = hospitalResponse.data.filter(
        (hospital) =>
          hospital.status !== "inactive" && hospital.lat && hospital.lng
      );

      setHospitals(visibleHospitals);
      setAmbulances(ambulanceResponse.data || []);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load public map data.");
      }
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = () => {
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
        const currentLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };

        setUserLocation(currentLocation);
        setMapCenter(currentLocation);
        setMessage("Your current location is shown on the map.");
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
          setError("Failed to get current location.");
        }

        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const focusLocation = (lat, lng, label) => {
    if (!lat || !lng) return;

    setMapCenter({ lat: Number(lat), lng: Number(lng) });
    setMessage(`${label} is now focused on the Leaflet map.`);
  };

  useEffect(() => {
    fetchMapData();
    getCurrentLocation();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      fetchMapData();
    }, 10000);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  const availableHospitals = hospitals.filter(
    (hospital) => Number(hospital.emergency_beds_available || 0) > 0
  );

  return (
    <Layout>
      <div className="page">
        <h1>Nearby Map</h1>

        <p>
          View nearby hospitals and available ambulances using Leaflet map inside
          the system. No Google Maps page will open from here.
        </p>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="hospital-stats-grid">
          <div className="hospital-stat-card">
            <h3>Hospitals</h3>
            <p>{hospitals.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Hospitals With Beds</h3>
            <p>{availableHospitals.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Available Ambulances</h3>
            <p>{ambulances.length}</p>
          </div>

          <div className="hospital-stat-card">
            <h3>Auto Refresh</h3>
            <p>{autoRefresh ? "ON" : "OFF"}</p>
          </div>
        </div>

        <div className="table-card">
          <div className="table-header">
            <div>
              <h2>Public Map</h2>
              <p>
                Blue markers show hospitals. Ambulance markers show available
                ambulances waiting for trips.
              </p>
            </div>

            <div className="telemetry-actions">
              <button
                type="button"
                className="live-btn"
                onClick={() => navigate("/public/ambulance-booking")}
              >
                Book Ambulance
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={getCurrentLocation}
                disabled={locationLoading}
              >
                {locationLoading ? "Getting Location..." : "Use My Location"}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={fetchMapData}
                disabled={loading}
              >
                {loading ? "Refreshing..." : "Refresh Map"}
              </button>

              <button
                type="button"
                className={autoRefresh ? "danger-btn" : "live-btn"}
                onClick={() => setAutoRefresh((previous) => !previous)}
              >
                {autoRefresh ? "Stop Auto Refresh" : "Start Auto Refresh"}
              </button>
            </div>
          </div>

          <div className="public-map-wrapper">
            <MapContainer
              center={[Number(mapCenter.lat), Number(mapCenter.lng)]}
              zoom={13}
              scrollWheelZoom={true}
              className="public-map"
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapFlyTo position={mapCenter} />

              {userLocation && (
                <Marker
                  position={[
                    Number(userLocation.lat),
                    Number(userLocation.lng),
                  ]}
                >
                  <Popup>
                    <b>Your Location</b>
                  </Popup>
                </Marker>
              )}

              {hospitals.map((hospital) => (
                <Marker
                  key={`hospital-${hospital.id}`}
                  position={[Number(hospital.lat), Number(hospital.lng)]}
                >
                  <Popup>
                    <b>{hospital.hospital_code || "Hospital"}</b>
                    <br />
                    {hospital.name}
                    <br />
                    Beds: {hospital.emergency_beds_available}
                    <br />
                    Status: {hospital.status}
                    <br />
                    Trauma Ready: {hospital.trauma_ready ? "Yes" : "No"}
                    <br />
                    <button
                      type="button"
                      onClick={() =>
                        focusLocation(hospital.lat, hospital.lng, hospital.name)
                      }
                    >
                      Focus Here
                    </button>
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
                    <b>Ambulance</b>
                    <br />
                    Vehicle: {ambulance.vehicle_number}
                    <br />
                    Type: {ambulance.ambulance_type}
                    <br />
                    Status: {ambulance.status}
                    <br />
                    <button
                      type="button"
                      onClick={() =>
                        focusLocation(
                          ambulance.current_lat,
                          ambulance.current_lng,
                          ambulance.vehicle_number
                        )
                      }
                    >
                      Focus Here
                    </button>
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

export default PublicMap;
