import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

function AutoFollowAmbulance({ ambulancePosition, followEnabled }) {
  const map = useMap();

  useEffect(() => {
    if (followEnabled && ambulancePosition) {
      map.flyTo(ambulancePosition, 15, {
        animate: true,
        duration: 1.2,
      });
    }
  }, [ambulancePosition, followEnabled, map]);

  return null;
}

function TripRouteMap() {
  const { tripId } = useParams();

  const user = JSON.parse(localStorage.getItem("user"));
  const role = user?.is_superuser ? "admin" : user?.role;

  const [trip, setTrip] = useState(null);
  const [error, setError] = useState("");
  const [followAmbulance, setFollowAmbulance] = useState(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState("");

  const previousAmbulancePositionRef = useRef(null);

  const fetchTripData = async () => {
    try {
      const tripResponse = await api.get(`/trips/${tripId}/`);
      setTrip(tripResponse.data);
      setLastUpdatedAt(new Date().toLocaleTimeString());
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load trip route map.");
      }
    }
  };

  useEffect(() => {
    fetchTripData();

    const interval = setInterval(() => {
      fetchTripData();
    }, 5000);

    return () => clearInterval(interval);
  }, [tripId]);

  const visibleRouteSignals = useMemo(() => {
    if (!trip?.route_signals) return [];

    if (role === "police") {
      return trip.route_signals.filter(
        (item) =>
          item.police_user === user.id &&
          ["upcoming", "active"].includes(item.status)
      );
    }

    return trip.route_signals;
  }, [trip, role, user?.id]);

  const roadRoute = useMemo(() => {
    if (!trip) return [];

    if (trip.route_polyline) {
      try {
        const parsedRoute = JSON.parse(trip.route_polyline);

        if (Array.isArray(parsedRoute) && parsedRoute.length > 0) {
          return parsedRoute.map((point) => [Number(point[0]), Number(point[1])]);
        }
      } catch (err) {
        // fallback below
      }
    }

    return [
      [Number(trip.pickup_lat), Number(trip.pickup_lng)],
      [Number(trip.hospital_lat), Number(trip.hospital_lng)],
    ];
  }, [trip]);

  if (error) {
    return (
      <Layout>
        <div className="page">
          <h1>Trip Route Map</h1>
          <div className="error-box">{error}</div>
        </div>
      </Layout>
    );
  }

  if (!trip) {
    return (
      <Layout>
        <div className="page">
          <h1>Trip Route Map</h1>
          <div className="table-card">
            <p>Loading trip route...</p>
          </div>
        </div>
      </Layout>
    );
  }

  const pickupPosition = [Number(trip.pickup_lat), Number(trip.pickup_lng)];
  const hospitalPosition = [Number(trip.hospital_lat), Number(trip.hospital_lng)];

  const hasAmbulanceLocation =
    trip.ambulance_current_lat && trip.ambulance_current_lng;

  const ambulancePosition = hasAmbulanceLocation
    ? [Number(trip.ambulance_current_lat), Number(trip.ambulance_current_lng)]
    : null;

  const mapCenter = ambulancePosition || pickupPosition;

  const previousAmbulancePosition = previousAmbulancePositionRef.current;

  if (ambulancePosition) {
    previousAmbulancePositionRef.current = ambulancePosition;
  }

  const movementLine =
    previousAmbulancePosition && ambulancePosition
      ? [previousAmbulancePosition, ambulancePosition]
      : [];

  return (
    <Layout>
      <div className="page">
        <h1>Live Trip Route Map</h1>

        <p>
          {role === "police"
            ? "You can view this ambulance only while your assigned route signal is upcoming or active."
            : "Real route from pickup location to destination hospital. Ambulance location auto-refreshes every 5 seconds."}
        </p>

        <div className="route-info-grid">
          <div className="route-info-card">
            <h3>Ambulance</h3>
            <p>{trip.ambulance_number}</p>
          </div>

          <div className="route-info-card">
            <h3>Hospital</h3>
            <p>{trip.hospital_name}</p>
          </div>

          <div className="route-info-card">
            <h3>Distance</h3>
            <p>{trip.route_distance_km ? `${trip.route_distance_km} km` : "-"}</p>
          </div>

          <div className="route-info-card">
            <h3>ETA</h3>
            <p>
              {trip.estimated_arrival_minutes
                ? `${trip.estimated_arrival_minutes} min`
                : "-"}
            </p>
          </div>
        </div>

        <div className="route-info-grid">
          <div className="route-info-card">
            <h3>Severity</h3>
            <p>{trip.severity}</p>
          </div>

          <div className="route-info-card">
            <h3>Trip Status</h3>
            <p>{trip.status.replaceAll("_", " ")}</p>
          </div>

          <div className="route-info-card">
            <h3>Route Signals</h3>
            <p>{visibleRouteSignals.length}</p>
          </div>

          <div className="route-info-card">
            <h3>Last Refresh</h3>
            <p>{lastUpdatedAt || "-"}</p>
          </div>
        </div>

        <div className="map-control-panel">
          <button
            type="button"
            className={followAmbulance ? "live-btn" : "secondary-btn"}
            onClick={() => setFollowAmbulance((previous) => !previous)}
          >
            {followAmbulance ? "Auto-Follow: ON" : "Auto-Follow: OFF"}
          </button>

          <span>
            Ambulance GPS:{" "}
            {ambulancePosition
              ? `${trip.ambulance_current_lat}, ${trip.ambulance_current_lng}`
              : "Not received yet"}
          </span>
        </div>

        <div className="map-legend">
          <span>🚑 Ambulance</span>
          <span>📍 Pickup</span>
          <span>🏥 Hospital</span>
          <span>🚦 Route Signal</span>
          <span>🛣️ Real backend route</span>
          <span>Auto-refresh: 5 seconds</span>
        </div>

        <div className="map-card">
          <MapContainer
            center={mapCenter}
            zoom={14}
            scrollWheelZoom={true}
            className="main-map"
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <AutoFollowAmbulance
              ambulancePosition={ambulancePosition}
              followEnabled={followAmbulance}
            />

            {roadRoute.length > 0 && (
              <Polyline
                positions={roadRoute}
                pathOptions={{
                  weight: 6,
                }}
              />
            )}

            {movementLine.length > 0 && (
              <Polyline
                positions={movementLine}
                pathOptions={{
                  weight: 4,
                  dashArray: "8",
                }}
              />
            )}

            <Marker position={pickupPosition}>
              <Popup>
                <b>📍 Pickup Location</b>
                <br />
                {trip.pickup_address}
                <br />
                {trip.pickup_lat}, {trip.pickup_lng}
              </Popup>
            </Marker>

            <Marker position={hospitalPosition}>
              <Popup>
                <b>🏥 Destination Hospital</b>
                <br />
                {trip.hospital_name}
                <br />
                {trip.hospital_lat}, {trip.hospital_lng}
              </Popup>
            </Marker>

            {ambulancePosition && (
              <Marker position={ambulancePosition}>
                <Popup>
                  <b>🚑 Ambulance Live Location</b>
                  <br />
                  Vehicle: {trip.ambulance_number}
                  <br />
                  Status: {trip.status}
                  <br />
                  Location: {trip.ambulance_current_lat},{" "}
                  {trip.ambulance_current_lng}
                </Popup>
              </Marker>
            )}

            {visibleRouteSignals.map((routeSignal) => (
              <Marker
                key={routeSignal.id}
                position={[
                  Number(routeSignal.signal_lat),
                  Number(routeSignal.signal_lng),
                ]}
              >
                <Popup>
                  <b>🚦 Route Signal</b>
                  <br />
                  Signal: {routeSignal.signal_name}
                  <br />
                  Road: {routeSignal.road_label || "-"}
                  <br />
                  Police: {routeSignal.police_name || "-"}
                  <br />
                  Status: {routeSignal.status}
                  <br />
                  Distance From Pickup:{" "}
                  {routeSignal.distance_from_pickup_km || "-"} km
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        <div className="table-card">
          <h2>{role === "police" ? "My Route Signal Access" : "Route Signals"}</h2>

          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Signal</th>
                <th>Road</th>
                <th>Police</th>
                <th>Distance From Pickup</th>
                <th>Status</th>
                <th>Alert Created</th>
              </tr>
            </thead>

            <tbody>
              {visibleRouteSignals.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-cell">
                    No active route signal access available.
                  </td>
                </tr>
              ) : (
                visibleRouteSignals.map((routeSignal) => (
                  <tr key={routeSignal.id}>
                    <td>{routeSignal.sequence_order}</td>
                    <td>{routeSignal.signal_name}</td>
                    <td>{routeSignal.road_label || "-"}</td>
                    <td>{routeSignal.police_name || "-"}</td>
                    <td>
                      {routeSignal.distance_from_pickup_km
                        ? `${routeSignal.distance_from_pickup_km} km`
                        : "-"}
                    </td>
                    <td>
                      <span className={`status-badge ${routeSignal.status}`}>
                        {routeSignal.status}
                      </span>
                    </td>
                    <td>{routeSignal.alert_created ? "Yes" : "No"}</td>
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

export default TripRouteMap;