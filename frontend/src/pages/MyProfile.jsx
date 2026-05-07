import { useEffect, useRef, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function MyProfile() {
  const [user, setUser] = useState(null);
  const [hospitals, setHospitals] = useState([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [dutyLoading, setDutyLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [passwordData, setPasswordData] = useState({
    old_password: "",
    new_password: "",
    confirm_password: "",
  });

  const [showPasswordForm, setShowPasswordForm] = useState(false);

  const [profilePictureFile, setProfilePictureFile] = useState(null);

  const [aadhaarNumberInput, setAadhaarNumberInput] = useState("");
  const [aadhaarOtp, setAadhaarOtp] = useState("");
  const [aadhaarOtpSent, setAadhaarOtpSent] = useState(false);
  const [aadhaarVerifiedName, setAadhaarVerifiedName] = useState("");

  const [faceVideoFile, setFaceVideoFile] = useState(null);

  const [dutyTracking, setDutyTracking] = useState(false);
  const [lastDutyLocation, setLastDutyLocation] = useState(null);

  const profilePictureInputRef = useRef(null);
  const faceVideoInputRef = useRef(null);
  const dutyIntervalRef = useRef(null);

  const fetchProfile = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const profileResponse = await api.get("/auth/me/");
      const profileData = profileResponse.data;

      setUser(profileData);
      localStorage.setItem("user", JSON.stringify(profileData));

      const driverProfile = profileData?.driver_profile;

      if (driverProfile?.aadhaar_number) {
        setAadhaarNumberInput(driverProfile.aadhaar_number);
      }

      if (driverProfile?.is_on_duty) {
        setDutyTracking(true);

        if (driverProfile?.last_duty_lat && driverProfile?.last_duty_lng) {
          setLastDutyLocation({
            lat: driverProfile.last_duty_lat,
            lng: driverProfile.last_duty_lng,
            recorded_at: driverProfile.last_duty_location_at,
          });
        }
      } else {
        setDutyTracking(false);
        setLastDutyLocation(null);
      }

      const currentRole = profileData?.is_superuser
        ? "admin"
        : profileData?.role;

      if (currentRole === "admin" || currentRole === "dispatcher") {
        try {
          const hospitalResponse = await api.get("/hospitals/");
          setHospitals(hospitalResponse.data);
        } catch (hospitalError) {
          console.warn("Hospital list not available:", hospitalError);
          setHospitals([]);
        }
      } else {
        setHospitals([]);
      }

      return profileData;
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load profile.");
      }

      return null;
    } finally {
      setLoading(false);
    }
  };

  const refreshProfileSilently = async () => {
    try {
      const profileResponse = await api.get("/auth/me/");
      const profileData = profileResponse.data;

      setUser(profileData);
      localStorage.setItem("user", JSON.stringify(profileData));

      return profileData;
    } catch (err) {
      console.warn("Failed to refresh profile:", err);
      return null;
    }
  };

  useEffect(() => {
    fetchProfile();

    return () => {
      if (dutyIntervalRef.current) {
        clearInterval(dutyIntervalRef.current);
      }
    };
  }, []);

  const getRoleLabel = (role) => {
    const labels = {
      driver: "Ambulance Driver",
      hospital: "Hospital Staff",
      police: "Traffic Police",
      dispatcher: "Dispatcher",
      admin: "Admin",
    };

    return labels[role] || role || "-";
  };

  const getRoleIcon = (role) => {
    const icons = {
      driver: "🚑",
      hospital: "🏥",
      police: "🚦",
      dispatcher: "📡",
      admin: "🛡️",
    };

    return icons[role] || "👤";
  };

  const getLinkedHospitalName = () => {
    if (!user?.linked_entity_id) return "-";

    const hospital = hospitals.find(
      (item) => String(item.id) === String(user.linked_entity_id)
    );

    if (hospital?.name) return hospital.name;
    if (user?.linked_hospital?.name) return user.linked_hospital.name;
    if (user?.hospital?.name) return user.hospital.name;

    return `Hospital ID: ${user.linked_entity_id}`;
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

  const sendDutyLocation = async () => {
    const position = await getLocationPosition();

    const payload = {
      lat: position.coords.latitude.toFixed(7),
      lng: position.coords.longitude.toFixed(7),
    };

    const response = await api.post("/auth/driver-duty/location/", payload);

    setLastDutyLocation({
      lat: response.data.lat,
      lng: response.data.lng,
      recorded_at: response.data.recorded_at,
    });

    await refreshProfileSilently();

    return response.data;
  };

  const startDutyTrackingLoop = () => {
    if (dutyIntervalRef.current) {
      clearInterval(dutyIntervalRef.current);
    }

    dutyIntervalRef.current = setInterval(async () => {
      try {
        await sendDutyLocation();
      } catch (err) {
        if (err.response?.data?.detail) {
          setError(err.response.data.detail);
        } else {
          setError(err.message || "Failed to update duty location.");
        }
      }
    }, 5000);
  };

  const goOnDuty = async () => {
    setMessage("");
    setError("");
    setDutyLoading(true);

    try {
      const position = await getLocationPosition();

      const payload = {
        lat: position.coords.latitude.toFixed(7),
        lng: position.coords.longitude.toFixed(7),
      };

      const response = await api.post("/auth/driver-duty/start/", payload);

      setDutyTracking(true);

      setLastDutyLocation({
        lat: payload.lat,
        lng: payload.lng,
        recorded_at: new Date().toISOString(),
      });

      await refreshProfileSilently();

      setMessage(
        response.data.message ||
          "You are now on duty. Location tracking started."
      );

      startDutyTrackingLoop();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError(err.message || "Failed to start duty mode.");
      }
    } finally {
      setDutyLoading(false);
    }
  };

  const goOffDuty = async () => {
    setMessage("");
    setError("");
    setDutyLoading(true);

    try {
      const response = await api.post("/auth/driver-duty/stop/");

      if (dutyIntervalRef.current) {
        clearInterval(dutyIntervalRef.current);
        dutyIntervalRef.current = null;
      }

      setDutyTracking(false);

      await refreshProfileSilently();

      setMessage(
        response.data.message ||
          "You are now off duty. Location tracking stopped."
      );
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to stop duty mode.");
      }
    } finally {
      setDutyLoading(false);
    }
  };

  const uploadProfilePicture = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!profilePictureFile) {
      setError("Please select a profile picture first.");
      return;
    }

    const formData = new FormData();
    formData.append("profile_picture", profilePictureFile);

    setActionLoading(true);

    try {
      const response = await api.post("/auth/upload-profile-picture/", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setMessage(response.data.message || "Profile picture uploaded successfully.");
      setProfilePictureFile(null);

      if (profilePictureInputRef.current) {
        profilePictureInputRef.current.value = "";
      }

      await fetchProfile();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to upload profile picture.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const sendAadhaarOtp = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    const aadhaarNumber = aadhaarNumberInput.trim();

    if (!aadhaarNumber) {
      setError("Please enter Aadhaar number.");
      return;
    }

    if (!/^\d{12}$/.test(aadhaarNumber)) {
      setError("Aadhaar number must be exactly 12 digits.");
      return;
    }

    setActionLoading(true);

    try {
      const response = await api.post("/auth/aadhaar/send-otp/", {
        aadhaar_number: aadhaarNumber,
      });

      setMessage(
        response.data.message ||
          "Aadhaar OTP sent successfully to your registered mobile number."
      );

      setAadhaarOtpSent(true);
      await fetchProfile();
    } catch (err) {
      if (err.response?.data?.sms_error) {
        setError(err.response.data.sms_error);
      } else if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to send Aadhaar OTP.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const verifyAadhaarOtp = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!aadhaarOtp.trim()) {
      setError("Please enter Aadhaar OTP.");
      return;
    }

    setActionLoading(true);

    try {
      const response = await api.post("/auth/aadhaar/verify-otp/", {
        otp: aadhaarOtp.trim(),
      });

      setMessage(
        response.data.message ||
          "Aadhaar mobile OTP verified successfully. Now verify Aadhaar name."
      );

      setAadhaarOtp("");
      setAadhaarOtpSent(false);

      await fetchProfile();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to verify Aadhaar OTP.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const verifyAadhaar = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!aadhaarVerifiedName.trim()) {
      setError("Please enter Aadhaar verified name.");
      return;
    }

    setActionLoading(true);

    try {
      const response = await api.post("/auth/verify-aadhaar/", {
        aadhaar_verified_name: aadhaarVerifiedName.trim(),
      });

      setMessage(response.data.message || "Aadhaar details verified successfully.");
      setAadhaarVerifiedName("");

      await fetchProfile();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to verify Aadhaar.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const uploadFaceVideo = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!faceVideoFile) {
      setError("Please select a face verification video first.");
      return;
    }

    const formData = new FormData();
    formData.append("face_video", faceVideoFile);

    setActionLoading(true);

    try {
      const response = await api.post("/auth/upload-face-video/", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setMessage(
        response.data.message || "Face verification video submitted successfully."
      );

      setFaceVideoFile(null);

      if (faceVideoInputRef.current) {
        faceVideoInputRef.current.value = "";
      }

      await fetchProfile();
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to upload face verification video.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handlePasswordInputChange = (e) => {
    const { name, value } = e.target;

    setPasswordData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const validatePasswordForm = () => {
    if (!passwordData.old_password.trim()) {
      return "Old password is required.";
    }

    if (!passwordData.new_password.trim()) {
      return "New password is required.";
    }

    if (passwordData.new_password.length < 8) {
      return "New password must be at least 8 characters.";
    }

    if (!passwordData.confirm_password.trim()) {
      return "Confirm password is required.";
    }

    if (passwordData.new_password !== passwordData.confirm_password) {
      return "New password and confirm password do not match.";
    }

    if (passwordData.old_password === passwordData.new_password) {
      return "New password cannot be same as old password.";
    }

    return "";
  };

  const changePassword = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    const validationError = validatePasswordForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setPasswordLoading(true);

    try {
      const response = await api.post("/change-password/", {
        old_password: passwordData.old_password,
        new_password: passwordData.new_password,
        confirm_password: passwordData.confirm_password,
      });

      setMessage(response.data.message || "Password changed successfully.");

      setPasswordData({
        old_password: "",
        new_password: "",
        confirm_password: "",
      });

      setShowPasswordForm(false);
    } catch (err) {
      if (err.response?.data?.old_password) {
        setError(err.response.data.old_password[0]);
      } else if (err.response?.data?.new_password) {
        setError(err.response.data.new_password[0]);
      } else if (err.response?.data?.confirm_password) {
        setError(err.response.data.confirm_password[0]);
      } else if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to change password.");
      }
    } finally {
      setPasswordLoading(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="page">
          <h1>My Profile</h1>
          <div className="table-card">
            <p>Loading profile...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error && !user) {
    return (
      <Layout>
        <div className="page">
          <h1>My Profile</h1>
          <div className="error-box">{error}</div>
        </div>
      </Layout>
    );
  }

  const driverProfile = user?.driver_profile;
  const policeProfile = user?.police_profile;
  const ambulance = user?.assigned_ambulance;
  const role = user?.is_superuser ? "admin" : user?.role;

  const profilePictureUploaded = Boolean(user?.profile_picture_url);
  const profilePictureLocked = Boolean(user?.profile_picture_locked);

  const aadhaarMobileOtpVerified = Boolean(
    driverProfile?.aadhaar_mobile_otp_verified
  );

  const aadhaarVerified = Boolean(driverProfile?.aadhaar_verified);

  const faceVideoApproved =
    driverProfile?.face_verification_status === "approved";

  const faceVideoSubmitted =
    driverProfile?.face_verification_status === "submitted" ||
    driverProfile?.face_verification_status === "approved";

  const driverFullyVerified = Boolean(
    driverProfile?.is_fully_verified_for_trips
  );

  const isOnDuty = Boolean(driverProfile?.is_on_duty || dutyTracking);
  const isPoliceOnDuty = Boolean(policeProfile?.police_is_on_duty);

  const effectiveAmbulanceStatus = ambulance
    ? isOnDuty && ambulance.status === "offline"
      ? "available"
      : ambulance.status || "-"
    : "-";

  return (
    <Layout>
      <div className="page">
        <h1>My Profile</h1>
        <p>View your account details and complete required verification.</p>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        {role === "admin" && (
          <div className="error-box">
            Admin profile page is disabled. Admin can manage details from Users
            Management.
          </div>
        )}

        <div className={`profile-hero profile-hero-${role}`}>
          <div className="profile-avatar profile-photo-avatar">
            {user?.profile_picture_url ? (
              <img src={user.profile_picture_url} alt="Profile" />
            ) : user?.full_name ? (
              user.full_name.charAt(0).toUpperCase()
            ) : (
              user?.username?.charAt(0).toUpperCase()
            )}
          </div>

          <div className="profile-hero-details">
            <div className="profile-role-icon">{getRoleIcon(role)}</div>
            <h2>{user?.full_name || "-"}</h2>
            <p>@{user?.username}</p>

            <span className={`status-badge ${role}`}>{getRoleLabel(role)}</span>
          </div>

          <div className="profile-status-group">
            <div className="profile-status-pill">
              {user?.is_active ? "Active Account" : "Inactive Account"}
            </div>

            {role === "driver" && (
              <>
                <div
                  className={
                    driverFullyVerified
                      ? "profile-verify-pill verified"
                      : "profile-verify-pill pending"
                  }
                >
                  {driverFullyVerified ? "Trip Verified" : "Verification Pending"}
                </div>

                <div
                  className={
                    isOnDuty
                      ? "profile-verify-pill verified"
                      : "profile-verify-pill pending"
                  }
                >
                  {isOnDuty ? "On Duty" : "Off Duty"}
                </div>
              </>
            )}

            {role === "police" && (
              <div
                className={
                  isPoliceOnDuty
                    ? "profile-verify-pill verified"
                    : "profile-verify-pill pending"
                }
              >
                {isPoliceOnDuty ? "On Duty" : "Off Duty"}
              </div>
            )}
          </div>
        </div>

        {role === "driver" && (
          <div className="profile-card duty-mode-card">
            <div className="duty-mode-header">
              <div>
                <h2>Driver Duty Mode</h2>
                <p>
                  Switch on duty to continuously share your ambulance location.
                  Switch off duty to stop location tracking.
                </p>
              </div>

              {!isOnDuty ? (
                <button
                  type="button"
                  className="live-btn duty-main-btn"
                  onClick={goOnDuty}
                  disabled={dutyLoading}
                >
                  {dutyLoading ? "Starting..." : "Go On Duty"}
                </button>
              ) : (
                <button
                  type="button"
                  className="danger-btn duty-main-btn"
                  onClick={goOffDuty}
                  disabled={dutyLoading}
                >
                  {dutyLoading ? "Stopping..." : "Go Off Duty"}
                </button>
              )}
            </div>

            <div className="duty-status-grid">
              <div className="duty-status-item">
                <span>Status</span>
                <b className={isOnDuty ? "check-ok" : "check-bad"}>
                  {isOnDuty ? "On Duty" : "Off Duty"}
                </b>
              </div>

              <div className="duty-status-item">
                <span>Duty Started At</span>
                <b>
                  {driverProfile?.duty_started_at
                    ? new Date(driverProfile.duty_started_at).toLocaleString()
                    : "-"}
                </b>
              </div>

              <div className="duty-status-item">
                <span>Duty Stopped At</span>
                <b>
                  {driverProfile?.duty_stopped_at
                    ? new Date(driverProfile.duty_stopped_at).toLocaleString()
                    : "-"}
                </b>
              </div>

              <div className="duty-status-item">
                <span>Last Location Time</span>
                <b>
                  {driverProfile?.last_duty_location_at ||
                  lastDutyLocation?.recorded_at
                    ? new Date(
                        driverProfile?.last_duty_location_at ||
                          lastDutyLocation?.recorded_at
                      ).toLocaleString()
                    : "-"}
                </b>
              </div>

              <div className="duty-status-item">
                <span>Last Latitude</span>
                <b>
                  {lastDutyLocation?.lat ||
                    driverProfile?.last_duty_lat ||
                    ambulance?.current_lat ||
                    "-"}
                </b>
              </div>

              <div className="duty-status-item">
                <span>Last Longitude</span>
                <b>
                  {lastDutyLocation?.lng ||
                    driverProfile?.last_duty_lng ||
                    ambulance?.current_lng ||
                    "-"}
                </b>
              </div>
            </div>

            {isOnDuty && (
              <div className="duty-live-note">
                Location is being updated every 5 seconds while this page is open.
              </div>
            )}
          </div>
        )}

        <div className="profile-grid">
          <div className="profile-card">
            <h2>Account Information</h2>

            <div className="profile-detail-row">
              <span>Full Name</span>
              <b>{user?.full_name || "-"}</b>
            </div>

            <div className="profile-detail-row">
              <span>Username</span>
              <b>{user?.username || "-"}</b>
            </div>

            <div className="profile-detail-row">
              <span>Employee / Patient ID</span>
              <b>{user?.employee_code || user?.patient_id || "-"}</b>
            </div>

            <div className="profile-detail-row">
              <span>Email</span>
              <b>{user?.email || "-"}</b>
            </div>

            <div className="profile-detail-row">
              <span>Contact Number</span>
              <b>{user?.phone || "-"}</b>
            </div>

            <div className="profile-detail-row">
              <span>Role</span>
              <b>{getRoleLabel(role)}</b>
            </div>
          </div>

          <div className="profile-card">
            <h2>Profile Picture</h2>

            <div className="profile-detail-row">
              <span>Picture Uploaded</span>
              <b>{profilePictureUploaded ? "Yes" : "No"}</b>
            </div>

            <div className="profile-detail-row">
              <span>One-Time Lock</span>
              <b>{profilePictureLocked ? "Locked" : "Not Locked"}</b>
            </div>

            {!profilePictureLocked ? (
              <form
                onSubmit={uploadProfilePicture}
                className="profile-upload-form"
              >
                <label>Upload Profile Picture</label>

                <input
                  ref={profilePictureInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={(e) => setProfilePictureFile(e.target.files[0])}
                />

                <button type="submit" disabled={actionLoading}>
                  {actionLoading ? "Uploading..." : "Upload & Lock Picture"}
                </button>

                <small>
                  This can be uploaded only one time. After upload, it will be
                  locked.
                </small>
              </form>
            ) : (
              <div className="profile-locked-box">
                Profile picture is uploaded and locked.
              </div>
            )}
          </div>
        </div>

        <div className="profile-card change-password-card">
          <div className="change-password-header">
            <div>
              <h2>Change Password</h2>
              <p>
                Update your login password. After changing, use the new password
                from your next login.
              </p>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => setShowPasswordForm((previous) => !previous)}
            >
              {showPasswordForm ? "Hide" : "Change Password"}
            </button>
          </div>

          {showPasswordForm && (
            <form onSubmit={changePassword} className="change-password-form">
              <div>
                <label>Old Password</label>
                <input
                  type="password"
                  name="old_password"
                  value={passwordData.old_password}
                  onChange={handlePasswordInputChange}
                  placeholder="Enter old password"
                  required
                />
              </div>

              <div>
                <label>New Password</label>
                <input
                  type="password"
                  name="new_password"
                  value={passwordData.new_password}
                  onChange={handlePasswordInputChange}
                  placeholder="Enter new password"
                  required
                />
              </div>

              <div>
                <label>Confirm New Password</label>
                <input
                  type="password"
                  name="confirm_password"
                  value={passwordData.confirm_password}
                  onChange={handlePasswordInputChange}
                  placeholder="Confirm new password"
                  required
                />
              </div>

              <div className="change-password-note">
                Password must be at least 8 characters. Do not use your old
                password again.
              </div>

              <div className="change-password-actions">
                <button type="submit" disabled={passwordLoading}>
                  {passwordLoading ? "Changing..." : "Update Password"}
                </button>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    setShowPasswordForm(false);
                    setPasswordData({
                      old_password: "",
                      new_password: "",
                      confirm_password: "",
                    });
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="profile-grid">
          <div className="profile-card">
            <h2>System Access</h2>

            <div className="profile-detail-row">
              <span>Account Status</span>
              <b>{user?.is_active ? "Active" : "Inactive"}</b>
            </div>

            <div className="profile-detail-row">
              <span>Django Staff</span>
              <b>{user?.is_staff ? "Yes" : "No"}</b>
            </div>

            <div className="profile-detail-row">
              <span>Superuser</span>
              <b>{user?.is_superuser ? "Yes" : "No"}</b>
            </div>

            <div className="profile-detail-row">
              <span>Linked Entity ID</span>
              <b>{user?.linked_entity_id || "-"}</b>
            </div>
          </div>

          {role === "driver" && (
            <div className="profile-card verification-summary-card">
              <h2>Trip Start Eligibility</h2>

              <div className="verification-check-row">
                <span>Profile Picture</span>
                <b className={profilePictureUploaded ? "check-ok" : "check-bad"}>
                  {profilePictureUploaded ? "Completed" : "Pending"}
                </b>
              </div>

              <div className="verification-check-row">
                <span>Aadhaar Mobile OTP</span>
                <b
                  className={
                    aadhaarMobileOtpVerified ? "check-ok" : "check-bad"
                  }
                >
                  {aadhaarMobileOtpVerified ? "Verified" : "Pending"}
                </b>
              </div>

              <div className="verification-check-row">
                <span>Aadhaar Name Verification</span>
                <b className={aadhaarVerified ? "check-ok" : "check-bad"}>
                  {aadhaarVerified ? "Verified" : "Pending"}
                </b>
              </div>

              <div className="verification-check-row">
                <span>Admin Face Video Approval</span>
                <b className={faceVideoApproved ? "check-ok" : "check-bad"}>
                  {faceVideoApproved ? "Approved" : "Pending"}
                </b>
              </div>

              <div
                className={
                  driverFullyVerified
                    ? "verification-final-box success"
                    : "verification-final-box danger"
                }
              >
                {driverFullyVerified
                  ? "You are allowed to create/start trips."
                  : "You cannot create/start trips until verification is completed."}
              </div>
            </div>
          )}
        </div>

        {role === "driver" && (
          <>
            <div className="profile-grid">
              <div className="profile-card">
                <h2>Driver Verification Details</h2>

                {driverProfile ? (
                  <>
                    <div className="profile-detail-row">
                      <span>Aadhaar Number</span>
                      <b>{driverProfile.aadhaar_number || "-"}</b>
                    </div>

                    <div className="profile-detail-row">
                      <span>Aadhaar Mobile OTP</span>
                      <b
                        className={
                          driverProfile.aadhaar_mobile_otp_verified
                            ? "check-ok"
                            : "check-bad"
                        }
                      >
                        {driverProfile.aadhaar_mobile_otp_verified
                          ? "Verified"
                          : "Pending"}
                      </b>
                    </div>

                    <div className="profile-detail-row">
                      <span>Aadhaar Name Match</span>
                      <b
                        className={
                          driverProfile.aadhaar_verified
                            ? "check-ok"
                            : "check-bad"
                        }
                      >
                        {driverProfile.aadhaar_verified ? "Verified" : "Pending"}
                      </b>
                    </div>

                    <div className="profile-detail-row">
                      <span>Aadhaar Verified Name</span>
                      <b>{driverProfile.aadhaar_verified_name || "-"}</b>
                    </div>

                    <div className="profile-detail-row">
                      <span>PAN Card Number</span>
                      <b>{driverProfile.pan_card_number || "-"}</b>
                    </div>

                    <div className="profile-detail-row">
                      <span>Native Location</span>
                      <b>{driverProfile.native_location || "-"}</b>
                    </div>

                    <div className="profile-detail-row full-profile-row">
                      <span>Address</span>
                      <b>{driverProfile.address || "-"}</b>
                    </div>

                    {!driverProfile.aadhaar_mobile_otp_verified ? (
                      <div className="profile-upload-form">
                        <form onSubmit={sendAadhaarOtp}>
                          <label>Enter Aadhaar Number</label>

                          <input
                            type="text"
                            value={aadhaarNumberInput}
                            onChange={(e) =>
                              setAadhaarNumberInput(
                                e.target.value.replace(/\D/g, "")
                              )
                            }
                            placeholder="Enter 12 digit Aadhaar number"
                            maxLength={12}
                          />

                          <button type="submit" disabled={actionLoading}>
                            {actionLoading ? "Sending..." : "Send Aadhaar OTP"}
                          </button>

                          <small>
                            OTP will be sent to your registered driver mobile
                            number: <b>{user?.phone || "-"}</b>
                          </small>
                        </form>

                        {aadhaarOtpSent && (
                          <form
                            onSubmit={verifyAadhaarOtp}
                            className="profile-upload-form"
                          >
                            <label>Enter Aadhaar OTP</label>

                            <input
                              type="text"
                              value={aadhaarOtp}
                              onChange={(e) =>
                                setAadhaarOtp(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder="Enter 6 digit OTP"
                              maxLength={6}
                            />

                            <button type="submit" disabled={actionLoading}>
                              {actionLoading
                                ? "Verifying..."
                                : "Verify Aadhaar OTP"}
                            </button>
                          </form>
                        )}

                        <small>
                          This verifies Aadhaar details inside this system using
                          OTP sent to your registered phone number. It is not
                          UIDAI authentication.
                        </small>
                      </div>
                    ) : !driverProfile.aadhaar_verified ? (
                      <form
                        onSubmit={verifyAadhaar}
                        className="profile-upload-form"
                      >
                        <label>Enter Aadhaar Verified Name</label>

                        <input
                          type="text"
                          value={aadhaarVerifiedName}
                          onChange={(e) =>
                            setAadhaarVerifiedName(e.target.value)
                          }
                          placeholder={`Must match: ${user?.full_name}`}
                        />

                        <button type="submit" disabled={actionLoading}>
                          {actionLoading
                            ? "Verifying..."
                            : "Verify Aadhaar Name"}
                        </button>

                        <small>
                          Aadhaar mobile OTP is verified. Now the verified name
                          must exactly match your registered full name.
                        </small>
                      </form>
                    ) : (
                      <div className="profile-locked-box success">
                        Aadhaar details verified successfully.
                      </div>
                    )}
                  </>
                ) : (
                  <div className="empty-profile-box">
                    No driver profile details found.
                  </div>
                )}
              </div>

              <div className="profile-card">
                <h2>Face Verification Video</h2>

                <div className="profile-detail-row">
                  <span>Status</span>
                  <b>{driverProfile?.face_verification_status || "-"}</b>
                </div>

                <div className="profile-detail-row">
                  <span>Driver Name Stored</span>
                  <b>{driverProfile?.face_verification_driver_name || "-"}</b>
                </div>

                <div className="profile-detail-row">
                  <span>Submitted At</span>
                  <b>{driverProfile?.face_verification_submitted_at || "-"}</b>
                </div>

                <div className="profile-detail-row">
                  <span>Reviewed By</span>
                  <b>
                    {driverProfile?.face_verification_reviewed_by?.full_name ||
                      driverProfile?.face_verification_reviewed_by?.username ||
                      "-"}
                  </b>
                </div>

                <div className="profile-detail-row">
                  <span>Remarks</span>
                  <b>{driverProfile?.face_verification_remarks || "-"}</b>
                </div>

                {driverProfile?.face_verification_video_url && (
                  <div className="verification-video-preview">
                    <video
                      src={driverProfile.face_verification_video_url}
                      controls
                    />
                  </div>
                )}

                {!faceVideoSubmitted ? (
                  <form
                    onSubmit={uploadFaceVideo}
                    className="profile-upload-form"
                  >
                    <label>Upload Face Verification Video</label>

                    <input
                      ref={faceVideoInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/x-matroska"
                      onChange={(e) => setFaceVideoFile(e.target.files[0])}
                    />

                    <button type="submit" disabled={actionLoading}>
                      {actionLoading ? "Uploading..." : "Submit Face Video"}
                    </button>

                    <small>
                      Record a short video clearly showing your face. Driver name
                      will be stored as: {user?.full_name}
                    </small>
                  </form>
                ) : (
                  <div
                    className={
                      faceVideoApproved
                        ? "profile-locked-box success"
                        : "profile-locked-box"
                    }
                  >
                    {faceVideoApproved
                      ? "Face verification video approved by admin."
                      : "Face verification video submitted. Waiting for admin approval."}
                  </div>
                )}
              </div>
            </div>

            <div className="profile-card role-profile-card ambulance-profile-card">
              <h2>Assigned Ambulance</h2>

              {ambulance ? (
                <div className="role-profile-grid">
                  <div className="role-profile-item">
                    <span>Vehicle Number</span>
                    <b>{ambulance.vehicle_number || "-"}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Ambulance Type</span>
                    <b>{ambulance.ambulance_type || "-"}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Status</span>
                    <b>
                      <span className={`status-badge ${effectiveAmbulanceStatus}`}>
                        {effectiveAmbulanceStatus}
                      </span>
                    </b>
                  </div>

                  <div className="role-profile-item">
                    <span>Device ID</span>
                    <b>{ambulance.device_id || "-"}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Current Latitude</span>
                    <b>{ambulance.current_lat || "-"}</b>
                  </div>

                  <div className="role-profile-item">
                    <span>Current Longitude</span>
                    <b>{ambulance.current_lng || "-"}</b>
                  </div>
                </div>
              ) : (
                <div className="empty-profile-box">
                  No ambulance is assigned to this driver.
                </div>
              )}
            </div>
          </>
        )}

        {role === "hospital" && (
          <div className="profile-card role-profile-card hospital-profile-card">
            <h2>Hospital Staff Details</h2>

            <div className="role-profile-grid">
              <div className="role-profile-item">
                <span>Linked Hospital</span>
                <b>{getLinkedHospitalName()}</b>
              </div>

              <div className="role-profile-item">
                <span>Access</span>
                <b>Incoming ambulance cases only</b>
              </div>

              <div className="role-profile-item">
                <span>Dashboard</span>
                <b>Hospital Cases</b>
              </div>

              <div className="role-profile-item">
                <span>Live Route Access</span>
                <b>Only destination hospital trips</b>
              </div>
            </div>
          </div>
        )}

        {role === "police" && (
          <div className="profile-card role-profile-card police-profile-card">
            <h2>Traffic Police Details</h2>

            <div className="role-profile-grid">
              <div className="role-profile-item">
                <span>Duty Status</span>
                <b className={isPoliceOnDuty ? "check-ok" : "check-bad"}>
                  {isPoliceOnDuty ? "On Duty" : "Off Duty"}
                </b>
              </div>

              <div className="role-profile-item">
                <span>Current Duty Officer</span>
                <b>{policeProfile?.police_duty_officer_name || "-"}</b>
              </div>

              <div className="role-profile-item">
                <span>Last Duty Latitude</span>
                <b>{policeProfile?.police_duty_lat || "-"}</b>
              </div>

              <div className="role-profile-item">
                <span>Last Duty Longitude</span>
                <b>{policeProfile?.police_duty_lng || "-"}</b>
              </div>

              <div className="role-profile-item">
                <span>Last Location Update</span>
                <b>
                  {policeProfile?.police_last_location_at
                    ? new Date(
                        policeProfile.police_last_location_at
                      ).toLocaleString()
                    : "-"}
                </b>
              </div>

              <div className="role-profile-item">
                <span>Alert Access</span>
                <b>Only assigned route signal</b>
              </div>

              <div className="role-profile-item">
                <span>Alert Condition</span>
                <b>On duty + ambulance within 5000 meters</b>
              </div>

              <div className="role-profile-item">
                <span>Duty Controls</span>
                <b>Use Police Dashboard</b>
              </div>
            </div>
          </div>
        )}

        {role === "dispatcher" && (
          <div className="profile-card role-profile-card dispatcher-profile-card">
            <h2>Dispatcher Details</h2>

            <div className="role-profile-grid">
              <div className="role-profile-item">
                <span>Operations Access</span>
                <b>Ambulance coordination</b>
              </div>

              <div className="role-profile-item">
                <span>Map Access</span>
                <b>Live Operations Map</b>
              </div>

              <div className="role-profile-item">
                <span>Trips Access</span>
                <b>Emergency trip monitoring</b>
              </div>

              <div className="role-profile-item">
                <span>Alerts</span>
                <b>System level monitoring</b>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default MyProfile;