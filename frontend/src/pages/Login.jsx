import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

function Login() {
  const navigate = useNavigate();

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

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
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [forgotLoading, setForgotLoading] = useState(false);

  const detectedAccount = useMemo(() => {
    const value = loginId.trim().toUpperCase();
    if (!value) return "Secure role-based access";
    if (value.startsWith("PAT-")) return "Patient account detected";
    if (value.startsWith("DRV-")) return "Ambulance driver account detected";
    if (value.startsWith("POL-")) return "Traffic police account detected";
    if (value.startsWith("HSP-")) return "Hospital staff account detected";
    if (value.startsWith("DSP-")) return "Dispatcher account detected";
    if (["HOA-", "HOH-", "HOP-", "HOS-"].some((prefix) => value.startsWith(prefix))) {
      return "Department head account detected";
    }
    if (value.startsWith("ADM-")) return "Administrator account detected";
    return "Employee account detected";
  }, [loginId]);

  const clearEmployeeStorage = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
  };

  const clearPublicStorage = () => {
    localStorage.removeItem("public_profile");
    localStorage.removeItem("public_profile_created_message");
  };

  const isPatientLogin = (value) => value.trim().toUpperCase().startsWith("PAT-");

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
    localStorage.setItem("public_profile", JSON.stringify(response.data.profile));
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

    if (user.role === "police") return navigate("/police-dashboard");
    if (user.role === "hospital") return navigate("/hospital-cases");
    navigate("/dashboard");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    resetMessages();

    const enteredLoginId = loginId.trim();
    if (!enteredLoginId) return setError("Employee ID, Patient ID, or Login ID is required.");
    if (!password.trim()) return setError("Password is required.");

    setLoading(true);
    try {
      if (isPatientLogin(enteredLoginId)) {
        await handlePublicPatientLogin(enteredLoginId);
      } else {
        await handleEmployeeLogin(enteredLoginId);
      }
    } catch (err) {
      clearEmployeeStorage();
      clearPublicStorage();
      if (err.response?.data?.detail) setError(err.response.data.detail);
      else if (err.response?.data) setError(JSON.stringify(err.response.data));
      else setError(err.message || "Login failed.");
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
    if (!identifier) return setError("Employee ID / Patient ID / Login ID is required.");

    setForgotLoading(true);
    try {
      const response = await api.post("/auth/forgot-password/send-otp/", {
        user_identifier: identifier,
      });
      setResetSessionId(response.data.reset_session_id);
      setForgotStep(2);
      setMessage(response.data.message || "OTP sent successfully to your registered mobile number.");
    } catch (err) {
      if (err.response?.data?.sms_error) setError(err.response.data.sms_error);
      else if (err.response?.data?.detail) setError(err.response.data.detail);
      else if (err.response?.data) setError(JSON.stringify(err.response.data));
      else setError("Failed to send OTP.");
    } finally {
      setForgotLoading(false);
    }
  };

  const verifyForgotPasswordOtp = async (e) => {
    e.preventDefault();
    resetMessages();
    if (!resetSessionId) return setError("Reset session missing. Please send OTP again.");
    if (!forgotOtp.trim()) return setError("OTP is required.");

    setForgotLoading(true);
    try {
      const response = await api.post("/auth/forgot-password/verify-otp/", {
        reset_session_id: resetSessionId,
        otp: forgotOtp.trim(),
      });
      setForgotStep(3);
      setMessage(response.data.message || "OTP verified successfully. Please enter a new password.");
    } catch (err) {
      if (err.response?.data?.detail) setError(err.response.data.detail);
      else if (err.response?.data) setError(JSON.stringify(err.response.data));
      else setError("Failed to verify OTP.");
    } finally {
      setForgotLoading(false);
    }
  };

  const resetForgotPassword = async (e) => {
    e.preventDefault();
    resetMessages();

    if (!resetSessionId) return setError("Reset session missing. Please send OTP again.");
    if (!newPassword.trim()) return setError("New password is required.");
    if (newPassword.length < 8) return setError("New password must be at least 8 characters.");
    if (newPassword !== confirmPassword) return setError("New password and confirm password do not match.");

    setForgotLoading(true);
    try {
      const response = await api.post("/auth/forgot-password/reset/", {
        reset_session_id: resetSessionId,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      setMessage(response.data.message || "Password reset successfully. Please login with your new password.");
      setPassword("");
      setLoginId(forgotIdentifier);
      setShowForgotPassword(false);
      setForgotStep(1);
      setResetSessionId("");
      setForgotOtp("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      if (err.response?.data?.detail) setError(err.response.data.detail);
      else if (err.response?.data) setError(JSON.stringify(err.response.data));
      else setError("Failed to reset password.");
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <main className="rr-login-page">
      <div className="rr-login-orb rr-login-orb-one" />
      <div className="rr-login-orb rr-login-orb-two" />

      <section className="rr-login-shell">
        <aside className="rr-login-brand-panel">
          <div className="rr-login-brand-top">
            <div className="rr-login-logo-mark" aria-hidden="true">
              <span>♥</span>
              <b>⌁</b>
            </div>
            <div>
              <h1>Rescue<span>Route</span></h1>
              <p>Smart Ambulance Priority & Traffic Clearance</p>
            </div>
          </div>

          <div className="rr-login-brand-content">
            <span className="rr-login-eyebrow">Emergency Coordination Platform</span>
            <h2>Every second matters.<br />Every route should be clear.</h2>
            <p>
              A unified command platform connecting patients, ambulance drivers,
              traffic police, hospitals, dispatchers, and administrators in real time.
            </p>

            <div className="rr-login-feature-grid">
              <div><strong>Live GPS</strong><span>Ambulance tracking</span></div>
              <div><strong>Smart Alerts</strong><span>Traffic signal clearance</span></div>
              <div><strong>Hospital Sync</strong><span>Bed availability</span></div>
              <div><strong>Role Security</strong><span>Protected dashboards</span></div>
            </div>
          </div>

          <div className="rr-login-system-status">
            <span className="rr-login-status-dot" />
            <div><b>System operational</b><small>Secure access gateway active</small></div>
          </div>
        </aside>

        <section className="rr-login-card">
          <div className="rr-login-mobile-brand">
            <div className="rr-login-logo-mark" aria-hidden="true"><span>♥</span><b>⌁</b></div>
            <div><strong>RescueRoute</strong><small>Emergency coordination platform</small></div>
          </div>

          {!showForgotPassword ? (
            <>
              <header className="rr-login-card-header">
                <span className="rr-login-card-kicker">Secure portal</span>
                <h2>Welcome back</h2>
                <p>Sign in with your employee or patient credentials.</p>
              </header>

              <form className="rr-login-form" onSubmit={handleLogin}>
                <div className="rr-login-field">
                  <label htmlFor="login-id">Login ID</label>
                  <div className="rr-login-input-wrap">
                    <span className="rr-login-input-icon" aria-hidden="true">ID</span>
                    <input
                      id="login-id"
                      type="text"
                      autoComplete="username"
                      placeholder="ADM-0001, DRV-0001, PAT-0001"
                      value={loginId}
                      onChange={(e) => { setLoginId(e.target.value); resetMessages(); }}
                      required
                    />
                  </div>
                  <small className="rr-login-detected-account">{detectedAccount}</small>
                </div>

                <div className="rr-login-field">
                  <div className="rr-login-label-row">
                    <label htmlFor="login-password">Password</label>
                    <button type="button" className="rr-login-text-button" onClick={openForgotPassword}>
                      Forgot password?
                    </button>
                  </div>
                  <div className="rr-login-input-wrap">
                    <span className="rr-login-input-icon" aria-hidden="true">••</span>
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); resetMessages(); }}
                      required
                    />
                    <button
                      type="button"
                      className="rr-login-password-toggle"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                {message && <div className="rr-login-alert rr-login-alert-success">{message}</div>}
                {error && <div className="rr-login-alert rr-login-alert-error">{error}</div>}

                <button className="rr-login-submit" type="submit" disabled={loading}>
                  {loading ? <><span className="rr-login-spinner" />Authenticating...</> : <>Access dashboard <span>→</span></>}
                </button>
              </form>

              <div className="rr-login-divider"><span>New patient?</span></div>

              <button
                type="button"
                className="rr-login-patient-button"
                onClick={() => { clearPublicStorage(); navigate("/public/profile"); }}
              >
                <span className="rr-login-patient-icon">+</span>
                <span><b>Create patient profile</b><small>Register and receive your Patient ID</small></span>
                <strong>→</strong>
              </button>

              <footer className="rr-login-footer-note">
                Protected by JWT authentication and role-based access control.
              </footer>
            </>
          ) : (
            <div className="rr-forgot-panel">
              <button type="button" className="rr-forgot-back" onClick={closeForgotPassword}>← Back to login</button>

              <header className="rr-login-card-header">
                <span className="rr-login-card-kicker">Account recovery</span>
                <h2>Reset password</h2>
                <p>Complete the secure three-step verification process.</p>
              </header>

              <div className="rr-forgot-progress">
                {[1, 2, 3].map((step) => (
                  <div key={step} className={forgotStep >= step ? "active" : ""}>
                    <span>{forgotStep > step ? "✓" : step}</span>
                    <small>{step === 1 ? "Identify" : step === 2 ? "Verify OTP" : "New password"}</small>
                  </div>
                ))}
              </div>

              {message && <div className="rr-login-alert rr-login-alert-success">{message}</div>}
              {error && <div className="rr-login-alert rr-login-alert-error">{error}</div>}

              {forgotStep === 1 && (
                <form className="rr-login-form" onSubmit={sendForgotPasswordOtp}>
                  <div className="rr-login-field">
                    <label htmlFor="forgot-id">Employee ID / Patient ID / Login ID</label>
                    <div className="rr-login-input-wrap">
                      <span className="rr-login-input-icon">ID</span>
                      <input id="forgot-id" type="text" value={forgotIdentifier}
                        placeholder="Enter your registered ID"
                        onChange={(e) => { setForgotIdentifier(e.target.value); resetMessages(); }} required />
                    </div>
                  </div>
                  <button className="rr-login-submit" type="submit" disabled={forgotLoading}>
                    {forgotLoading ? <><span className="rr-login-spinner" />Sending OTP...</> : <>Send verification OTP <span>→</span></>}
                  </button>
                </form>
              )}

              {forgotStep === 2 && (
                <form className="rr-login-form" onSubmit={verifyForgotPasswordOtp}>
                  <div className="rr-login-field">
                    <label htmlFor="forgot-otp">Six-digit OTP</label>
                    <input id="forgot-otp" className="rr-login-otp-input" type="text" inputMode="numeric"
                      placeholder="000000" value={forgotOtp}
                      onChange={(e) => { setForgotOtp(e.target.value.replace(/\D/g, "")); resetMessages(); }}
                      maxLength={6} required />
                  </div>
                  <button className="rr-login-submit" type="submit" disabled={forgotLoading}>
                    {forgotLoading ? <><span className="rr-login-spinner" />Verifying...</> : <>Verify OTP <span>→</span></>}
                  </button>
                  <button type="button" className="rr-login-secondary-action" onClick={sendForgotPasswordOtp} disabled={forgotLoading}>
                    Resend OTP
                  </button>
                </form>
              )}

              {forgotStep === 3 && (
                <form className="rr-login-form" onSubmit={resetForgotPassword}>
                  <div className="rr-login-field">
                    <label htmlFor="new-password">New password</label>
                    <div className="rr-login-input-wrap">
                      <span className="rr-login-input-icon">••</span>
                      <input id="new-password" type={showNewPassword ? "text" : "password"}
                        value={newPassword} placeholder="Minimum 8 characters"
                        onChange={(e) => { setNewPassword(e.target.value); resetMessages(); }} required />
                      <button type="button" className="rr-login-password-toggle" onClick={() => setShowNewPassword((value) => !value)}>
                        {showNewPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>
                  <div className="rr-login-field">
                    <label htmlFor="confirm-password">Confirm password</label>
                    <div className="rr-login-input-wrap">
                      <span className="rr-login-input-icon">••</span>
                      <input id="confirm-password" type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword} placeholder="Re-enter new password"
                        onChange={(e) => { setConfirmPassword(e.target.value); resetMessages(); }} required />
                      <button type="button" className="rr-login-password-toggle" onClick={() => setShowConfirmPassword((value) => !value)}>
                        {showConfirmPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>
                  <button className="rr-login-submit" type="submit" disabled={forgotLoading}>
                    {forgotLoading ? <><span className="rr-login-spinner" />Updating...</> : <>Update password <span>→</span></>}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

export default Login;
