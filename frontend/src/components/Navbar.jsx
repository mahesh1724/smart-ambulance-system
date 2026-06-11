import { useNavigate } from "react-router-dom";
import Notifications from "./Notifications";

function Navbar({ onMenuClick }) {
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("user"));
  const publicProfile = JSON.parse(localStorage.getItem("public_profile"));

  const displayName =
    publicProfile?.full_name ||
    user?.full_name ||
    user?.employee_code ||
    "User";

  const displayRole = publicProfile
    ? "public"
    : user?.is_superuser
    ? "admin"
    : user?.role || "";

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");

    localStorage.removeItem("public_profile");
    localStorage.removeItem("public_profile_created_message");

    navigate("/login");
  };

  return (
    <div className="navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          ☰
        </button>

        <div>
          <h2>RescueRoute</h2>
          <p>Traffic Clearance Support</p>
        </div>
      </div>

      <div className="navbar-right">
        {!publicProfile && <Notifications />}

        <span>
          {displayName} <b>({displayRole})</b>
        </span>

        <button type="button" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </div>
  );
}

export default Navbar;