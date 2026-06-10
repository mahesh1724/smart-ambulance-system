import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

function Login() {
  const navigate = useNavigate();

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);

  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [resetSessionId, setResetSessionId] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [forgotLoading, setForgotLoading] = useState(false);

  const clearEmployeeStorage = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
  };

  const clearPublicStorage = () => {
    localStorage.removeItem("public_profile");
    localStorage.removeItem("public_profile_created_message");
  };

  const isPatientLogin = (value) => {
    return value.trim().toUpperCase().startsWith("PAT-");
  };

  const resetMessages = () => {
    setError("");
    setMessage("");
  };

  const handlePublicPatientLogin = async (patientCode) => {
    const response = await api.post("/public-profiles/login/", {
      patient_code: patientCode.trim().toUpperCase(),
      password,
    });

    clearEmployeeStorage();

    localStorage.setItem(
      "public_profile",
      JSON.stringify(response.data.profile)
    );

    navigate("/public/profile");
  };

  const handleEmployeeLogin = async (employeeId) => {
    const tokenResponse = await api.post("/auth/login/", {
      username: employeeId.trim(),
      password,
    });

    localStorage.setItem("access_token", tokenResponse.data.access);
    localStorage.setItem("refresh_token", tokenResponse.data.refresh);

    const userResponse = await api.get("/auth/me/");
    const user = userResponse.data;

    localStorage.setItem("user", JSON.stringify(user));
    clearPublicStorage();

    if (user.role === "police") {
      navigate("/police-dashboard");
      return;
    }

    if (user.role === "hospital") {
      navigate("/hospital-cases");
      return;
    }

    if (user.role === "driver") {
      navigate("/dashboard");
      return;
    }

    if (user.role === "dispatcher") {
      navigate("/dashboard");
      return;
    }

    if (user.is_superuser || user.role === "admin") {
      navigate("/dashboard");
      return;
    }

    navigate("/dashboard");
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    resetMessages();
    setLoading(true);

    const enteredLoginId = loginId.trim();

    if (!enteredLoginId) {
      setError("Employee ID, Patient ID, or Login ID is required.");
      setLoading(false);
      return;
    }

    if (!password.trim()) {
      setError("Password is required.");
      setLoading(false);
      return;
    }

    try {
      if (isPatientLogin(enteredLoginId)) {
        await handlePublicPatientLogin(enteredLoginId);
      } else {
        await handleEmployeeLogin(enteredLoginId);
      }
    } catch (err) {
      clearEmployeeStorage();
      clearPublicStorage();

      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError(err.message || "Login failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const openForgotPassword = () => {
    resetMessages();
    setShowForgotPassword(true);
    setForgotStep(1);
    setForgotIdentifier(loginId.trim());
    setResetSessionId("");
    setForgotOtp("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const closeForgotPassword = () => {
    resetMessages();
    setShowForgotPassword(false);
    setForgotStep(1);
    setForgotIdentifier("");
    setResetSessionId("");
    setForgotOtp("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const sendForgotPasswordOtp = async (e) => {
    e.preventDefault();

    resetMessages();

    const identifier = forgotIdentifier.trim();

    if (!identifier) {
      setError("Employee ID / Patient ID / Login ID is required.");
      return;
    }

    setForgotLoading(true);

    try {
      const response = await api.post("/auth/forgot-password/send-otp/", {
        user_identifier: identifier,
      });

      setResetSessionId(response.data.reset_session_id);
      setForgotStep(2);

      setMessage(
        response.data.message ||
          "OTP sent successfully to your registered mobile number."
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
      setForgotLoading(false);
    }
  };

  const verifyForgotPasswordOtp = async (e) => {
    e.preventDefault();

    resetMessages();

    if (!resetSessionId) {
      setError("Reset session missing. Please send OTP again.");
      return;
    }

    if (!forgotOtp.trim()) {
      setError("OTP is required.");
      return;
    }

    setForgotLoading(true);

    try {
      const response = await api.post("/auth/forgot-password/verify-otp/", {
        reset_session_id: resetSessionId,
        otp: forgotOtp.trim(),
      });

      setForgotStep(3);

      setMessage(
        response.data.message ||
          "OTP verified successfully. Please enter new password."
      );
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to verify OTP.");
      }
    } finally {
      setForgotLoading(false);
    }
  };

  const resetForgotPassword = async (e) => {
    e.preventDefault();

    resetMessages();

    if (!resetSessionId) {
      setError("Reset session missing. Please send OTP again.");
      return;
    }

    if (!newPassword.trim()) {
      setError("New password is required.");
      return;
    }

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    setForgotLoading(true);

    try {
      const response = await api.post("/auth/forgot-password/reset/", {
        reset_session_id: resetSessionId,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      setMessage(
        response.data.message ||
          "Password reset successfully. Please login with your new password."
      );

      setPassword("");
      setLoginId(forgotIdentifier);
      setShowForgotPassword(false);
      setForgotStep(1);
      setResetSessionId("");
      setForgotOtp("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to reset password.");
      }
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Smart Ambulance System</h1>
        <p>Priority and Traffic Clearance Platform</p>

        {!showForgotPassword ? (
          <>
            <form onSubmit={handleLogin}>
              <label>Employee ID / Patient ID / Login ID</label>
              <input
                type="text"
                placeholder="Example: ADM-0001, DRV-0001, POL-0001, PAT-0001"
                value={loginId}
                onChange={(e) => {
                  setLoginId(e.target.value);
                  resetMessages();
                }}
                required
              />

              <label>Password</label>
              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  resetMessages();
                }}
                required
              />

              {message && <div className="success-box">{message}</div>}
              {error && <div className="error-box">{error}</div>}

              <button type="submit" disabled={loading}>
                {loading ? "Logging in..." : "Login"}
              </button>
            </form>

            <div className="forgot-password-link-box">
              <button
                type="button"
                className="forgot-password-link"
                onClick={openForgotPassword}
              >
                Forgot Password?
              </button>
            </div>

            <div className="login-helper-box">
              <p>
                New public patient? Create your patient profile first and get
                your Patient ID.
              </p>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  clearPublicStorage();
                  navigate("/public/profile");
                }}
              >
                Create Patient Profile
              </button>
            </div>

            <div className="login-info-box">
              <p>
                Employees can login using Employee ID like DRV-0001, POL-0001,
                HOP-0001. Public patients can login using Patient ID like
                PAT-0001.
              </p>
            </div>
          </>
        ) : (
          <div className="forgot-password-card">
            <div className="forgot-password-header">
              <h2>Forgot Password</h2>
              <p>
                Reset your password using OTP sent to your registered mobile
                number.
              </p>
            </div>

            {message && <div className="success-box">{message}</div>}
            {error && <div className="error-box">{error}</div>}

            {forgotStep === 1 && (
              <form onSubmit={sendForgotPasswordOtp}>
                <label>Employee ID / Patient ID / Login ID</label>
                <input
                  type="text"
                  placeholder="Example: DRV-0001, POL-0001, PAT-0001"
                  value={forgotIdentifier}
                  onChange={(e) => {
                    setForgotIdentifier(e.target.value);
                    resetMessages();
                  }}
                  required
                />

                <button type="submit" disabled={forgotLoading}>
                  {forgotLoading ? "Sending OTP..." : "Send OTP"}
                </button>
              </form>
            )}

            {forgotStep === 2 && (
              <form onSubmit={verifyForgotPasswordOtp}>
                <label>Enter OTP</label>
                <input
                  type="text"
                  placeholder="Enter 6 digit OTP"
                  value={forgotOtp}
                  onChange={(e) => {
                    setForgotOtp(e.target.value.replace(/\D/g, ""));
                    resetMessages();
                  }}
                  maxLength={6}
                  required
                />

                <button type="submit" disabled={forgotLoading}>
                  {forgotLoading ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={sendForgotPasswordOtp}
                  disabled={forgotLoading}
                >
                  Resend OTP
                </button>
              </form>
            )}

            {forgotStep === 3 && (
              <form onSubmit={resetForgotPassword}>
                <label>New Password</label>
                <input
                  type="password"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    resetMessages();
                  }}
                  required
                />

                <label>Confirm New Password</label>
                <input
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    resetMessages();
                  }}
                  required
                />

                <button type="submit" disabled={forgotLoading}>
                  {forgotLoading ? "Resetting..." : "Reset Password"}
                </button>
              </form>
            )}

            <div className="forgot-password-footer">
              <button
                type="button"
                className="secondary-btn"
                onClick={closeForgotPassword}
              >
                Back to Login
              </button>
            </div>

            <div className="login-info-box">
              <p>
                For now, OTP will be shown in the Django terminal because
                SMS_OTP_MODE is set to console. Later, Fast2SMS can send the
                same OTP to mobile after approval.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Login;