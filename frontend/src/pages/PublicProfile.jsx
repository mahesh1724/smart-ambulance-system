import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function PublicProfile() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(() => {
    const savedProfile = localStorage.getItem("public_profile");
    return savedProfile ? JSON.parse(savedProfile) : null;
  });

  const [formData, setFormData] = useState({
    full_name: "",
    phone: "",
    password: "",
    profile_photo: null,
    aadhaar_demo_id: "",
    address: "",
    street: "",
    city: "",
    district: "",
    state: "",
    pincode: "",
    lat: "",
    lng: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
  });

  const [editData, setEditData] = useState({
    full_name: "",
    phone: "",
    profile_photo: null,
    aadhaar_demo_id: "",
    address: "",
    street: "",
    city: "",
    district: "",
    state: "",
    pincode: "",
    lat: "",
    lng: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
  });

  const [otp, setOtp] = useState("");
  

  const [passwordData, setPasswordData] = useState({
    old_password: "",
    new_password: "",
    confirm_password: "",
  });

  const [creating, setCreating] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [showCompleteForm, setShowCompleteForm] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const savedProfile = localStorage.getItem("public_profile");

    if (savedProfile) {
      const parsedProfile = JSON.parse(savedProfile);
      setProfile(parsedProfile);
      fillEditForm(parsedProfile);
    }
  }, []);

  useEffect(() => {
    setImageFailed(false);
  }, [profile?.id, profile?.profile_photo_url, profile?.profile_photo]);

  const backendRoot = useMemo(() => {
    const baseUrl = api.defaults.baseURL || "";
    return baseUrl.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "");
  }, []);

  const getSafeText = (value) => {
    if (value === null || value === undefined) return "";
    return String(value).trim();
  };

  const getProfilePhotoUrl = (profileData = profile) => {
    const rawUrl = profileData?.profile_photo_url || profileData?.profile_photo || "";
    const url = getSafeText(rawUrl);

    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    if (url.startsWith("/")) return `${backendRoot}${url}`;

    return `${backendRoot}/${url}`;
  };

  const hasProfilePhoto = (profileData = profile) => {
    return Boolean(getProfilePhotoUrl(profileData));
  };

  const getInitialLetter = () => {
    const name = getSafeText(profile?.full_name);
    return name ? name.charAt(0).toUpperCase() : "P";
  };

  const savePublicProfile = (updatedProfile, showCreatedMessage = false) => {
    setProfile(updatedProfile);
    fillEditForm(updatedProfile);
    localStorage.setItem("public_profile", JSON.stringify(updatedProfile));

    if (showCreatedMessage) {
      localStorage.setItem("public_profile_created_message", "true");
    }
  };

  const fillEditForm = (profileData) => {
    setEditData({
      full_name: profileData?.full_name || "",
      phone: profileData?.phone || "",
      profile_photo: null,
      aadhaar_demo_id: profileData?.aadhaar_demo_id || "",
      address: profileData?.address || "",
      street: profileData?.street || "",
      city: profileData?.city || "",
      district: profileData?.district || "",
      state: profileData?.state || "",
      pincode: profileData?.pincode || "",
      lat: profileData?.lat || "",
      lng: profileData?.lng || "",
      emergency_contact_name: profileData?.emergency_contact_name || "",
      emergency_contact_phone: profileData?.emergency_contact_phone || "",
    });
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: files ? files[0] : value,
    }));
  };

  const handleEditChange = (e) => {
    const { name, value, files } = e.target;

    setEditData((previous) => ({
      ...previous,
      [name]: files ? files[0] : value,
    }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;

    setPasswordData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const getCurrentLocationForCreate = () => {
    captureCurrentLocation((lat, lng) => {
      setFormData((previous) => ({
        ...previous,
        lat,
        lng,
      }));
    });
  };

  const getCurrentLocationForEdit = () => {
    captureCurrentLocation((lat, lng) => {
      setEditData((previous) => ({
        ...previous,
        lat,
        lng,
      }));
    });
  };

  const captureCurrentLocation = (callback) => {
    setMessage("");
    setError("");

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(7);
        const lng = position.coords.longitude.toFixed(7);

        callback(lat, lng);
        setMessage("Current location captured successfully.");
      },
      () => {
        setError("Failed to get current location. Please allow location access.");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const validateProfileForm = () => {
    if (!formData.full_name.trim()) return "Full name is required.";
    if (!formData.phone.trim()) return "Phone number is required.";
    if (formData.phone.trim().length < 10) {
      return "Phone number must contain at least 10 digits.";
    }

    if (!formData.password.trim()) return "Password is required.";
    if (formData.password.trim().length < 4) {
      return "Password must be at least 4 characters.";
    }

    return "";
  };

  const createProfile = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    const validationError = validateProfileForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setCreating(true);

    try {
      const payload = new FormData();

      payload.append("full_name", formData.full_name.trim());
      payload.append("phone", formData.phone.trim());
      payload.append("password", formData.password);

      if (formData.profile_photo) {
        payload.append("profile_photo", formData.profile_photo);
      }

      payload.append("aadhaar_demo_id", formData.aadhaar_demo_id.trim());
      payload.append("address", formData.address.trim());
      payload.append("street", formData.street.trim());
      payload.append("city", formData.city.trim());
      payload.append("district", formData.district.trim());
      payload.append("state", formData.state.trim());
      payload.append("pincode", formData.pincode.trim());

      if (formData.lat) payload.append("lat", formData.lat);
      if (formData.lng) payload.append("lng", formData.lng);

      payload.append(
        "emergency_contact_name",
        formData.emergency_contact_name.trim()
      );
      payload.append(
        "emergency_contact_phone",
        formData.emergency_contact_phone.trim()
      );

      const response = await api.post("/public-profiles/", payload, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      savePublicProfile(response.data, true);

      setMessage(
        `Patient profile created successfully. Your Patient ID is ${response.data.patient_code}.`
      );

      setShowCompleteForm(!response.data.is_profile_completed);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to create patient profile.");
      }
    } finally {
      setCreating(false);
    }
  };

  const updateProfile = async (e) => {
    e.preventDefault();

    if (!profile?.id) {
      setError("Profile ID not found.");
      return;
    }

    setSavingProfile(true);
    setMessage("");
    setError("");

    try {
      const payload = new FormData();

      payload.append("full_name", editData.full_name.trim());
      payload.append("phone", editData.phone.trim());
      payload.append("aadhaar_demo_id", editData.aadhaar_demo_id.trim());
      payload.append("address", editData.address.trim());
      payload.append("street", editData.street.trim());
      payload.append("city", editData.city.trim());
      payload.append("district", editData.district.trim());
      payload.append("state", editData.state.trim());
      payload.append("pincode", editData.pincode.trim());

      if (editData.lat) payload.append("lat", editData.lat);
      if (editData.lng) payload.append("lng", editData.lng);

      payload.append(
        "emergency_contact_name",
        editData.emergency_contact_name.trim()
      );
      payload.append(
        "emergency_contact_phone",
        editData.emergency_contact_phone.trim()
      );

      if (editData.profile_photo) {
        payload.append("profile_photo", editData.profile_photo);
      }

      const response = await api.patch(
        `/public-profiles/${profile.id}/public-update/`,
        payload,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      savePublicProfile(response.data.profile);

      setMessage(response.data.message || "Patient profile updated successfully.");

      if (response.data.profile.is_profile_completed) {
        setShowCompleteForm(false);
      }
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to update patient profile.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();

    if (!profile?.id) {
      setError("Profile ID not found.");
      return;
    }

    setMessage("");
    setError("");

    if (!passwordData.old_password.trim()) {
      setError("Old password is required.");
      return;
    }

    if (!passwordData.new_password.trim()) {
      setError("New password is required.");
      return;
    }

    if (passwordData.new_password.length < 4) {
      setError("New password must be at least 4 characters.");
      return;
    }

    if (passwordData.new_password !== passwordData.confirm_password) {
      setError("New password and confirm password do not match.");
      return;
    }

    setChangingPassword(true);

    try {
      const response = await api.post(
        `/public-profiles/${profile.id}/change-password/`,
        {
          old_password: passwordData.old_password,
          new_password: passwordData.new_password,
          confirm_password: passwordData.confirm_password,
        }
      );

      setPasswordData({
        old_password: "",
        new_password: "",
        confirm_password: "",
      });
      setShowPasswordForm(false);
      setMessage(response.data.message || "Password changed successfully.");
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to change password.");
      }
    } finally {
      setChangingPassword(false);
    }
  };

  const logoutPublicProfile = () => {
    localStorage.removeItem("public_profile");
    localStorage.removeItem("public_profile_created_message");
    setProfile(null);
    setMessage("");
    setError("");
    navigate("/login");
  };

  const sendOtp = async () => {
  setOtpLoading(true);
  setMessage("");
  setError("");

  if (!profile?.phone) {
    setError("Phone number not found in profile.");
    setOtpLoading(false);
    return;
  }

  try {
    const response = await api.post("/public-profiles/send-otp/", {
      phone: profile.phone,
    });

    setMessage(
      response.data.message || "OTP sent successfully to your mobile number."
    );
  } catch (err) {
    if (err.response?.data?.sms_error) {
      setError(err.response.data.sms_error);
    } else if (err.response?.data?.detail) {
      setError(err.response.data.detail);
    } else if (err.response?.data) {
      setError(JSON.stringify(err.response.data));
    } else {
      setError("Failed to send OTP.");
    }
  } finally {
    setOtpLoading(false);
  }
};

  const verifyOtp = async () => {
    setOtpLoading(true);
    setMessage("");
    setError("");

    if (!profile?.phone) {
      setError("Phone number not found in profile.");
      setOtpLoading(false);
      return;
    }

    if (!otp.trim()) {
      setError("OTP is required.");
      setOtpLoading(false);
      return;
    }

    try {
      const response = await api.post("/public-profiles/verify-otp/", {
        phone: profile.phone,
        otp,
      });

      savePublicProfile(response.data.profile);
      setMessage("Phone number verified successfully.");
      setOtp("");
      

      if (response.data.profile.is_profile_completed) {
        setShowCompleteForm(false);
      }
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to verify OTP.");
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const getMissingFields = () => {
    if (!profile) return [];

    const missing = [];

    if (!profile.full_name) missing.push("Full Name");
    if (!profile.phone) missing.push("Phone");
    if (!hasProfilePhoto(profile)) missing.push("Profile Photo");
    if (!profile.aadhaar_demo_id) missing.push("Aadhaar / Demo ID");
    if (!profile.address) missing.push("Address");
    if (!profile.street) missing.push("Street");
    if (!profile.city) missing.push("City");
    if (!profile.district) missing.push("District");
    if (!profile.state) missing.push("State");
    if (!profile.pincode) missing.push("Pincode");
    if (!profile.lat) missing.push("Latitude");
    if (!profile.lng) missing.push("Longitude");
    if (!profile.emergency_contact_name) missing.push("Emergency Contact Name");
    if (!profile.emergency_contact_phone) missing.push("Emergency Contact Phone");
    if (!profile.phone_verified) missing.push("Phone OTP Verification");

    return missing;
  };

  const missingFields = getMissingFields();
  const profilePhotoUrl = getProfilePhotoUrl(profile);

  const showCreatedMessage =
    localStorage.getItem("public_profile_created_message") === "true";

  if (!profile) {
    return (
      <Layout>
        <div className="page public-profile-create-page">
          <div className="public-profile-create-hero">
            <div>
              <h1>Create Patient Profile</h1>
              <p>
                Create your public patient profile and get your Patient ID. You
                can later login using your Patient ID and password.
              </p>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/login")}
            >
              Back to Login
            </button>
          </div>

          {message && <div className="success-box">{message}</div>}
          {error && <div className="error-box">{error}</div>}

          <div className="form-card public-patient-create-card">
            <h2>Patient Registration</h2>
            <p>
              Fill your emergency profile details. Your Patient ID will be
              generated automatically after registration.
            </p>

            <form onSubmit={createProfile} className="data-form">
              <div>
                <label>Full Name</label>
                <input
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleChange}
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div>
                <label>Phone</label>
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter phone number"
                  required
                />
              </div>

              <div>
                <label>Password</label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Create password"
                  required
                />
              </div>

              <div>
                <label>Profile Photo</label>
                <input
                  type="file"
                  name="profile_photo"
                  accept="image/*"
                  onChange={handleChange}
                />
              </div>

              <div>
                <label>Aadhaar / Demo ID</label>
                <input
                  type="text"
                  name="aadhaar_demo_id"
                  value={formData.aadhaar_demo_id}
                  onChange={handleChange}
                  placeholder="Enter Aadhaar/demo ID"
                />
              </div>

              <div>
                <label>Emergency Contact Name</label>
                <input
                  type="text"
                  name="emergency_contact_name"
                  value={formData.emergency_contact_name}
                  onChange={handleChange}
                  placeholder="Enter emergency contact name"
                />
              </div>

              <div>
                <label>Emergency Contact Phone</label>
                <input
                  type="text"
                  name="emergency_contact_phone"
                  value={formData.emergency_contact_phone}
                  onChange={handleChange}
                  placeholder="Enter emergency contact phone"
                />
              </div>

              <div className="full-width">
                <label>Address</label>
                <textarea
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="Enter full address"
                />
              </div>

              <div>
                <label>Street</label>
                <input
                  type="text"
                  name="street"
                  value={formData.street}
                  onChange={handleChange}
                  placeholder="Enter street"
                />
              </div>

              <div>
                <label>City</label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="Enter city"
                />
              </div>

              <div>
                <label>District</label>
                <input
                  type="text"
                  name="district"
                  value={formData.district}
                  onChange={handleChange}
                  placeholder="Enter district"
                />
              </div>

              <div>
                <label>State</label>
                <input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  placeholder="Enter state"
                />
              </div>

              <div>
                <label>Pincode</label>
                <input
                  type="text"
                  name="pincode"
                  value={formData.pincode}
                  onChange={handleChange}
                  placeholder="Enter pincode"
                />
              </div>

              <div>
                <label>Latitude</label>
                <input
                  type="text"
                  name="lat"
                  value={formData.lat}
                  onChange={handleChange}
                  placeholder="Latitude"
                />
              </div>

              <div>
                <label>Longitude</label>
                <input
                  type="text"
                  name="lng"
                  value={formData.lng}
                  onChange={handleChange}
                  placeholder="Longitude"
                />
              </div>

              <div className="public-profile-location-note">
                Use Current Location to save your pickup coordinates. This helps
                ambulance drivers identify your emergency location faster.
              </div>

              <div className="full-width form-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={getCurrentLocationForCreate}
                >
                  Use Current Location
                </button>

                <button type="submit" disabled={creating}>
                  {creating ? "Creating..." : "Create Patient Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="page public-profile-view-page">
        <div className="patient-profile-hero">
  <div>
    <span className="patient-profile-kicker">Public Patient Account</span>
    <h1>My Patient Profile</h1>
    <p>
      Share your Patient ID with the ambulance driver during emergency
      pickup.
    </p>
  </div>

  <div className="patient-profile-id-card">
    <span>Patient ID</span>
    <b>{profile.patient_code}</b>
  </div>
</div>

<div className="sub-tabs patient-sub-tabs">
  <button
    type="button"
    onClick={() => {
      fillEditForm(profile);
      setShowCompleteForm((previous) => !previous);
      setShowPasswordForm(false);
    }}
  >
    {showCompleteForm ? "Hide Profile Form" : "Complete / Edit Profile"}
  </button>

  <button
    type="button"
    onClick={() => {
      setShowPasswordForm((previous) => !previous);
      setShowCompleteForm(false);
      setPasswordData({
        old_password: "",
        new_password: "",
        confirm_password: "",
      });
    }}
  >
    {showPasswordForm ? "Hide Password Form" : "Change Password"}
  </button>

  {!profile.phone_verified && (
    <button
      type="button"
      onClick={sendOtp}
      disabled={otpLoading}
    >
      {otpLoading ? "Sending OTP..." : "Send OTP"}
    </button>
  )}

  <button
    type="button"
    onClick={() => navigate("/public-hospitals")}
  >
    Hospitals
  </button>

  <button
    type="button"
    onClick={() => navigate("/public-booking")}
  >
    Book Ambulance
  </button>

  <button
    type="button"
    className="danger-btn"
    onClick={logoutPublicProfile}
  >
    Logout
  </button>
</div>

{showCreatedMessage && profile?.patient_code && (
          <div className="success-box patient-id-created-box">
            Patient profile created successfully. Your Patient ID is{" "}
            <b>{profile.patient_code}</b>.
          </div>
        )}

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        <div className="public-profile-status-grid">
          <div className="public-profile-status-card">
            <span>Profile Status</span>
            <b className={profile.is_profile_completed ? "check-ok" : "check-bad"}>
              {profile.is_profile_completed ? "Completed" : "Incomplete"}
            </b>
          </div>

          <div className="public-profile-status-card">
            <span>Phone Verification</span>
            <b className={profile.phone_verified ? "check-ok" : "check-bad"}>
              {profile.phone_verified ? "Verified" : "Pending"}
            </b>
          </div>

          <div className="public-profile-status-card">
            <span>Missing Fields</span>
            <b>{missingFields.length}</b>
          </div>
        </div>

        {!profile.is_profile_completed && (
          <div className="form-card missing-profile-card">
            <div className="missing-profile-header">
              <div>
                <h2>Complete Your Profile</h2>
                <p>
                  Fill the missing details below. Once all required details,
                  profile photo, location, emergency contact, and OTP
                  verification are completed, your profile will be marked as
                  completed.
                </p>
              </div>

              <button
                type="button"
                className="live-btn"
                onClick={() => {
                  fillEditForm(profile);
                  setShowCompleteForm((previous) => !previous);
                }}
              >
                {showCompleteForm ? "Hide Form" : "Complete Profile"}
              </button>
            </div>

            <div className="missing-fields-list">
              {missingFields.map((field) => (
                <span key={field}>{field}</span>
              ))}
            </div>
          </div>
        )}

        {showCompleteForm && (
          <div className="form-card public-patient-create-card">
            <h2>Update Missing Details</h2>
            <p>
              Complete or update your emergency profile details. Existing values
              are already filled.
            </p>

            <form onSubmit={updateProfile} className="data-form">
              <div>
                <label>Full Name</label>
                <input
                  type="text"
                  name="full_name"
                  value={editData.full_name}
                  onChange={handleEditChange}
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label>Phone</label>
                <input
                  type="text"
                  name="phone"
                  value={editData.phone}
                  onChange={handleEditChange}
                  placeholder="Enter phone number"
                />
              </div>

              <div>
                <label>Profile Photo</label>
                <input
                  type="file"
                  name="profile_photo"
                  accept="image/*"
                  onChange={handleEditChange}
                />
              </div>

              <div>
                <label>Aadhaar / Demo ID</label>
                <input
                  type="text"
                  name="aadhaar_demo_id"
                  value={editData.aadhaar_demo_id}
                  onChange={handleEditChange}
                  placeholder="Enter Aadhaar/demo ID"
                />
              </div>

              <div>
                <label>Emergency Contact Name</label>
                <input
                  type="text"
                  name="emergency_contact_name"
                  value={editData.emergency_contact_name}
                  onChange={handleEditChange}
                  placeholder="Enter emergency contact name"
                />
              </div>

              <div>
                <label>Emergency Contact Phone</label>
                <input
                  type="text"
                  name="emergency_contact_phone"
                  value={editData.emergency_contact_phone}
                  onChange={handleEditChange}
                  placeholder="Enter emergency contact phone"
                />
              </div>

              <div className="full-width">
                <label>Address</label>
                <textarea
                  name="address"
                  value={editData.address}
                  onChange={handleEditChange}
                  placeholder="Enter full address"
                />
              </div>

              <div>
                <label>Street</label>
                <input
                  type="text"
                  name="street"
                  value={editData.street}
                  onChange={handleEditChange}
                  placeholder="Enter street"
                />
              </div>

              <div>
                <label>City</label>
                <input
                  type="text"
                  name="city"
                  value={editData.city}
                  onChange={handleEditChange}
                  placeholder="Enter city"
                />
              </div>

              <div>
                <label>District</label>
                <input
                  type="text"
                  name="district"
                  value={editData.district}
                  onChange={handleEditChange}
                  placeholder="Enter district"
                />
              </div>

              <div>
                <label>State</label>
                <input
                  type="text"
                  name="state"
                  value={editData.state}
                  onChange={handleEditChange}
                  placeholder="Enter state"
                />
              </div>

              <div>
                <label>Pincode</label>
                <input
                  type="text"
                  name="pincode"
                  value={editData.pincode}
                  onChange={handleEditChange}
                  placeholder="Enter pincode"
                />
              </div>

              <div>
                <label>Latitude</label>
                <input
                  type="text"
                  name="lat"
                  value={editData.lat}
                  onChange={handleEditChange}
                  placeholder="Latitude"
                />
              </div>

              <div>
                <label>Longitude</label>
                <input
                  type="text"
                  name="lng"
                  value={editData.lng}
                  onChange={handleEditChange}
                  placeholder="Longitude"
                />
              </div>

              <div className="public-profile-location-note">
                Use Current Location if latitude and longitude are missing.
              </div>

              <div className="full-width form-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={getCurrentLocationForEdit}
                >
                  Use Current Location
                </button>

                <button type="submit" disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Save Profile Details"}
                </button>
              </div>
            </form>
          </div>
        )}

        {!profile.phone_verified && (
          <div className="form-card otp-verification-card">
            <h2>Phone OTP Verification</h2>
            <p>
              Phone verification is required to complete your public patient
              profile.
            </p>

            <div className="data-form">
              <div>
                <label>Send OTP</label>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={sendOtp}
                  disabled={otpLoading}
                >
                  {otpLoading ? "Sending..." : "Send Demo OTP"}
                </button>

              </div>

              <div>
                <label>Enter OTP</label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP"
                />
              </div>

              <div>
                <label>Verify OTP</label>
                <button
                  type="button"
                  className="live-btn"
                  onClick={verifyOtp}
                  disabled={otpLoading}
                >
                  {otpLoading ? "Verifying..." : "Verify OTP"}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="form-card public-profile-summary-card">
          <div className="public-profile-main-card">
            <div>
              <h2>{profile.full_name}</h2>
              <p>
                <b>Patient ID:</b> {profile.patient_code}
              </p>
              <p>
                <b>Phone:</b> {profile.phone}
              </p>
              <p>
                <b>Profile Completed:</b>{" "}
                <span
                  className={
                    profile.is_profile_completed ? "check-ok" : "check-bad"
                  }
                >
                  {profile.is_profile_completed ? "Yes" : "No"}
                </span>
              </p>
            </div>

            {profilePhotoUrl && !imageFailed ? (
              <div className="public-profile-photo-preview">
                <img
                  src={profilePhotoUrl}
                  alt="Patient"
                  onError={() => setImageFailed(true)}
                />
              </div>
            ) : (
              <div className="public-profile-photo-placeholder">
                {getInitialLetter()}
              </div>
            )}
          </div>
        </div>

        <div className="form-card change-password-card public-change-password-card">
          <div className="change-password-header">
            <div>
              <h2>Change Password</h2>
              <p>
                Update your public patient account password using your old
                password.
              </p>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                setShowPasswordForm((previous) => !previous);
                setPasswordData({
                  old_password: "",
                  new_password: "",
                  confirm_password: "",
                });
              }}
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
                  onChange={handlePasswordChange}
                  placeholder="Enter old password"
                />
              </div>

              <div>
                <label>New Password</label>
                <input
                  type="password"
                  name="new_password"
                  value={passwordData.new_password}
                  onChange={handlePasswordChange}
                  placeholder="Enter new password"
                />
              </div>

              <div>
                <label>Confirm Password</label>
                <input
                  type="password"
                  name="confirm_password"
                  value={passwordData.confirm_password}
                  onChange={handlePasswordChange}
                  placeholder="Confirm new password"
                />
              </div>

              <div className="change-password-note">
                After changing password, use your Patient ID and new password for
                the next login.
              </div>

              <div className="change-password-actions">
                <button type="submit" disabled={changingPassword}>
                  {changingPassword ? "Changing..." : "Save New Password"}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="form-card">
          <h2>Personal Details</h2>

          <div className="public-profile-details-grid">
            <div>
              <span>Patient ID</span>
              <b>{profile.patient_code}</b>
            </div>

            <div>
              <span>Full Name</span>
              <b>{profile.full_name || "-"}</b>
            </div>

            <div>
              <span>Phone</span>
              <b>{profile.phone || "-"}</b>
            </div>

            <div>
              <span>Aadhaar / Demo ID</span>
              <b>{profile.aadhaar_demo_id || "-"}</b>
            </div>

            <div>
              <span>Address</span>
              <b>{profile.address || "-"}</b>
            </div>

            <div>
              <span>Street</span>
              <b>{profile.street || "-"}</b>
            </div>

            <div>
              <span>City</span>
              <b>{profile.city || "-"}</b>
            </div>

            <div>
              <span>District</span>
              <b>{profile.district || "-"}</b>
            </div>

            <div>
              <span>State</span>
              <b>{profile.state || "-"}</b>
            </div>

            <div>
              <span>Pincode</span>
              <b>{profile.pincode || "-"}</b>
            </div>

            <div>
              <span>Latitude</span>
              <b>{profile.lat || "-"}</b>
            </div>

            <div>
              <span>Longitude</span>
              <b>{profile.lng || "-"}</b>
            </div>

            <div>
              <span>Emergency Contact Name</span>
              <b>{profile.emergency_contact_name || "-"}</b>
            </div>

            <div>
              <span>Emergency Contact Phone</span>
              <b>{profile.emergency_contact_phone || "-"}</b>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default PublicProfile;
