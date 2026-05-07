import { useEffect, useMemo, useState } from "react";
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

function MapFlyToHospital({ selectedHospital }) {
  const map = useMap();

  useEffect(() => {
    if (selectedHospital?.lat && selectedHospital?.lng) {
      map.flyTo(
        [Number(selectedHospital.lat), Number(selectedHospital.lng)],
        16,
        {
          duration: 1.1,
        }
      );
    }
  }, [selectedHospital, map]);

  return null;
}

function PublicHospitals() {
  const defaultMapCenter = {
    lat: 16.5062,
    lng: 80.648,
  };

  const [hospitals, setHospitals] = useState([]);
  const [selectedHospital, setSelectedHospital] = useState(null);

  const [searchText, setSearchText] = useState("");
  const [traumaOnly, setTraumaOnly] = useState(false);
  const [bedsOnly, setBedsOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchHospitals = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.get("/hospitals/public-availability/");
      const hospitalList = Array.isArray(response.data) ? response.data : [];

      setHospitals(hospitalList);

      const firstHospitalWithLocation = hospitalList.find(
        (hospital) => hospital.lat && hospital.lng
      );

      if (firstHospitalWithLocation) {
        setSelectedHospital(firstHospitalWithLocation);
      }
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load hospital availability.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHospitals();
  }, []);

  const filteredHospitals = useMemo(() => {
    const query = searchText.trim().toLowerCase();

    return hospitals.filter((hospital) => {
      const matchesSearch =
        !query ||
        hospital.name?.toLowerCase().includes(query) ||
        hospital.address?.toLowerCase().includes(query) ||
        hospital.contact_phone?.toLowerCase().includes(query) ||
        hospital.emergency_contact_name?.toLowerCase().includes(query);

      const matchesTrauma = !traumaOnly || hospital.trauma_ready;
      const matchesBeds =
        !bedsOnly || Number(hospital.emergency_beds_available || 0) > 0;

      return matchesSearch && matchesTrauma && matchesBeds;
    });
  }, [hospitals, searchText, traumaOnly, bedsOnly]);

  const hospitalsWithLocation = filteredHospitals.filter(
    (hospital) => hospital.lat && hospital.lng
  );

  const totalBeds = filteredHospitals.reduce((total, hospital) => {
    return total + Number(hospital.emergency_beds_available || 0);
  }, 0);

  const traumaReadyCount = filteredHospitals.filter(
    (hospital) => hospital.trauma_ready
  ).length;

  const activeHospitalCount = filteredHospitals.filter(
    (hospital) => hospital.status === "active"
  ).length;

  const getMapCenter = () => {
    if (selectedHospital?.lat && selectedHospital?.lng) {
      return [Number(selectedHospital.lat), Number(selectedHospital.lng)];
    }

    const firstHospital = hospitalsWithLocation[0];

    if (firstHospital?.lat && firstHospital?.lng) {
      return [Number(firstHospital.lat), Number(firstHospital.lng)];
    }

    return [defaultMapCenter.lat, defaultMapCenter.lng];
  };

  const handleViewOnLeafletMap = (hospital) => {
    if (!hospital.lat || !hospital.lng) {
      setError("This hospital does not have latitude and longitude.");
      return;
    }

    setError("");
    setSelectedHospital(hospital);
    setMessage(`${hospital.name} is now selected on the map.`);

    setTimeout(() => {
      const mapElement = document.getElementById("public-hospitals-leaflet-map");

      if (mapElement) {
        mapElement.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
    }, 120);
  };

  const clearFilters = () => {
    setSearchText("");
    setTraumaOnly(false);
    setBedsOnly(false);
    setMessage("");
    setError("");
  };

  return (
    <Layout>
      <div className="page public-hospitals-page">
        <div className="public-hospitals-hero">
          <div>
            <span className="patient-profile-kicker">
              Public Hospital Availability
            </span>
            <h1>Hospitals Availability</h1>
            <p>
              View nearby hospitals, emergency bed availability, trauma readiness,
              and hospital locations directly inside the system using Leaflet map.
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={fetchHospitals}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh Hospitals"}
          </button>
        </div>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="public-hospital-summary-grid">
          <div className="public-hospital-summary-card">
            <span>Total Hospitals</span>
            <b>{filteredHospitals.length}</b>
          </div>

          <div className="public-hospital-summary-card">
            <span>Active Hospitals</span>
            <b>{activeHospitalCount}</b>
          </div>

          <div className="public-hospital-summary-card">
            <span>Emergency Beds</span>
            <b>{totalBeds}</b>
          </div>

          <div className="public-hospital-summary-card">
            <span>Trauma Ready</span>
            <b>{traumaReadyCount}</b>
          </div>
        </div>

        <div className="form-card public-hospital-filter-card">
          <div>
            <h2>Search Hospitals</h2>
            <p>
              Search by hospital name, address, contact number, or emergency
              contact person.
            </p>
          </div>

          <div className="public-hospital-filter-grid">
            <div>
              <label>Search</label>
              <input
                type="text"
                value={searchText}
                placeholder="Search hospital, address, phone"
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>

            <label className="checkbox-row public-hospital-check">
              <input
                type="checkbox"
                checked={traumaOnly}
                onChange={(e) => setTraumaOnly(e.target.checked)}
              />
              <span>Trauma ready only</span>
            </label>

            <label className="checkbox-row public-hospital-check">
              <input
                type="checkbox"
                checked={bedsOnly}
                onChange={(e) => setBedsOnly(e.target.checked)}
              />
              <span>Beds available only</span>
            </label>

            <button
              type="button"
              className="secondary-btn"
              onClick={clearFilters}
            >
              Clear Filters
            </button>
          </div>
        </div>

        <div className="form-card public-hospitals-map-card">
          <div className="public-hospitals-map-header">
            <div>
              <h2>Hospital Location Map</h2>
              <p>
                Click “View on Map” from the hospital list to move this Leaflet
                map to that hospital location.
              </p>
            </div>

            {selectedHospital && (
              <div className="public-selected-hospital-pill">
                <span>Selected</span>
                <b>{selectedHospital.name}</b>
              </div>
            )}
          </div>

          <div
            id="public-hospitals-leaflet-map"
            className="public-hospitals-map-wrapper"
          >
            <MapContainer
              center={getMapCenter()}
              zoom={13}
              scrollWheelZoom
              className="public-hospitals-leaflet-map"
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapFlyToHospital selectedHospital={selectedHospital} />

              {hospitalsWithLocation.map((hospital) => (
                <Marker
                  key={hospital.id}
                  position={[Number(hospital.lat), Number(hospital.lng)]}
                  eventHandlers={{
                    click: () => setSelectedHospital(hospital),
                  }}
                >
                  <Popup>
                    <div className="leaflet-popup-card">
                      <h3>{hospital.name}</h3>
                      <p>{hospital.address || "-"}</p>
                      <p>
                        <b>Beds:</b>{" "}
                        {hospital.emergency_beds_available ?? 0}
                      </p>
                      <p>
                        <b>Trauma Ready:</b>{" "}
                        {hospital.trauma_ready ? "Yes" : "No"}
                      </p>
                      <p>
                        <b>Phone:</b> {hospital.contact_phone || "-"}
                      </p>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>

        <div className="table-card public-hospitals-table">
          <div className="table-header">
            <div>
              <h2>Available Hospitals</h2>
              <p>
                Hospital location opens inside this page using Leaflet map only.
              </p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Hospital</th>
                <th>Address</th>
                <th>Phone</th>
                <th>Emergency Contact</th>
                <th>Beds</th>
                <th>Trauma Ready</th>
                <th>Status</th>
                <th>Map</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="empty-cell">
                    Loading hospitals...
                  </td>
                </tr>
              ) : filteredHospitals.length === 0 ? (
                <tr>
                  <td colSpan="8" className="empty-cell">
                    No hospitals found.
                  </td>
                </tr>
              ) : (
                filteredHospitals.map((hospital) => (
                  <tr key={hospital.id}>
                    <td>
                      <b>{hospital.name}</b>
                      <br />
                      <small>{hospital.hospital_code || "-"}</small>
                    </td>

                    <td>{hospital.address || "-"}</td>

                    <td>{hospital.contact_phone || "-"}</td>

                    <td>
                      {hospital.emergency_contact_name || "-"}
                      <br />
                      <small>{hospital.contact_phone || "-"}</small>
                    </td>

                    <td>
                      <span
                        className={
                          Number(hospital.emergency_beds_available || 0) > 0
                            ? "check-ok"
                            : "check-bad"
                        }
                      >
                        {hospital.emergency_beds_available ?? 0}
                      </span>
                    </td>

                    <td>
                      <span
                        className={
                          hospital.trauma_ready ? "check-ok" : "check-bad"
                        }
                      >
                        {hospital.trauma_ready ? "Yes" : "No"}
                      </span>
                    </td>

                    <td>
                      <span className={`status-badge ${hospital.status}`}>
                        {hospital.status || "-"}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => handleViewOnLeafletMap(hospital)}
                        disabled={!hospital.lat || !hospital.lng}
                      >
                        View on Map
                      </button>
                    </td>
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

export default PublicHospitals;