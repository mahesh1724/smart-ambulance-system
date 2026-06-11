import useActivityTracker from "../hooks/useActivityTracker";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function Trips() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  useActivityTracker("Emergency Trips", "/trips");
  const storedUser = JSON.parse(localStorage.getItem("user"));
  const storedRole = storedUser?.is_superuser ? "admin" : storedUser?.role;

  const [currentUser, setCurrentUser] = useState(storedUser);

  const role = currentUser?.is_superuser
    ? "admin"
    : currentUser?.role || storedRole;

  const isDriver = role === "driver";
  const isHospital = role === "hospital";
  const isHeadAmbulances = role === "head_ambulances";
  const isHeadHospitals = role === "head_hospitals";
  const isHeadPolice = role === "head_police";

  const isDepartmentHeadViewer =
    isHeadAmbulances || isHeadHospitals || isHeadPolice;

  const canCreateTrips = !isDepartmentHeadViewer;

  const assignedAmbulance =
    currentUser?.assigned_ambulance || storedUser?.assigned_ambulance;

  const [trips, setTrips] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [hospitals, setHospitals] = useState([]);

  const [tripView, setTripView] = useState("current");
  const [selectedTrip, setSelectedTrip] = useState(null);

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

  const [pageLoading, setPageLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [statusLoadingId, setStatusLoadingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const MIN_HOSPITAL_BEDS_TO_SHOW = 1;

  const currentTripStatuses = [
    "created",
    "en_route_pickup",
    "en_route_hospital",
  ];

  const endedTripStatuses = ["arrived", "closed", "cancelled"];

  const stopTrackingStatuses = ["arrived", "closed", "cancelled"];

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const getErrorMessage = (err, fallback) => {
    return (
      err.response?.data?.detail ||
      err.response?.data?.error ||
      JSON.stringify(err.response?.data) ||
      fallback
    );
  };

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
      const data = normalizeList(response.data);
      setTrips(data);
      return data;
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load trips."));
      return [];
    }
  };

  const fetchAmbulances = async () => {
    if (!canCreateTrips) {
      setAmbulances([]);
      return [];
    }

    try {
      const response = await api.get("/ambulances/");
      const data = normalizeList(response.data);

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
        setAmbulances(data);
      }

      return data;
    } catch (err) {
      setError("Failed to load ambulances.");
      return [];
    }
  };

  const fetchHospitals = async () => {
    if (!canCreateTrips) {
      setHospitals([]);
      return [];
    }

    try {
      const response = await api.get("/hospitals/");
      const data = normalizeList(response.data);

      const hospitalsWithAvailableBeds = data.filter(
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

      return data;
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
    if (!canCreateTrips) {
      return "Department heads can only view emergency trips.";
    }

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
      setError(getErrorMessage(err, err.message || "Failed to send live telemetry."));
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
        currentTripStatuses.includes(trip.status)
    );
  };

  const applyBookingPrefillFromUrl = (hospitalList = hospitals) => {
    if (!canCreateTrips) return;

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
        role === "driver" && assignedAmbulance
          ? assignedAmbulance.id
          : previous.ambulance,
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
    setPageLoading(true);
    setError("");
    setMessage("");

    const freshUser = await fetchCurrentUser();
    const loadedTrips = await fetchTrips();

    if (canCreateTrips) {
      const loadedHospitals = await fetchHospitals();
      await fetchAmbulances();
      applyBookingPrefillFromUrl(loadedHospitals);
    }

    if (freshUser?.role === "driver" || role === "driver") {
      const activeTrip = findActiveDriverTrip(loadedTrips);

      if (activeTrip?.id) {
        startLiveTracking(activeTrip.id, true);
        setMessage(
          "Active trip detected. Live ambulance tracking resumed automatically."
        );
      }
    }

    setPageLoading(false);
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
    if (canCreateTrips) {
      fetchAmbulances();
    }
  }, [role, assignedAmbulance?.id]);

  useEffect(() => {
    if (canCreateTrips) {
      fetchHospitals();
    }
  }, [currentUser?.linked_entity_id, role]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchTrips();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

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

  useEffect(() => {
    if (!selectedTrip) return;

    const updatedSelectedTrip = trips.find(
      (trip) => String(trip.id) === String(selectedTrip.id)
    );

    if (updatedSelectedTrip) {
      setSelectedTrip(updatedSelectedTrip);
    }
  }, [trips, selectedTrip?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!canCreateTrips) {
      setError("Department heads can only view emergency trips.");
      return;
    }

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
          await api.post(
            `/bookings/${bookingPrefill.booking_id}/mark-trip-started/`,
            {
              trip_id: response.data.id,
            }
          );
        } catch (bookingErr) {
          setError(
            "Trip created, but booking status could not be updated. Please refresh Driver Bookings."
          );
        }
      }

      resetForm();

      const updatedTrips = await fetchTrips();
      await fetchHospitals();

      setTripView("current");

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
      setError(getErrorMessage(err, "Failed to create trip."));
    } finally {
      setLoading(false);
    }
  };

  const updateTripStatus = async (tripId, newStatus) => {
    if (!canCreateTrips) {
      setError("Department heads can only view emergency trips.");
      return;
    }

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

      if (endedTripStatuses.includes(newStatus)) {
        setTripView("ended");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update trip status."));
    } finally {
      setStatusLoadingId(null);
    }
  };

  const getTripPatientName = (trip) => {
    return (
      trip.patient_full_name ||
      trip.patient_name ||
      trip.patient_reference ||
      "-"
    );
  };

  const getTripPatientContact = (trip) => {
    return (
      trip.patient_phone ||
      trip.patient_contact ||
      trip.patient_mobile ||
      trip.patient_emergency_contact_phone ||
      "-"
    );
  };

  const getTripDriverId = (trip) => {
    return (
      trip.ambulance_driver_employee_code ||
      trip.driver_employee_code ||
      trip.driver_id ||
      "-"
    );
  };

  const getTripDriverName = (trip) => {
    return trip.ambulance_driver_name || trip.driver_name || "-";
  };

  const getTripDriverContact = (trip) => {
    return trip.ambulance_driver_phone || trip.driver_phone || "-";
  };

  const getTripAmbulanceName = (trip) => {
    return trip.ambulance_number || "-";
  };

  const getTripHospitalName = (trip) => {
    return (
      trip.hospital_name ||
      trip.destination_hospital_name ||
      trip.destination_hospital?.name ||
      "-"
    );
  };

  const getTripStartingLocation = (trip) => {
    return {
      address: trip.pickup_address || "-",
      lat: trip.pickup_lat || null,
      lng: trip.pickup_lng || null,
    };
  };

  const getTripEndingLocation = (trip) => {
    return {
      address:
        trip.destination_address ||
        trip.hospital_address ||
        getTripHospitalName(trip),
      lat: trip.hospital_lat || trip.destination_lat || null,
      lng: trip.hospital_lng || trip.destination_lng || null,
    };
  };

  const getLatestLiveLocation = (trip) => {
    return {
      lat: trip.ambulance_current_lat || null,
      lng: trip.ambulance_current_lng || null,
    };
  };

  const getOpenStreetMapUrl = (lat, lng) => {
    if (!lat || !lng) return "";

    const latNumber = Number(lat);
    const lngNumber = Number(lng);

    return `https://www.openstreetmap.org/export/embed.html?bbox=${
      lngNumber - 0.01
    }%2C${latNumber - 0.01}%2C${lngNumber + 0.01}%2C${
      latNumber + 0.01
    }&layer=mapnik&marker=${lat}%2C${lng}`;
  };

  const currentTrips = trips.filter((trip) =>
    currentTripStatuses.includes(trip.status)
  );

  const endedTrips = trips.filter((trip) =>
    endedTripStatuses.includes(trip.status)
  );

  const visibleTrips = tripView === "current" ? currentTrips : endedTrips;

  const openTripPopup = (trip) => {
    setSelectedTrip(trip);
  };

  const closeTripPopup = () => {
    setSelectedTrip(null);
  };

  const renderTripBoxes = () => {
    return (
      <div className="table-card">
        <div className="dashboard-table-header">
          <div>
            <h2>Emergency Trip Monitoring</h2>
            <p>
              Current trips show live ambulance location. Ended trips show the
              travelled route map.
            </p>
          </div>
        </div>

        <div className="trip-view-tabs">
          <button
            type="button"
            className={tripView === "current" ? "active" : ""}
            onClick={() => setTripView("current")}
          >
            Current Trips ({currentTrips.length})
          </button>

          <button
            type="button"
            className={tripView === "ended" ? "active" : ""}
            onClick={() => setTripView("ended")}
          >
            Ended Trips ({endedTrips.length})
          </button>
        </div>

        {visibleTrips.length === 0 ? (
          <p className="empty-cell">
            No {tripView === "current" ? "current" : "ended"} trips found.
          </p>
        ) : (
          <div className="trip-box-grid">
            {visibleTrips.map((trip) => (
              <button
                key={trip.id}
                type="button"
                className="trip-box-btn"
                onClick={() => openTripPopup(trip)}
              >
                <span className={`status-badge ${trip.status}`}>
                  {trip.status.replaceAll("_", " ")}
                </span>

                <h3>{getTripDriverId(trip)}</h3>

                <p>
                  <b>Patient:</b> {getTripPatientName(trip)}
                </p>

                <p>
                  <b>Hospital:</b> {getTripHospitalName(trip)}
                </p>

                <p>
                  <b>Ambulance:</b> {getTripAmbulanceName(trip)}
                </p>

                {isHeadPolice && (
                  <p>
                    <b>Route Signals:</b>{" "}
                    {trip.route_signals?.length || 0}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderTripPopup = () => {
    if (!selectedTrip) return null;

    const trip = selectedTrip;

    const startLocation = getTripStartingLocation(trip);
    const endLocation = getTripEndingLocation(trip);
    const liveLocation = getLatestLiveLocation(trip);

    const isEndedTrip = endedTripStatuses.includes(trip.status);
    const routeSignals = Array.isArray(trip.route_signals)
      ? trip.route_signals
      : [];

    return (
      <div className="trip-popup-overlay" onClick={closeTripPopup}>
        <div
          className="trip-popup-card"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="trip-popup-header">
            <div>
              <h2>
                {isEndedTrip ? "Ended Trip Details" : "Current Trip Details"}
              </h2>
              <p>
                {getTripDriverId(trip)} - {getTripPatientName(trip)}
              </p>
            </div>

            <button
              type="button"
              className="trip-popup-close"
              onClick={closeTripPopup}
            >
              ×
            </button>
          </div>

          <div className="role-profile-grid">
            <div className="role-profile-item">
              <span>Driver Name</span>
              <b>{getTripDriverName(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Ambulance Name / Number</span>
              <b>{getTripAmbulanceName(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Driver Contact Number</span>
              <b>{getTripDriverContact(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Patient Name</span>
              <b>{getTripPatientName(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Patient Contact Number</span>
              <b>{getTripPatientContact(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Destination Hospital</span>
              <b>{getTripHospitalName(trip)}</b>
            </div>

            <div className="role-profile-item">
              <span>Severity</span>
              <b>
                <span className={`status-badge ${trip.severity}`}>
                  {trip.severity}
                </span>
              </b>
            </div>

            <div className="role-profile-item">
              <span>Status</span>
              <b>
                <span className={`status-badge ${trip.status}`}>
                  {trip.status.replaceAll("_", " ")}
                </span>
              </b>
            </div>

            <div className="role-profile-item full-width">
              <span>Starting Location of Trip</span>
              <b>
                {startLocation.address}
                {startLocation.lat && startLocation.lng
                  ? ` (${startLocation.lat}, ${startLocation.lng})`
                  : ""}
              </b>
            </div>

            <div className="role-profile-item full-width">
              <span>Ending Location of Trip</span>
              <b>
                {endLocation.address}
                {endLocation.lat && endLocation.lng
                  ? ` (${endLocation.lat}, ${endLocation.lng})`
                  : ""}
              </b>
            </div>
          </div>

          {isHeadPolice && (
            <div className="table-card head-police-route-signals-card">
              <h2>Route Signal Police Details</h2>
              <p>
                These are the route signals and assigned police officers for
                this ambulance trip. If no police is assigned, it will show
                No police available.
              </p>

              <div className="hospital-popup-table-wrap head-police-route-signals-wrap">
                <table className="head-police-route-signals-table">
                  <thead>
                    <tr>
                      <th>Ambulance Number</th>
                      <th>Signal Name</th>
                      <th>Road Label</th>
                      <th>Police Name</th>
                      <th>Police Login ID</th>
                      <th>Alert Status</th>
                      <th>Signal Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {routeSignals.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="empty-cell">
                          No route signals found. No police available for this trip.
                        </td>
                      </tr>
                    ) : (
                      routeSignals.map((signal, index) => {
                        const signalName =
                          signal.signal_name ||
                          signal.junction_name ||
                          signal.signal?.junction_name ||
                          `Signal ${index + 1}`;

                        const roadLabel =
                          signal.road_label || signal.signal?.road_label || "-";

                        const policeName =
                          signal.police_name ||
                          signal.police_full_name ||
                          signal.police_user_full_name ||
                          signal.police_user?.full_name ||
                          "No police available";

                        const policeLoginId =
  signal.police_employee_code ||
  signal.police_user_employee_code ||
  signal.police_user?.employee_code ||
  "No police available";

                        const alertStatus =
                          signal.alert_status ||
                          signal.signal_alert_status ||
                          signal.latest_alert_status ||
                          signal.status ||
                          "-";

                        const signalStatus =
                          signal.signal_status ||
                          signal.status ||
                          "-";

                        return (
                          <tr key={signal.id || `${trip.id}-${index}`}>
                            <td>{getTripAmbulanceName(trip)}</td>
                            <td>{signalName}</td>
                            <td>{roadLabel}</td>
                            <td>{policeName}</td>
                            <td>{policeLoginId}</td>
                            <td>
                              <span className={`status-badge ${alertStatus}`}>
                                {String(alertStatus).replaceAll("_", " ")}
                              </span>
                            </td>
                            <td>
                              <span className={`status-badge ${signalStatus}`}>
                                {String(signalStatus).replaceAll("_", " ")}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!isEndedTrip ? (
            <>
              <h3 className="popup-section-heading">
                Live Tracking of Ambulance
              </h3>

              {liveLocation.lat && liveLocation.lng ? (
                <>
                  <div className="role-profile-grid">
                    <div className="role-profile-item">
                      <span>Current Latitude</span>
                      <b>{liveLocation.lat}</b>
                    </div>

                    <div className="role-profile-item">
                      <span>Current Longitude</span>
                      <b>{liveLocation.lng}</b>
                    </div>
                  </div>

                  <div className="trip-location-map">
                    <iframe
                      title="Live Ambulance Tracking"
                      width="100%"
                      height="340"
                      style={{ border: 0, borderRadius: "16px" }}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      src={getOpenStreetMapUrl(
                        liveLocation.lat,
                        liveLocation.lng
                      )}
                    />
                  </div>

                  <div className="form-actions">
                    <a
                      className="secondary-btn"
                      href={`https://www.google.com/maps?q=${liveLocation.lat},${liveLocation.lng}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open Live Location in Google Maps
                    </a>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => navigate(`/trips/${trip.id}/route-map`)}
                    >
                      Open Full Live Route Map
                    </button>
                  </div>
                </>
              ) : (
                <div className="error-box">
                  Live location is not available yet. Driver must be on duty and
                  telemetry should be sending.
                </div>
              )}
            </>
          ) : (
            <>
              <h3 className="popup-section-heading">Travelled Route Map</h3>

              <div className="trip-location-map route-frame">
                <iframe
                  title="Travelled Route Map"
                  width="100%"
                  height="430"
                  style={{ border: 0, borderRadius: "16px" }}
                  src={`/trips/${trip.id}/route-map?embed=1`}
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => navigate(`/trips/${trip.id}/route-map`)}
                >
                  Open Full Route Map
                </button>
              </div>
            </>
          )}

          {canCreateTrips && !["closed", "cancelled"].includes(trip.status) && (
            <div className="form-actions">
              <select
                value={trip.status}
                disabled={statusLoadingId === trip.id}
                onChange={(e) => updateTripStatus(trip.id, e.target.value)}
              >
                <option value="created">Created</option>
                <option value="en_route_pickup">En Route Pickup</option>
                <option value="en_route_hospital">En Route Hospital</option>
                <option value="arrived">Arrived</option>
                <option value="closed">Closed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={closeTripPopup}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>Emergency Trips</h1>

            <p>
              {isHeadAmbulances
                ? "View current and ended emergency trips. Head of Ambulances cannot create trips."
                : isHeadHospitals
                ? "View current and ended hospital-related emergency trips. Head of Hospitals cannot create trips."
                : isHeadPolice
                ? "View current and ended emergency trips for traffic coordination. Head of Police cannot create trips."
                : "Create and monitor ambulance emergency trips. Hospital bed reservation, telemetry, and signal alerts are automatic."}
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={loadInitialData}
          >
            Refresh
          </button>
        </div>

        {bookingPrefill && canCreateTrips && (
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

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        {canCreateTrips && (
          <div className="form-card">
            <h2>{isDriver ? "Enter Trip Details" : "Create Emergency Trip"}</h2>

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
                      {hospital.hospital_code || "NO-ID"} - {hospital.name} -
                      Available Beds: {hospital.emergency_beds_available}
                    </option>
                  ))}
                </select>

                <small className="helper-text">
                  Only hospitals with at least 1 available emergency bed are
                  shown. After trip creation, one bed is reserved automatically.
                </small>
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
                  {locationLoading
                    ? "Getting Location..."
                    : "Get Current Location"}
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
                  <b>Selected Hospital:</b> {selectedHospital.name} |{" "}
                  <b>Available Beds:</b>{" "}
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
        )}

        {pageLoading ? (
          <div className="table-card">
            <p>Loading emergency trips...</p>
          </div>
        ) : (
          renderTripBoxes()
        )}

        {renderTripPopup()}
      </div>
    </Layout>
  );
}

export default Trips;