import { useEffect, useMemo, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import "leaflet/dist/leaflet.css";

function MapView() {
  const storedUser = JSON.parse(localStorage.getItem("user"));
  const storedRole = storedUser?.is_superuser ? "admin" : storedUser?.role;

  const [currentUser, setCurrentUser] = useState(storedUser);
  const [ambulances, setAmbulances] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [signals, setSignals] = useState([]);
  const [trips, setTrips] = useState([]);
  const [error, setError] = useState("");

  const role = currentUser?.is_superuser
    ? "admin"
    : currentUser?.role || storedRole;

  const isPolice = role === "police";

  const defaultCenter = [16.5062, 80.648];

  const fetchCurrentUser = async () => {
    try {
      const response = await api.get("/auth/me/");
      setCurrentUser(response.data);
      localStorage.setItem("user", JSON.stringify(response.data));
      return response.data;
    } catch (err) {
      return storedUser;
    }
  };

  const fetchMapData = async () => {
    setError("");

    try {
      const freshUser = await fetchCurrentUser();

      if (isPolice || freshUser?.role === "police") {
        const [tripResult, signalResult] = await Promise.allSettled([
          api.get("/trips/"),
          api.get("/signals/"),
        ]);

        if (tripResult.status === "fulfilled") {
          setTrips(tripResult.value.data);
        } else {
          setTrips([]);
        }

        if (signalResult.status === "fulfilled") {
          setSignals(signalResult.value.data);
        } else {
          setSignals([]);
        }

        setAmbulances([]);
        setHospitals([]);
        return;
      }

      const [
        ambulanceResult,
        hospitalResult,
        signalResult,
        tripResult,
      ] = await Promise.allSettled([
        api.get("/ambulances/"),
        api.get("/hospitals/"),
        api.get("/signals/"),
        api.get("/trips/"),
      ]);

      setAmbulances(
        ambulanceResult.status === "fulfilled" ? ambulanceResult.value.data : []
      );

      setHospitals(
        hospitalResult.status === "fulfilled" ? hospitalResult.value.data : []
      );

      setSignals(
        signalResult.status === "fulfilled" ? signalResult.value.data : []
      );

      setTrips(tripResult.status === "fulfilled" ? tripResult.value.data : []);
    } catch (err) {
      setError("Failed to load map data.");
    }
  };

  useEffect(() => {
    fetchMapData();

    const interval = setInterval(() => {
      fetchMapData();
    }, 5000);

    return () => clearInterval(interval);
  }, [role]);

  const policeProfile = currentUser?.police_profile;

  const policeLocation =
    isPolice &&
    policeProfile?.police_duty_lat &&
    policeProfile?.police_duty_lng
      ? {
          lat: Number(policeProfile.police_duty_lat),
          lng: Number(policeProfile.police_duty_lng),
          officer_name:
            policeProfile.police_duty_officer_name ||
            currentUser?.full_name ||
            "Traffic Police",
          is_on_duty: policeProfile.police_is_on_duty,
          last_location_at: policeProfile.police_last_location_at,
        }
      : null;

  const activeTrips = trips.filter(
    (trip) => !["closed", "cancelled"].includes(trip.status)
  );

  const ambulanceMarkers = ambulances.filter(
    (ambulance) => ambulance.current_lat && ambulance.current_lng
  );

  const policeTripAmbulanceMarkers = activeTrips.filter(
    (trip) => trip.ambulance_current_lat && trip.ambulance_current_lng
  );

  const policeRouteSignals = useMemo(() => {
    const signalMap = new Map();

    activeTrips.forEach((trip) => {
      if (trip.route_signals && trip.route_signals.length > 0) {
        trip.route_signals.forEach((routeSignal) => {
          if (routeSignal.signal_lat && routeSignal.signal_lng) {
            signalMap.set(routeSignal.id, {
              id: routeSignal.id,
              signal_name: routeSignal.signal_name,
              road_label: routeSignal.road_label,
              signal_lat: routeSignal.signal_lat,
              signal_lng: routeSignal.signal_lng,
              status: routeSignal.status,
              police_name: routeSignal.police_name,
              trip,
            });
          }
        });
      }
    });

    return Array.from(signalMap.values());
  }, [activeTrips]);

  const activeTripRoutes = useMemo(() => {
    return activeTrips.map((trip) => {
      let routePoints = [];

      if (trip.route_polyline) {
        try {
          const parsed = JSON.parse(trip.route_polyline);

          if (Array.isArray(parsed)) {
            routePoints = parsed.map((point) => [
              Number(point[0]),
              Number(point[1]),
            ]);
          }
        } catch (err) {
          routePoints = [];
        }
      }

      if (routePoints.length === 0) {
        routePoints = [
          [Number(trip.pickup_lat), Number(trip.pickup_lng)],
          [Number(trip.hospital_lat), Number(trip.hospital_lng)],
        ];
      }

      return {
        trip,
        routePoints,
      };
    });
  }, [activeTrips]);

  const mapCenter = useMemo(() => {
    if (isPolice && policeLocation) {
      return [policeLocation.lat, policeLocation.lng];
    }

    if (isPolice && policeTripAmbulanceMarkers.length > 0) {
      return [
        Number(policeTripAmbulanceMarkers[0].ambulance_current_lat),
        Number(policeTripAmbulanceMarkers[0].ambulance_current_lng),
      ];
    }

    if (isPolice && signals.length > 0) {
      return [Number(signals[0].lat), Number(signals[0].lng)];
    }

    if (isPolice && policeRouteSignals.length > 0) {
      return [
        Number(policeRouteSignals[0].signal_lat),
        Number(policeRouteSignals[0].signal_lng),
      ];
    }

    if (ambulanceMarkers.length > 0) {
      return [
        Number(ambulanceMarkers[0].current_lat),
        Number(ambulanceMarkers[0].current_lng),
      ];
    }

    return defaultCenter;
  }, [
    isPolice,
    policeLocation,
    policeTripAmbulanceMarkers,
    signals,
    policeRouteSignals,
    ambulanceMarkers,
  ]);

  return (
    <Layout>
      <div className="page">
        <h1>{isPolice ? "Traffic Police Live Map" : "Live Operations Map"}</h1>

        {isPolice ? (
          <p>
            Monitor your duty location, assigned signals, ambulance live
            location, and route alerts.
          </p>
        ) : (
          <p>
            Monitor ambulance live locations, hospitals, traffic signals, and
            active emergency routes.
          </p>
        )}

        {error && <div className="error-box">{error}</div>}

        {isPolice && !policeLocation && (
          <div className="error-box">
            Your police live location is not available. Go to My Profile, enter
            duty officer name, click Go On Duty, and allow location permission.
          </div>
        )}

        {isPolice && policeLocation && !policeLocation.is_on_duty && (
          <div className="error-box">
            You are currently off duty. Your last location may be visible, but
            new ambulance alerts will not be generated for you.
          </div>
        )}

        <div className="map-summary-grid">
          {isPolice && (
            <div className="map-summary-card">
              <h3>Police Location</h3>
              <p>{policeLocation ? "Visible" : "Not Set"}</p>
            </div>
          )}

          <div className="map-summary-card">
            <h3>Ambulances on Map</h3>
            <p>
              {isPolice
                ? policeTripAmbulanceMarkers.length
                : ambulanceMarkers.length}
            </p>
          </div>

          <div className="map-summary-card">
            <h3>{isPolice ? "Assigned Signals" : "Traffic Signals"}</h3>
            <p>{isPolice ? signals.length : signals.length}</p>
          </div>

          <div className="map-summary-card">
            <h3>Active Trips</h3>
            <p>{activeTrips.length}</p>
          </div>

          <div className="map-summary-card">
            <h3>Auto Refresh</h3>
            <p>5 sec</p>
          </div>
        </div>

        <div className="map-legend">
          {isPolice && <span>👮 Police Live Location</span>}
          <span>🚑 Ambulance</span>
          <span>📍 Pickup</span>
          {!isPolice && <span>🏥 Hospital</span>}
          <span>🚦 Traffic Signal</span>
          <span>🛣️ Active Route</span>
          <span>Auto-refresh: 5 seconds</span>
        </div>

        <div className="map-card">
          <MapContainer
            center={mapCenter}
            zoom={13}
            scrollWheelZoom={true}
            className="main-map"
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {isPolice && policeLocation && (
              <Marker
                key="police-live-location"
                position={[policeLocation.lat, policeLocation.lng]}
              >
                <Popup>
                  <b>👮 Police Live Location</b>
                  <br />
                  Officer: {policeLocation.officer_name}
                  <br />
                  Duty: {policeLocation.is_on_duty ? "On Duty" : "Off Duty"}
                  <br />
                  Location: {policeLocation.lat}, {policeLocation.lng}
                  <br />
                  Last Updated:{" "}
                  {policeLocation.last_location_at
                    ? new Date(
                        policeLocation.last_location_at
                      ).toLocaleString()
                    : "-"}
                </Popup>
              </Marker>
            )}

            {activeTripRoutes.map((item) => (
              <Polyline
                key={`route-${item.trip.id}`}
                positions={item.routePoints}
              />
            ))}

            {activeTrips.map((trip) => (
              <Marker
                key={`pickup-${trip.id}`}
                position={[Number(trip.pickup_lat), Number(trip.pickup_lng)]}
              >
                <Popup>
                  <b>📍 Pickup</b>
                  <br />
                  Ambulance: {trip.ambulance_number}
                  <br />
                  Pickup: {trip.pickup_address}
                  <br />
                  Hospital: {trip.hospital_name}
                </Popup>
              </Marker>
            ))}

            {!isPolice &&
              ambulanceMarkers.map((ambulance) => (
                <Marker
                  key={`ambulance-${ambulance.id}`}
                  position={[
                    Number(ambulance.current_lat),
                    Number(ambulance.current_lng),
                  ]}
                >
                  <Popup>
                    <b>🚑 Ambulance</b>
                    <br />
                    Vehicle: {ambulance.vehicle_number}
                    <br />
                    Type: {ambulance.ambulance_type}
                    <br />
                    Status: {ambulance.status}
                    <br />
                    Driver: {ambulance.driver_name || "-"}
                    <br />
                    Location: {ambulance.current_lat}, {ambulance.current_lng}
                  </Popup>
                </Marker>
              ))}

            {isPolice &&
              policeTripAmbulanceMarkers.map((trip) => (
                <Marker
                  key={`police-ambulance-${trip.id}`}
                  position={[
                    Number(trip.ambulance_current_lat),
                    Number(trip.ambulance_current_lng),
                  ]}
                >
                  <Popup>
                    <b>🚑 Ambulance</b>
                    <br />
                    Vehicle: {trip.ambulance_number}
                    <br />
                    Driver: {trip.ambulance_driver_name || "-"}
                    <br />
                    Status: {trip.status?.replaceAll("_", " ")}
                    <br />
                    Hospital: {trip.hospital_name}
                    <br />
                    Location: {trip.ambulance_current_lat},{" "}
                    {trip.ambulance_current_lng}
                  </Popup>
                </Marker>
              ))}

            {!isPolice &&
              hospitals.map((hospital) => (
                <Marker
                  key={`hospital-${hospital.id}`}
                  position={[Number(hospital.lat), Number(hospital.lng)]}
                >
                  <Popup>
                    <b>🏥 Hospital</b>
                    <br />
                    Name: {hospital.name}
                    <br />
                    Beds: {hospital.emergency_beds_available}
                    <br />
                    Trauma Ready: {hospital.trauma_ready ? "Yes" : "No"}
                    <br />
                    Status: {hospital.status}
                  </Popup>
                </Marker>
              ))}

            {signals.map((signal) => (
              <Marker
                key={`signal-${signal.id}`}
                position={[Number(signal.lat), Number(signal.lng)]}
              >
                <Popup>
                  <b>🚦 {isPolice ? "Assigned Signal" : "Traffic Signal"}</b>
                  <br />
                  Junction: {signal.junction_name}
                  <br />
                  Road: {signal.road_label || "-"}
                  <br />
                  Police: {signal.police_name || "-"}
                  <br />
                  Mode: {signal.control_mode}
                  <br />
                  Active: {signal.is_active ? "Yes" : "No"}
                </Popup>
              </Marker>
            ))}

            {isPolice &&
              policeRouteSignals.map((signal) => (
                <Marker
                  key={`police-route-signal-${signal.id}`}
                  position={[
                    Number(signal.signal_lat),
                    Number(signal.signal_lng),
                  ]}
                >
                  <Popup>
                    <b>🚦 Route Signal</b>
                    <br />
                    Junction: {signal.signal_name}
                    <br />
                    Road: {signal.road_label || "-"}
                    <br />
                    Route Signal Status: {signal.status}
                    <br />
                    Ambulance: {signal.trip.ambulance_number}
                  </Popup>
                </Marker>
              ))}
          </MapContainer>
        </div>

        <div className="table-card">
          <h2>{isPolice ? "Police Route Trip Summary" : "Active Trip Summary"}</h2>

          <table>
            <thead>
              <tr>
                <th>Ambulance</th>
                <th>Hospital</th>
                <th>Severity</th>
                <th>Status</th>
                <th>ETA</th>
                <th>Route Distance</th>
                <th>Route Signals</th>
                <th>Pickup</th>
              </tr>
            </thead>

            <tbody>
              {activeTrips.length === 0 ? (
                <tr>
                  <td colSpan="8" className="empty-cell">
                    No active trips.
                  </td>
                </tr>
              ) : (
                activeTrips.map((trip) => (
                  <tr key={trip.id}>
                    <td>{trip.ambulance_number}</td>
                    <td>{trip.hospital_name}</td>
                    <td>
                      <span className={`status-badge ${trip.severity}`}>
                        {trip.severity}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${trip.status}`}>
                        {trip.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td>
                      {trip.estimated_arrival_minutes
                        ? `${trip.estimated_arrival_minutes} min`
                        : "-"}
                    </td>
                    <td>
                      {trip.route_distance_km
                        ? `${trip.route_distance_km} km`
                        : "-"}
                    </td>
                    <td>
                      {trip.route_signals?.length
                        ? `${trip.route_signals.length} signal(s)`
                        : "-"}
                    </td>
                    <td>{trip.pickup_address}</td>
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

export default MapView;