import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function Trips() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const storedUser = JSON.parse(localStorage.getItem("user"));
  const storedRole = storedUser?.is_superuser ? "admin" : storedUser?.role;

  const [currentUser, setCurrentUser] = useState(storedUser);

  const role = currentUser?.is_superuser
    ? "admin"
    : currentUser?.role || storedRole;

  const assignedAmbulance =
    currentUser?.assigned_ambulance || storedUser?.assigned_ambulance;

  const [trips, setTrips] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [hospitals, setHospitals] = useState([]);

  const [activeTrackingTripId, setActiveTrackingTripId] = useState("");
  const [tracking, setTracking] = useState(false);

  const trackingIntervalRef = useRef(null);
  const activeTrackingTripIdRef = useRef("");

  const [bookingPrefill, setBookingPrefill] = useState(null);

  const [formData, setFormData] = useState({
    ambulance: "",
    patient_reference: "",
    severity: "serious",
    pickup_address: "",
    pickup_lat: "",
    pickup_lng: "",
    destination_hospital: "",
    estimated_arrival_minutes: "",
  });

  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [statusLoadingId, setStatusLoadingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isDriver = role === "driver";
  const isHospital = role === "hospital";

  const MIN_HOSPITAL_BEDS_TO_SHOW = 1;

  const activeDriverTripStatuses = [
    "created",
    "en_route_pickup",
    "en_route_hospital",
  ];

  const stopTrackingStatuses = ["arrived", "closed", "cancelled"];

  const getCurrentDateTimeISOString = () => {
    return new Date().toISOString();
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

  const fetchTrips = async () => {
    try {
      const response = await api.get("/trips/");
      setTrips(response.data);
      return response.data;
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load trips.");
      }

      return [];
    }
  };

  const fetchAmbulances = async () => {
    try {
      const response = await api.get("/ambulances/");

      if (role === "driver") {
        if (assignedAmbulance) {
          setAmbulances([assignedAmbulance]);

          setFormData((previous) => ({
            ...previous,
            ambulance: assignedAmbulance.id,
          }));
        } else {
          setAmbulances([]);
          setError("No ambulance assigned to this driver.");
        }
      } else {
        setAmbulances(response.data);
      }
    } catch (err) {
      setError("Failed to load ambulances.");
    }
  };

  const fetchHospitals = async () => {
    try {
      const response = await api.get("/hospitals/");

      const hospitalsWithAvailableBeds = response.data.filter(
        (hospital) =>
          Number(hospital.emergency_beds_available || 0) >=
          MIN_HOSPITAL_BEDS_TO_SHOW
      );

      if (isHospital && currentUser?.linked_entity_id) {
        const linkedHospitals = hospitalsWithAvailableBeds.filter(
          (hospital) =>
            String(hospital.id) === String(currentUser.linked_entity_id)
        );

        setHospitals(linkedHospitals);

        if (linkedHospitals.length > 0) {
          setFormData((previous) => ({
            ...previous,
            destination_hospital: linkedHospitals[0].id,
          }));
        } else {
          setFormData((previous) => ({
            ...previous,
            destination_hospital: "",
          }));

          setError(
            "Your linked hospital has no emergency beds available. Please update bed availability before creating a trip."
          );
        }
      } else {
        setHospitals(hospitalsWithAvailableBeds);
      }

      return hospitalsWithAvailableBeds;
    } catch (err) {
      setError("Failed to load hospitals.");
      return [];
    }
  };

  const driverProfile = currentUser?.driver_profile;

  const isOnDuty = Boolean(driverProfile?.is_on_duty);
  const profilePictureUploaded = Boolean(currentUser?.profile_picture_url);
  const profilePictureLocked = Boolean(currentUser?.profile_picture_locked);
  const aadhaarVerified = Boolean(driverProfile?.aadhaar_verified);

  const aadhaarNameMatched =
    driverProfile?.aadhaar_verified_name &&
    currentUser?.full_name &&
    driverProfile.aadhaar_verified_name.trim().toLowerCase() ===
      currentUser.full_name.trim().toLowerCase();

  const faceVideoSubmitted =
    driverProfile?.face_verification_status === "submitted";

  const faceVideoApproved =
    driverProfile?.face_verification_status === "approved";

  const faceVideoRejected =
    driverProfile?.face_verification_status === "rejected";

  const driverFullyVerified = Boolean(
    driverProfile?.is_fully_verified_for_trips
  );

  const canDriverCreateTrip =
    role !== "driver" ||
    (isOnDuty &&
      profilePictureUploaded &&
      profilePictureLocked &&
      aadhaarVerified &&
      aadhaarNameMatched &&
      faceVideoApproved &&
      driverFullyVerified);

  const selectedAmbulance = ambulances.find(
    (ambulance) => String(ambulance.id) === String(formData.ambulance)
  );

  const selectedHospital = hospitals.find(
    (hospital) => String(hospital.id) === String(formData.destination_hospital)
  );

  const selectedAmbulanceDriverName =
    selectedAmbulance?.driver_name ||
    selectedAmbulance?.driver_full_name ||
    selectedAmbulance?.driver?.full_name ||
    "-";

  const selectedAmbulanceDriverDuty =
    selectedAmbulance?.driver_is_on_duty ??
    selectedAmbulance?.driver_profile?.is_on_duty ??
    null;

  const selectedAmbulanceDriverVerified =
    selectedAmbulance?.driver_is_fully_verified ??
    selectedAmbulance?.driver_profile?.is_fully_verified_for_trips ??
    null;

  const getDriverVerificationMessage = () => {
    if (role !== "driver") return "";

    if (!isOnDuty) {
      return "You are currently off duty. Please go On Duty from My Profile before creating a trip.";
    }

    if (!profilePictureUploaded) {
      return "Please upload your profile picture in My Profile before creating a trip.";
    }

    if (!profilePictureLocked) {
      return "Please complete one-time profile picture upload before creating a trip.";
    }

    if (!aadhaarVerified) {
      return "Please verify your Aadhaar name in My Profile before creating a trip.";
    }

    if (!aadhaarNameMatched) {
      return "Aadhaar verified name must match your registered full name.";
    }

    if (faceVideoSubmitted) {
      return "Your face verification video is submitted but not approved yet. Please wait for admin approval.";
    }

    if (faceVideoRejected) {
      return "Your face verification video was rejected. Please upload a new video in My Profile.";
    }

    if (!faceVideoApproved) {
      return "Please submit your face verification video in My Profile and wait for admin approval.";
    }

    if (!driverFullyVerified) {
      return "Your verification is still incomplete. Please complete all My Profile verification steps.";
    }

    return "";
  };

  const getSelectedAmbulanceMessage = () => {
    if (isDriver) return "";

    if (!selectedAmbulance) {
      return "";
    }

    if (selectedAmbulanceDriverDuty === false) {
      return `Cannot create trip. Driver ${selectedAmbulanceDriverName} is currently off duty.`;
    }

    if (selectedAmbulanceDriverVerified === false) {
      return `Cannot create trip. Driver ${selectedAmbulanceDriverName} is not fully verified.`;
    }

    return "";
  };

  const handleChange = (e) => {
    setFormData((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));

    setMessage("");
    setError("");
  };

  const getLocationPosition = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser."));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => resolve(position),
        (locationError) => {
          if (locationError.code === 1) {
            reject(
              new Error("Location permission denied. Please allow location access.")
            );
          } else if (locationError.code === 2) {
            reject(new Error("Location unavailable. Check GPS/internet."));
          } else if (locationError.code === 3) {
            reject(new Error("Location request timed out. Try again."));
          } else {
            reject(new Error("Failed to get current location."));
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    });
  };

  const getPickupCurrentLocation = async () => {
    setMessage("");
    setError("");
    setLocationLoading(true);

    try {
      const position = await getLocationPosition();

      setFormData((previous) => ({
        ...previous,
        pickup_lat: position.coords.latitude.toFixed(6),
        pickup_lng: position.coords.longitude.toFixed(6),
        pickup_address: previous.pickup_address || "Current Location",
      }));

      setMessage("Pickup location captured successfully.");
    } catch (err) {
      setError(err.message || "Failed to get pickup location.");
    } finally {
      setLocationLoading(false);
    }
  };

  const clearBookingQueryParams = () => {
    if (bookingPrefill?.booking_id) {
      setSearchParams({});
    }
  };

  const resetForm = () => {
    setFormData({
      ambulance:
        role === "driver" && assignedAmbulance ? assignedAmbulance.id : "",
      patient_reference: "",
      severity: "serious",
      pickup_address: "",
      pickup_lat: "",
      pickup_lng: "",
      destination_hospital:
        isHospital && currentUser?.linked_entity_id
          ? currentUser.linked_entity_id
          : "",
      estimated_arrival_minutes: "",
    });

    setBookingPrefill(null);
    clearBookingQueryParams();
  };

  const validateForm = () => {
    if (role === "driver" && !canDriverCreateTrip) {
      return getDriverVerificationMessage();
    }

    const selectedAmbulanceError = getSelectedAmbulanceMessage();

    if (selectedAmbulanceError) {
      return selectedAmbulanceError;
    }

    if (!formData.ambulance) {
      return "Ambulance is required.";
    }

    if (!formData.destination_hospital) {
      return "Destination hospital is required.";
    }

    if (!selectedHospital) {
      return "Selected hospital is not available for emergency trips. It may have no emergency beds available.";
    }

    if (Number(selectedHospital.emergency_beds_available || 0) <= 0) {
      return "Selected hospital has no emergency beds available. Please select another hospital.";
    }

    if (!formData.pickup_address.trim()) {
      return "Pickup location/address is required.";
    }

    if (!formData.pickup_lat || !formData.pickup_lng) {
      return "Pickup GPS location is required. Click Get Current Location.";
    }

    return "";
  };

  const sendTelemetryPayload = async (tripId, position) => {
    if (!assignedAmbulance?.id) {
      throw new Error("No ambulance assigned to this driver.");
    }

    if (!tripId) {
      throw new Error("Active trip not found for telemetry.");
    }

    const payload = {
      ambulance: assignedAmbulance.id,
      trip: tripId,
      lat: position.coords.latitude.toFixed(6),
      lng: position.coords.longitude.toFixed(6),
      speed_kph:
        position.coords.speed !== null && position.coords.speed !== undefined
          ? (position.coords.speed * 3.6).toFixed(2)
          : "0",
      heading_deg:
        position.coords.heading !== null && position.coords.heading !== undefined
          ? position.coords.heading.toFixed(2)
          : "0",
      recorded_at: getCurrentDateTimeISOString(),
    };

    const response = await api.post("/telemetry/", payload);
    return response.data;
  };

  const sendLiveLocationOnce = async (tripId) => {
    try {
      const position = await getLocationPosition();
      return await sendTelemetryPayload(tripId, position);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError(err.message || "Failed to send live telemetry.");
      }

      return null;
    }
  };

  const stopLiveTracking = () => {
    if (trackingIntervalRef.current) {
      clearInterval(trackingIntervalRef.current);
      trackingIntervalRef.current = null;
    }

    activeTrackingTripIdRef.current = "";
    setActiveTrackingTripId("");
    setTracking(false);

    localStorage.removeItem("active_driver_tracking_trip_id");
  };

  const startLiveTracking = (tripId, silent = false) => {
    setError("");

    if (role !== "driver") {
      return;
    }

    if (!canDriverCreateTrip) {
      setError(getDriverVerificationMessage());
      return;
    }

    if (!assignedAmbulance?.id || !tripId) {
      setError("Assigned ambulance or active trip is missing.");
      return;
    }

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }

    if (trackingIntervalRef.current) {
      clearInterval(trackingIntervalRef.current);
    }

    activeTrackingTripIdRef.current = tripId;
    setActiveTrackingTripId(tripId);
    setTracking(true);

    localStorage.setItem("active_driver_tracking_trip_id", tripId);

    sendLiveLocationOnce(tripId);

    trackingIntervalRef.current = setInterval(() => {
      if (activeTrackingTripIdRef.current) {
        sendLiveLocationOnce(activeTrackingTripIdRef.current);
      }
    }, 5000);

    if (!silent) {
      setMessage(
        "Trip created, hospital bed reserved, and live tracking started automatically. Telemetry is sending every 5 seconds."
      );
    }
  };

  const findActiveDriverTrip = (tripList) => {
    if (!isDriver || !assignedAmbulance?.id) {
      return null;
    }

    return tripList.find(
      (trip) =>
        String(trip.ambulance) === String(assignedAmbulance.id) &&
        activeDriverTripStatuses.includes(trip.status)
    );
  };

  const applyBookingPrefillFromUrl = (hospitalList = hospitals) => {
    const booking_id = searchParams.get("booking_id");
    const patient_reference = searchParams.get("patient_reference");
    const hospital_id = searchParams.get("hospital_id");
    const pickup_address = searchParams.get("pickup_address");
    const pickup_lat = searchParams.get("pickup_lat");
    const pickup_lng = searchParams.get("pickup_lng");

    if (!booking_id) return;

    setBookingPrefill({
      booking_id,
      patient_reference,
      hospital_id,
      pickup_address,
      pickup_lat,
      pickup_lng,
    });

    setFormData((previous) => ({
      ...previous,
      ambulance:
        role === "driver" && assignedAmbulance ? assignedAmbulance.id : previous.ambulance,
      patient_reference: patient_reference || previous.patient_reference,
      destination_hospital: hospital_id || previous.destination_hospital,
      pickup_address: pickup_address || previous.pickup_address,
      pickup_lat: pickup_lat || previous.pickup_lat,
      pickup_lng: pickup_lng || previous.pickup_lng,
      severity: previous.severity || "serious",
    }));

    const foundHospital = hospitalList.find(
      (hospital) => String(hospital.id) === String(hospital_id)
    );

    if (!foundHospital && hospital_id) {
      setMessage(
        "Booking data loaded. If hospital is not visible, make sure it has available emergency beds."
      );
    } else {
      setMessage(
        "Booking data loaded. Patient ID, pickup location, and hospital are pre-filled. Click submit to start emergency trip."
      );
    }
  };

  const loadInitialData = async () => {
    const freshUser = await fetchCurrentUser();
    const loadedTrips = await fetchTrips();

    const loadedHospitals = await fetchHospitals();
    applyBookingPrefillFromUrl(loadedHospitals);

    if (freshUser?.role === "driver" || role === "driver") {
      const activeTrip = findActiveDriverTrip(loadedTrips);

      if (activeTrip?.id) {
        startLiveTracking(activeTrip.id, true);
        setMessage(
          "Active trip detected. Live ambulance tracking resumed automatically."
        );
      }
    }
  };

  useEffect(() => {
    loadInitialData();

    return () => {
      if (trackingIntervalRef.current) {
        clearInterval(trackingIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    fetchAmbulances();
  }, [role, assignedAmbulance?.id]);

  useEffect(() => {
    fetchHospitals();
  }, [currentUser?.linked_entity_id]);

  useEffect(() => {
    if (!isDriver || !tracking || !activeTrackingTripId) {
      return;
    }

    const activeTrip = trips.find(
      (trip) => String(trip.id) === String(activeTrackingTripId)
    );

    if (activeTrip && stopTrackingStatuses.includes(activeTrip.status)) {
      stopLiveTracking();
      setMessage("Trip ended. Live ambulance tracking stopped automatically.");
    }
  }, [trips, activeTrackingTripId, tracking, isDriver]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    const freshUser = await fetchCurrentUser();
    const freshProfile = freshUser?.driver_profile;

    if (role === "driver" && !freshProfile?.is_on_duty) {
      setError(
        "You are currently off duty. Please go On Duty from My Profile before creating a trip."
      );
      setLoading(false);
      return;
    }

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      setLoading(false);
      return;
    }

    const payload = {
      ambulance: formData.ambulance,
      patient_reference: formData.patient_reference || null,
      severity: formData.severity,
      pickup_address: formData.pickup_address,
      pickup_lat: formData.pickup_lat,
      pickup_lng: formData.pickup_lng,
      destination_hospital: formData.destination_hospital,
      estimated_arrival_minutes: formData.estimated_arrival_minutes
        ? Number(formData.estimated_arrival_minutes)
        : null,
    };

    try {
      const response = await api.post("/trips/", payload);

      if (bookingPrefill?.booking_id && response.data?.id) {
        try {
          await api.post(`/bookings/${bookingPrefill.booking_id}/mark-trip-started/`, {
            trip_id: response.data.id,
          });
        } catch (bookingErr) {
          setError(
            "Trip created, but booking status could not be updated. Please refresh Driver Bookings."
          );
        }
      }

      resetForm();

      const updatedTrips = await fetchTrips();
      await fetchHospitals();

      if (role === "driver" && response.data?.id) {
        startLiveTracking(response.data.id);
      } else {
        setMessage(
          response.data?.message ||
            "Emergency trip created successfully. One hospital bed has been reserved."
        );
      }

      if (role === "driver" && !response.data?.id) {
        const activeTrip = findActiveDriverTrip(updatedTrips);

        if (activeTrip?.id) {
          startLiveTracking(activeTrip.id);
        }
      }
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to create trip.");
      }
    } finally {
      setLoading(false);
    }
  };

  const updateTripStatus = async (tripId, newStatus) => {
    setStatusLoadingId(tripId);
    setMessage("");
    setError("");

    try {
      await api.patch(`/trips/${tripId}/status/`, {
        status: newStatus,
      });

      if (
        String(activeTrackingTripId) === String(tripId) &&
        stopTrackingStatuses.includes(newStatus)
      ) {
        stopLiveTracking();
        setMessage("Trip ended. Live ambulance tracking stopped automatically.");
      } else {
        setMessage("Trip status updated successfully.");
      }

      await fetchTrips();
      await fetchHospitals();
    } catch (err) {
      if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to update trip status.");
      }
    } finally {
      setStatusLoadingId(null);
    }
  };

  return (
    <Layout>
      <div className="page">
        <h1>Emergency Trips</h1>

        {isDriver ? (
          <p>
            Enter emergency trip details. Only hospitals with available emergency
            beds are shown. After trip creation, one bed is reserved and
            ambulance telemetry starts automatically.
          </p>
        ) : (
          <p>
            Create and monitor ambulance emergency trips. Hospital bed reservation,
            telemetry, and signal alerts are automatic from driver live tracking.
          </p>
        )}

        {bookingPrefill && (
          <div className="success-box">
            Booking details loaded from Driver Bookings. Patient ID and hospital
            are already filled. Review and submit to start the emergency trip.
          </div>
        )}

        {isDriver && tracking && (
          <div className="success-box">
            Live tracking is active for this trip. Telemetry is sending every 5
            seconds.
          </div>
        )}

        <div className="form-card">
          <h2>{isDriver ? "Enter Trip Details" : "Create Emergency Trip"}</h2>

          {message && <div className="success-box">{message}</div>}
          {error && <div className="error-box">{error}</div>}

          {isDriver && !canDriverCreateTrip && (
            <div className="error-box">
              {getDriverVerificationMessage()}
              <br />
              <button
                type="button"
                className="secondary-btn"
                onClick={() => navigate("/my-profile")}
                style={{ marginTop: "10px" }}
              >
                Go to My Profile
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="data-form">
            {!isDriver && (
              <div>
                <label>Ambulance</label>
                <select
                  name="ambulance"
                  value={formData.ambulance}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Ambulance</option>
                  {ambulances.map((ambulance) => (
                    <option key={ambulance.id} value={ambulance.id}>
                      {ambulance.vehicle_number} - {ambulance.status}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isDriver && (
              <input
                type="hidden"
                name="ambulance"
                value={formData.ambulance}
                readOnly
              />
            )}

            {!isDriver && selectedAmbulance && getSelectedAmbulanceMessage() && (
              <div className="full-width error-box">
                {getSelectedAmbulanceMessage()}
              </div>
            )}

            <div>
              <label>Destination Hospital</label>
              <select
                name="destination_hospital"
                value={formData.destination_hospital}
                onChange={handleChange}
                required
                disabled={(isDriver && !canDriverCreateTrip) || isHospital}
              >
                <option value="">Select Hospital</option>
                {hospitals.map((hospital) => (
                  <option key={hospital.id} value={hospital.id}>
                    {hospital.hospital_code || "NO-ID"} - {hospital.name} - Available Beds: {" "}
                    {hospital.emergency_beds_available}
                  </option>
                ))}
              </select>

              <small className="helper-text">
                Only hospitals with at least 1 available emergency bed are shown.
                After trip creation, one bed is reserved automatically.
              </small>

              {isHospital && (
                <small className="helper-text">
                  Hospital staff can create trips only for their linked hospital.
                </small>
              )}
            </div>

            <div>
              <label>Patient Reference</label>
              <input
                type="text"
                name="patient_reference"
                value={formData.patient_reference}
                onChange={handleChange}
                placeholder="PAT-0001"
                disabled={isDriver && !canDriverCreateTrip}
              />
            </div>

            <div>
              <label>Severity</label>
              <select
                name="severity"
                value={formData.severity}
                onChange={handleChange}
                disabled={isDriver && !canDriverCreateTrip}
              >
                <option value="critical">Critical</option>
                <option value="serious">Serious</option>
                <option value="normal">Normal</option>
              </select>
            </div>

            <div className="full-width pickup-location-box">
              <div>
                <label>Pickup Location</label>
                <textarea
                  name="pickup_address"
                  value={formData.pickup_address}
                  onChange={handleChange}
                  placeholder="Example: Benz Circle, Vijayawada"
                  required
                  disabled={isDriver && !canDriverCreateTrip}
                />
              </div>

              <button
                type="button"
                className="live-btn"
                onClick={getPickupCurrentLocation}
                disabled={locationLoading || (isDriver && !canDriverCreateTrip)}
              >
                {locationLoading ? "Getting Location..." : "Get Current Location"}
              </button>
            </div>

            {formData.pickup_lat && formData.pickup_lng && (
              <div className="full-width location-preview">
                <b>Pickup GPS:</b> {formData.pickup_lat}, {formData.pickup_lng}
              </div>
            )}

            <div>
              <label>Estimated Arrival Minutes</label>
              <input
                type="number"
                name="estimated_arrival_minutes"
                value={formData.estimated_arrival_minutes}
                onChange={handleChange}
                placeholder="10"
                min="1"
                disabled={isDriver && !canDriverCreateTrip}
              />
            </div>

            {selectedHospital && (
              <div className="full-width location-preview">
                <b>Selected Hospital:</b> {selectedHospital.name} | {" "}
                <b>Available Beds:</b> {" "}
                {selectedHospital.emergency_beds_available}
              </div>
            )}

            <div className="full-width">
              <button
                type="submit"
                disabled={loading || (isDriver && !canDriverCreateTrip)}
              >
                {loading
                  ? "Creating..."
                  : isDriver
                  ? "Submit Trip, Reserve Bed & Start Tracking"
                  : "Create Trip & Reserve Bed"}
              </button>
            </div>
          </form>
        </div>

        {!isDriver && (
          <div className="table-card">
            <h2>Trip List</h2>

            <table>
              <thead>
                <tr>
                  <th>Ambulance</th>
                  <th>Driver</th>
                  <th>Duty</th>
                  <th>Verified</th>
                  <th>Hospital</th>
                  <th>Hospital Beds</th>
                  <th>Bed Reserved</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>ETA</th>
                  <th>Pickup</th>
                  <th>Route Signals</th>
                  <th>Update Status</th>
                  <th>Route Map</th>
                </tr>
              </thead>

              <tbody>
                {trips.length === 0 ? (
                  <tr>
                    <td colSpan="14" className="empty-cell">
                      No trips found.
                    </td>
                  </tr>
                ) : (
                  trips.map((trip) => (
                    <tr key={trip.id}>
                      <td>{trip.ambulance_number}</td>
                      <td>{trip.ambulance_driver_name || "-"}</td>
                      <td>
                        <span
                          className={
                            trip.ambulance_driver_is_on_duty
                              ? "check-ok"
                              : "check-bad"
                          }
                        >
                          {trip.ambulance_driver_is_on_duty
                            ? "On Duty"
                            : "Off Duty"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={
                            trip.ambulance_driver_is_fully_verified
                              ? "check-ok"
                              : "check-bad"
                          }
                        >
                          {trip.ambulance_driver_is_fully_verified ? "Yes" : "No"}
                        </span>
                      </td>
                      <td>{trip.hospital_name}</td>
                      <td>
                        {trip.hospital_emergency_beds_available !== null &&
                        trip.hospital_emergency_beds_available !== undefined
                          ? trip.hospital_emergency_beds_available
                          : "-"}
                      </td>
                      <td>
                        <span
                          className={
                            trip.hospital_bed_reserved ? "check-ok" : "check-bad"
                          }
                        >
                          {trip.hospital_bed_reserved ? "Yes" : "No"}
                        </span>
                      </td>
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
                      <td>{trip.pickup_address}</td>
                      <td>
                        {trip.route_signals && trip.route_signals.length > 0 ? (
                          <span className="route-signal-count">
                            {trip.route_signals.length} signal(s)
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>
                        {["closed", "cancelled"].includes(trip.status) ? (
                          <span className="status-locked-badge">Locked</span>
                        ) : (
                          <select
                            value={trip.status}
                            disabled={statusLoadingId === trip.id}
                            onChange={(e) =>
                              updateTripStatus(trip.id, e.target.value)
                            }
                          >
                            <option value="created">Created</option>
                            <option value="en_route_pickup">En Route Pickup</option>
                            <option value="en_route_hospital">
                              En Route Hospital
                            </option>
                            <option value="arrived">Arrived</option>
                            <option value="closed">Closed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        )}
                      </td>
                      <td>
                        <button
                          className="edit-btn"
                          onClick={() => navigate(`/trips/${trip.id}/route-map`)}
                        >
                          View Route
                        </button>
                      </td>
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

export default Trips;
