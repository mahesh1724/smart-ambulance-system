import useActivityTracker from "../hooks/useActivityTracker";
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function Drivers() {
  const [drivers, setDrivers] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [trips, setTrips] = useState([]);

  const [selectedDriver, setSelectedDriver] = useState(null);
  const [selectedDriverAmbulance, setSelectedDriverAmbulance] = useState(null);
  const [selectedDriverTrips, setSelectedDriverTrips] = useState([]);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");
useActivityTracker("Drivers", "/drivers");
  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const getErrorMessage = (err, fallback) => {
    return (
      err.response?.data?.detail ||
      JSON.stringify(err.response?.data) ||
      fallback
    );
  };

  const sortDriversByEmployeeCode = (driverList) => {
    return [...driverList].sort((a, b) => {
      const codeA = a.employee_code || "";
      const codeB = b.employee_code || "";

      return codeA.localeCompare(codeB, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });
  };

  const fetchPageData = async () => {
    try {
      setLoading(true);
      setError("");

      const [driversResponse, ambulancesResponse, tripsResponse] =
        await Promise.allSettled([
          api.get("/users/?role=driver"),
          api.get("/ambulances/"),
          api.get("/trips/"),
        ]);

      if (driversResponse.status === "fulfilled") {
        setDrivers(
          sortDriversByEmployeeCode(normalizeList(driversResponse.value.data))
        );
      } else {
        setError(
          getErrorMessage(driversResponse.reason, "Failed to load drivers.")
        );
      }

      if (ambulancesResponse.status === "fulfilled") {
        setAmbulances(normalizeList(ambulancesResponse.value.data));
      }

      if (tripsResponse.status === "fulfilled") {
        setTrips(normalizeList(tripsResponse.value.data));
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load drivers page."));
    } finally {
      setLoading(false);
    }
  };

  const findAmbulanceForDriver = (driver) => {
    if (!driver) return null;

    if (driver.assigned_ambulance) {
      return driver.assigned_ambulance;
    }

    return (
      ambulances.find((ambulance) => {
        const ambulanceDriverId =
          ambulance.driver?.id || ambulance.driver || ambulance.driver_id;

        return String(ambulanceDriverId) === String(driver.id);
      }) || null
    );
  };

  const findTripsForDriver = (driver, ambulance) => {
    if (!driver) return [];

    return trips.filter((trip) => {
      const tripDriverId =
        trip.driver?.id ||
        trip.driver ||
        trip.driver_id ||
        trip.ambulance_driver_id;

      const tripAmbulanceId =
        trip.ambulance?.id || trip.ambulance || trip.ambulance_id;

      const tripAmbulanceNumber =
        trip.ambulance?.vehicle_number ||
        trip.ambulance_vehicle_number ||
        trip.vehicle_number;

      const driverMatched =
        tripDriverId && String(tripDriverId) === String(driver.id);

      const ambulanceMatchedById =
        ambulance?.id && tripAmbulanceId
          ? String(tripAmbulanceId) === String(ambulance.id)
          : false;

      const ambulanceMatchedByNumber =
        ambulance?.vehicle_number && tripAmbulanceNumber
          ? String(tripAmbulanceNumber).toLowerCase() ===
            String(ambulance.vehicle_number).toLowerCase()
          : false;

      return driverMatched || ambulanceMatchedById || ambulanceMatchedByNumber;
    });
  };

  const fetchDriverDetails = async (driverId) => {
    try {
      setDetailsLoading(true);
      setError("");

      const response = await api.get(`/users/${driverId}/`);
      const driverDetails = response.data;

      const ambulance = findAmbulanceForDriver(driverDetails);
      const driverTrips = findTripsForDriver(driverDetails, ambulance);

      setSelectedDriver(driverDetails);
      setSelectedDriverAmbulance(ambulance);
      setSelectedDriverTrips(driverTrips);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load driver details."));
    } finally {
      setDetailsLoading(false);
    }
  };

  const closePopup = () => {
    setSelectedDriver(null);
    setSelectedDriverAmbulance(null);
    setSelectedDriverTrips([]);
  };

  const getDriverProfileValue = (driver, fieldName) => {
    return driver?.driver_profile?.[fieldName] || driver?.[fieldName] || "-";
  };

  const getProfilePicture = (driver) => {
    return (
      driver?.profile_picture_url ||
      driver?.profile_picture ||
      null
    );
  };

  const getAadhaarStatus = (driver) => {
    const verified =
      driver?.driver_profile?.aadhaar_verified || driver?.aadhaar_verified;

    return verified ? "Verified" : "Pending";
  };

  const getFaceStatus = (driver) => {
    return (
      driver?.driver_profile?.face_verification_status ||
      driver?.face_verification_status ||
      "not_submitted"
    );
  };

  const getDutyStatus = (driver) => {
    const isOnDuty =
      driver?.driver_profile?.is_on_duty || driver?.is_on_duty || false;

    return isOnDuty ? "On Duty" : "Off Duty";
  };

  const getAmbulanceNumber = (driver, ambulance = null) => {
    return (
      ambulance?.vehicle_number ||
      driver?.assigned_ambulance?.vehicle_number ||
      driver?.ambulance_vehicle_number ||
      driver?.ambulance_number ||
      "-"
    );
  };

  const getLastLocation = (driver, ambulance = null) => {
    const lat =
      ambulance?.current_lat ||
      driver?.assigned_ambulance?.current_lat ||
      driver?.driver_profile?.last_duty_lat ||
      driver?.last_duty_lat;

    const lng =
      ambulance?.current_lng ||
      driver?.assigned_ambulance?.current_lng ||
      driver?.driver_profile?.last_duty_lng ||
      driver?.last_duty_lng;

    return {
      lat: lat || null,
      lng: lng || null,
    };
  };

  const getCompletedTripsCount = () => {
    return selectedDriverTrips.filter((trip) => {
      const status = String(trip.status || "").toLowerCase();

      return ["completed", "closed", "arrived", "finished", "done"].includes(
        status
      );
    }).length;
  };

  useEffect(() => {
    fetchPageData();
  }, []);

  const completedTripsCount = getCompletedTripsCount();

  const lastLocation =
    selectedDriver && getLastLocation(selectedDriver, selectedDriverAmbulance);

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>Drivers</h1>
            <p>Tap any driver ID to view full driver details in popup.</p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={fetchPageData}
          >
            Refresh
          </button>
        </div>

        {error && <div className="error-box">{error}</div>}

        {loading ? (
          <div className="table-card">
            <p>Loading drivers...</p>
          </div>
        ) : (
          <>
            <div className="table-card">
              <div className="dashboard-table-header">
                <div>
                  <h2>Driver ID Buttons</h2>
                  <p>Total Drivers: {drivers.length}</p>
                </div>
              </div>

              {drivers.length === 0 ? (
                <p>No drivers found. Create drivers from the Creation page.</p>
              ) : (
                <div className="driver-id-button-grid">
                  {drivers.map((driver, index) => (
                    <button
                      key={driver.id}
                      type="button"
                      className="driver-id-btn"
                      onClick={() => fetchDriverDetails(driver.id)}
                    >
                      <span>{index + 1}</span>
                      <strong>{driver.employee_code || "-"}</strong>
                      <small>{driver.full_name || "Driver"}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="table-card">
              <div className="dashboard-table-header">
                <div>
                  <h2>Drivers List</h2>
                  <p>Tap any row to open details popup.</p>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>S.No</th>
                    <th>Employee ID</th>
                    <th>Driver Name</th>
                    <th>Phone</th>
                    <th>Ambulance Number</th>
                    <th>Duty Status</th>
                  </tr>
                </thead>

                <tbody>
                  {drivers.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="empty-cell">
                        No drivers found.
                      </td>
                    </tr>
                  ) : (
                    drivers.map((driver, index) => {
                      const ambulance = findAmbulanceForDriver(driver);

                      return (
                        <tr
                          key={driver.id}
                          onClick={() => fetchDriverDetails(driver.id)}
                          style={{ cursor: "pointer" }}
                        >
                          <td>{index + 1}</td>
                          <td>{driver.employee_code || "-"}</td>
                          <td>{driver.full_name || "-"}</td>
                          <td>{driver.phone || "-"}</td>
                          <td>{getAmbulanceNumber(driver, ambulance)}</td>
                          <td>{getDutyStatus(driver)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {(selectedDriver || detailsLoading) && (
          <div className="driver-popup-overlay" onClick={closePopup}>
            <div
              className="driver-popup-card"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="driver-popup-header">
                <div>
                  <h2>Driver Details</h2>
                  <p>
                    {selectedDriver?.employee_code || "Loading..."}{" "}
                    {selectedDriver?.full_name
                      ? `- ${selectedDriver.full_name}`
                      : ""}
                  </p>
                </div>

                <button
                  type="button"
                  className="driver-popup-close"
                  onClick={closePopup}
                >
                  ×
                </button>
              </div>

              {detailsLoading ? (
                <p>Loading driver details...</p>
              ) : (
                selectedDriver && (
                  <>
                    <div className="driver-profile-top">
                      <div className="driver-profile-photo">
                        {getProfilePicture(selectedDriver) ? (
                          <img
                            src={getProfilePicture(selectedDriver)}
                            alt="Driver Profile"
                          />
                        ) : (
                          <span>
                            {(selectedDriver.full_name ||
  selectedDriver.employee_code ||
  "D")[0].toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div>
                        <h2>{selectedDriver.full_name || "-"}</h2>
                        <p>{selectedDriver.employee_code || "-"}</p>
                      </div>
                    </div>

                    <div className="driver-popup-summary-grid">
                      <div className="driver-summary-card">
                        <span>Completed Trips</span>
                        <strong>{completedTripsCount}</strong>
                      </div>

                      <div className="driver-summary-card">
                        <span>Duty Status</span>
                        <strong>{getDutyStatus(selectedDriver)}</strong>
                      </div>

                      <div className="driver-summary-card">
                        <span>Aadhaar Status</span>
                        <strong>{getAadhaarStatus(selectedDriver)}</strong>
                      </div>

                      <div className="driver-summary-card">
                        <span>Face Verification</span>
                        <strong>
                          {getFaceStatus(selectedDriver).replaceAll("_", " ")}
                        </strong>
                      </div>
                    </div>

                    <h3 className="popup-section-heading">Basic Details</h3>

                    <div className="role-profile-grid">
                      <div className="role-profile-item">
                        <span>Driver Name</span>
                        <b>{selectedDriver.full_name || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Employee ID</span>
                        <b>{selectedDriver.employee_code || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Phone</span>
                        <b>{selectedDriver.phone || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Email</span>
                        <b>{selectedDriver.email || "-"}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Aadhaar Number</span>
                        <b>
                          {getDriverProfileValue(
                            selectedDriver,
                            "aadhaar_number"
                          )}
                        </b>
                      </div>

                      <div className="role-profile-item">
                        <span>Native Location</span>
                        <b>
                          {getDriverProfileValue(
                            selectedDriver,
                            "native_location"
                          )}
                        </b>
                      </div>

                      <div className="role-profile-item full-width">
                        <span>Address</span>
                        <b>
                          {getDriverProfileValue(selectedDriver, "address")}
                        </b>
                      </div>
                    </div>

                    <h3 className="popup-section-heading">
                      Ambulance & Verification
                    </h3>

                    <div className="role-profile-grid">
                      <div className="role-profile-item">
                        <span>Ambulance Number</span>
                        <b>
                          {getAmbulanceNumber(
                            selectedDriver,
                            selectedDriverAmbulance
                          )}
                        </b>
                      </div>

                      <div className="role-profile-item">
                        <span>Duty Status</span>
                        <b>{getDutyStatus(selectedDriver)}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Aadhaar Verification</span>
                        <b>{getAadhaarStatus(selectedDriver)}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Face Verification</span>
                        <b>
                          <span
                            className={`status-badge ${getFaceStatus(
                              selectedDriver
                            )}`}
                          >
                            {getFaceStatus(selectedDriver).replaceAll("_", " ")}
                          </span>
                        </b>
                      </div>

                      <div className="role-profile-item">
                        <span>Completed Trips Count</span>
                        <b>{completedTripsCount}</b>
                      </div>

                      <div className="role-profile-item">
                        <span>Last Latitude / Longitude</span>
                        <b>
                          {lastLocation?.lat && lastLocation?.lng
                            ? `${lastLocation.lat}, ${lastLocation.lng}`
                            : "-"}
                        </b>
                      </div>
                    </div>

                    <h3 className="popup-section-heading">
                      Last Location Map
                    </h3>

                    {lastLocation?.lat && lastLocation?.lng ? (
                      <>
                        <div className="driver-location-map">
                          <iframe
                            title="Driver Last Location"
                            width="100%"
                            height="320"
                            style={{ border: 0, borderRadius: "16px" }}
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                              Number(lastLocation.lng) - 0.01
                            }%2C${Number(lastLocation.lat) - 0.01}%2C${
                              Number(lastLocation.lng) + 0.01
                            }%2C${
                              Number(lastLocation.lat) + 0.01
                            }&layer=mapnik&marker=${lastLocation.lat}%2C${
                              lastLocation.lng
                            }`}
                          />
                        </div>

                        <div className="form-actions">
                          <a
                            className="secondary-btn"
                            href={`https://www.google.com/maps?q=${lastLocation.lat},${lastLocation.lng}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open in Google Maps
                          </a>
                        </div>
                      </>
                    ) : (
                      <div className="error-box">
                        Last location is not available. Driver must start duty
                        or update location first.
                      </div>
                    )}

                    <div className="form-actions">
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={closePopup}
                      >
                        Close
                      </button>
                    </div>
                  </>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default Drivers;