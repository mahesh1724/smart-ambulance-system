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
  const isHeadPolice = role === "head_police";
  const isHeadAmbulances = role === "head_ambulances";
  const isHeadHospitals = role === "head_hospitals";
  const isAdminOrDispatcher = role === "admin" || role === "dispatcher";

  const defaultCenter = [16.5062, 80.648];

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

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
      const freshRole = freshUser?.is_superuser
        ? "admin"
        : freshUser?.role || role;

      if (freshRole === "police") {
        const [tripResult, signalResult] = await Promise.allSettled([
          api.get("/trips/"),
          api.get("/signals/"),
        ]);

        setTrips(
          tripResult.status === "fulfilled"
            ? normalizeList(tripResult.value.data)
            : []
        );

        setSignals(
          signalResult.status === "fulfilled"
            ? normalizeList(signalResult.value.data)
            : []
        );

        setAmbulances([]);
        setHospitals([]);
        return;
      }

      if (freshRole === "head_police") {
        const [signalResult, tripResult] = await Promise.allSettled([
          api.get("/signals/"),
          api.get("/trips/"),
        ]);

        const allSignals =
          signalResult.status === "fulfilled"
            ? normalizeList(signalResult.value.data)
            : [];

        setSignals(allSignals.filter((signal) => signal.is_active));
        setTrips(
          tripResult.status === "fulfilled"
            ? normalizeList(tripResult.value.data)
            : []
        );
        setAmbulances([]);
        setHospitals([]);
        return;
      }

      if (freshRole === "head_ambulances") {
        const [ambulanceResult, tripResult] = await Promise.allSettled([
          api.get("/ambulances/"),
          api.get("/trips/"),
        ]);

        const allAmbulances =
          ambulanceResult.status === "fulfilled"
            ? normalizeList(ambulanceResult.value.data)
            : [];

        setAmbulances(
          allAmbulances.filter((ambulance) => {
            const hasLocation = ambulance.current_lat && ambulance.current_lng;
            const status = String(ambulance.status || "").toLowerCase();
            return hasLocation && status !== "offline" && status !== "inactive";
          })
        );

        setTrips(
          tripResult.status === "fulfilled"
            ? normalizeList(tripResult.value.data)
            : []
        );
        setHospitals([]);
        setSignals([]);
        return;
      }

      if (freshRole === "head_hospitals") {
        const [hospitalResult, tripResult] = await Promise.allSettled([
          api.get("/hospitals/"),
          api.get("/trips/"),
        ]);

        const allHospitals =
          hospitalResult.status === "fulfilled"
            ? normalizeList(hospitalResult.value.data)
            : [];

        setHospitals(
          allHospitals.filter((hospital) => hospital.lat && hospital.lng)
        );
        setTrips(
          tripResult.status === "fulfilled"
            ? normalizeList(tripResult.value.data)
            : []
        );
        setAmbulances([]);
        setSignals([]);
        return;
      }

      const [ambulanceResult, hospitalResult, signalResult, tripResult] =
        await Promise.allSettled([
          api.get("/ambulances/"),
          api.get("/hospitals/"),
          api.get("/signals/"),
          api.get("/trips/"),
        ]);

      setAmbulances(
        ambulanceResult.status === "fulfilled"
          ? normalizeList(ambulanceResult.value.data)
          : []
      );

      setHospitals(
        hospitalResult.status === "fulfilled"
          ? normalizeList(hospitalResult.value.data)
          : []
      );

      setSignals(
        signalResult.status === "fulfilled"
          ? normalizeList(signalResult.value.data)
          : []
      );

      setTrips(
        tripResult.status === "fulfilled"
          ? normalizeList(tripResult.value.data)
          : []
      );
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
    (trip) => !["closed", "cancelled", "arrived"].includes(trip.status)
  );

  const ambulanceMarkers = ambulances.filter(
    (ambulance) => ambulance.current_lat && ambulance.current_lng
  );

  const hospitalMarkers = hospitals.filter(
    (hospital) => hospital.lat && hospital.lng
  );

  const signalMarkers = signals.filter((signal) => signal.lat && signal.lng);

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
    if (isHeadHospitals) return [];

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

      if (
        routePoints.length === 0 &&
        trip.pickup_lat &&
        trip.pickup_lng &&
        trip.hospital_lat &&
        trip.hospital_lng
      ) {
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
  }, [activeTrips, isHeadHospitals]);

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

    if ((isPolice || isHeadPolice) && signalMarkers.length > 0) {
      return [Number(signalMarkers[0].lat), Number(signalMarkers[0].lng)];
    }

    if (isPolice && policeRouteSignals.length > 0) {
      return [
        Number(policeRouteSignals[0].signal_lat),
        Number(policeRouteSignals[0].signal_lng),
      ];
    }

    if (isHeadAmbulances && ambulanceMarkers.length > 0) {
      return [
        Number(ambulanceMarkers[0].current_lat),
        Number(ambulanceMarkers[0].current_lng),
      ];
    }

    if (isHeadHospitals && hospitalMarkers.length > 0) {
      return [Number(hospitalMarkers[0].lat), Number(hospitalMarkers[0].lng)];
    }

    if (ambulanceMarkers.length > 0) {
      return [
        Number(ambulanceMarkers[0].current_lat),
        Number(ambulanceMarkers[0].current_lng),
      ];
    }

    if (hospitalMarkers.length > 0) {
      return [Number(hospitalMarkers[0].lat), Number(hospitalMarkers[0].lng)];
    }

    if (signalMarkers.length > 0) {
      return [Number(signalMarkers[0].lat), Number(signalMarkers[0].lng)];
    }

    return defaultCenter;
  }, [
    isPolice,
    isHeadPolice,
    isHeadAmbulances,
    isHeadHospitals,
    policeLocation,
    policeTripAmbulanceMarkers,
    signalMarkers,
    policeRouteSignals,
    ambulanceMarkers,
    hospitalMarkers,
  ]);

  const pageTitle = () => {
    if (isPolice) return "Traffic Police Live Map";
    if (isHeadPolice) return "Head Police Live Map";
    if (isHeadAmbulances) return "Head Ambulances Live Map";
    if (isHeadHospitals) return "Head Hospitals Live Map";
    return "Live Operations Map";
  };

  const pageDescription = () => {
    if (isPolice) {
      return "Monitor your duty location, assigned signals, ambulance live location, and route alerts.";
    }

    if (isHeadPolice) {
      return "Monitor all active traffic signals and active emergency routes.";
    }

    if (isHeadAmbulances) {
      return "Monitor all active ambulances with live locations.";
    }

    if (isHeadHospitals) {
      return "Monitor all hospitals on the live map.";
    }

    return "Monitor ambulance live locations, hospitals, traffic signals, and active emergency routes.";
  };

  const showAmbulances = isAdminOrDispatcher || isHeadAmbulances;
  const showHospitals = isAdminOrDispatcher || isHeadHospitals;
  const showSignals = isAdminOrDispatcher || isHeadPolice || isPolice;
  const showRoutes = isAdminOrDispatcher || isHeadAmbulances || isHeadPolice || isPolice;
  const showPickups = showRoutes;
  const showTripTable = !isHeadHospitals;

  return (
    <Layout>
      <div className="page">
        <h1>{pageTitle()}</h1>
        <p>{pageDescription()}</p>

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

          {(isAdminOrDispatcher || isHeadAmbulances || isPolice) && (
            <div className="map-summary-card">
              <h3>Ambulances on Map</h3>
              <p>
                {isPolice
                  ? policeTripAmbulanceMarkers.length
                  : ambulanceMarkers.length}
              </p>
            </div>
          )}

          {(isAdminOrDispatcher || isHeadHospitals) && (
            <div className="map-summary-card">
              <h3>Hospitals on Map</h3>
              <p>{hospitalMarkers.length}</p>
            </div>
          )}

          {(isAdminOrDispatcher || isHeadPolice || isPolice) && (
            <div className="map-summary-card">
              <h3>{isHeadPolice ? "Active Police Signals" : "Traffic Signals"}</h3>
              <p>{signalMarkers.length}</p>
            </div>
          )}

          {!isHeadHospitals && (
            <div className="map-summary-card">
              <h3>Active Trips</h3>
              <p>{activeTrips.length}</p>
            </div>
          )}

          <div className="map-summary-card">
            <h3>Auto Refresh</h3>
            <p>5 sec</p>
          </div>
        </div>

        <div className="map-legend">
          {isPolice && <span>👮 Police Live Location</span>}
          {(showAmbulances || isPolice) && <span>🚑 Ambulance</span>}
          {showPickups && <span>📍 Pickup</span>}
          {showHospitals && <span>🏥 Hospital</span>}
          {showSignals && <span>🚦 Traffic Signal</span>}
          {showRoutes && <span>🛣️ Active Route</span>}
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

            {showRoutes &&
              activeTripRoutes.map(
                (item) =>
                  item.routePoints.length > 0 && (
                    <Polyline
                      key={`route-${item.trip.id}`}
                      positions={item.routePoints}
                    />
                  )
              )}

            {showPickups &&
              activeTrips
                .filter((trip) => trip.pickup_lat && trip.pickup_lng)
                .map((trip) => (
                  <Marker
                    key={`pickup-${trip.id}`}
                    position={[Number(trip.pickup_lat), Number(trip.pickup_lng)]}
                  >
                    <Popup>
                      <b>📍 Pickup</b>
                      <br />
                      Ambulance: {trip.ambulance_number || "-"}
                      <br />
                      Pickup: {trip.pickup_address || "-"}
                      <br />
                      Hospital: {trip.hospital_name || "-"}
                    </Popup>
                  </Marker>
                ))}

            {showAmbulances &&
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

            {showHospitals &&
              hospitalMarkers.map((hospital) => (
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

            {showSignals &&
              signalMarkers.map((signal) => (
                <Marker
                  key={`signal-${signal.id}`}
                  position={[Number(signal.lat), Number(signal.lng)]}
                >
                  <Popup>
                    <b>
                      🚦 {isHeadPolice ? "Active Police Signal" : "Traffic Signal"}
                    </b>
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

        {isHeadHospitals && (
          <div className="table-card">
            <h2>Hospital Summary</h2>

            <table>
              <thead>
                <tr>
                  <th>Hospital</th>
                  <th>Beds</th>
                  <th>Trauma Ready</th>
                  <th>Status</th>
                  <th>Latitude</th>
                  <th>Longitude</th>
                </tr>
              </thead>

              <tbody>
                {hospitalMarkers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-cell">
                      No hospitals found on map.
                    </td>
                  </tr>
                ) : (
                  hospitalMarkers.map((hospital) => (
                    <tr key={hospital.id}>
                      <td>{hospital.name}</td>
                      <td>{hospital.emergency_beds_available ?? "-"}</td>
                      <td>{hospital.trauma_ready ? "Yes" : "No"}</td>
                      <td>
                        <span className={`status-badge ${hospital.status}`}>
                          {hospital.status || "-"}
                        </span>
                      </td>
                      <td>{hospital.lat}</td>
                      <td>{hospital.lng}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {isHeadPolice && (
          <div className="table-card">
            <h2>Active Police Signals</h2>

            <table>
              <thead>
                <tr>
                  <th>Junction</th>
                  <th>Road</th>
                  <th>Police</th>
                  <th>Police Duty</th>
                  <th>Control Mode</th>
                  <th>Status</th>
                  <th>Latitude</th>
                  <th>Longitude</th>
                </tr>
              </thead>

              <tbody>
                {signalMarkers.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="empty-cell">
                      No active traffic signals found.
                    </td>
                  </tr>
                ) : (
                  signalMarkers.map((signal) => (
                    <tr key={signal.id}>
                      <td>{signal.junction_name}</td>
                      <td>{signal.road_label || "-"}</td>
                      <td>{signal.police_name || "-"}</td>
                      <td>
                        {signal.police_user ? (
                          <span
                            className={
                              signal.police_is_on_duty ? "check-ok" : "check-bad"
                            }
                          >
                            {signal.police_is_on_duty ? "On Duty" : "Off Duty"}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${signal.control_mode}`}>
                          {signal.control_mode || "-"}
                        </span>
                      </td>
                      <td>{signal.is_active ? "Active" : "Inactive"}</td>
                      <td>{signal.lat}</td>
                      <td>{signal.lng}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {isHeadAmbulances && (
          <div className="table-card">
            <h2>Active Ambulances</h2>

            <table>
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Driver</th>
                  <th>Latitude</th>
                  <th>Longitude</th>
                  <th>Last Ping</th>
                </tr>
              </thead>

              <tbody>
                {ambulanceMarkers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="empty-cell">
                      No active ambulances found on map.
                    </td>
                  </tr>
                ) : (
                  ambulanceMarkers.map((ambulance) => (
                    <tr key={ambulance.id}>
                      <td>{ambulance.vehicle_number || "-"}</td>
                      <td>{ambulance.ambulance_type || "-"}</td>
                      <td>
                        <span className={`status-badge ${ambulance.status}`}>
                          {ambulance.status || "-"}
                        </span>
                      </td>
                      <td>{ambulance.driver_name || "-"}</td>
                      <td>{ambulance.current_lat || "-"}</td>
                      <td>{ambulance.current_lng || "-"}</td>
                      <td>
                        {ambulance.last_ping_at
                          ? new Date(ambulance.last_ping_at).toLocaleString()
                          : "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {showTripTable && !isHeadPolice && !isHeadAmbulances && (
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
                          {trip.status?.replaceAll("_", " ")}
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
        )}
      </div>
    </Layout>
  );
}

export default MapView;
