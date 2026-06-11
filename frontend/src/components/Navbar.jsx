import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Notifications from "./Notifications";
import Sidebar from "./Sidebar";

function Navbar() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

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

  const closeMenu = () => {
    setMenuOpen(false);
  };

  return (
    <>
      <div className="navbar">
        <div className="rr-mobile-navbar-left">
          <button
            type="button"
            className="rr-mobile-menu-button"
            onClick={() => setMenuOpen(true)}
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

      {menuOpen && (
        <>
          <div
            onClick={closeMenu}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(2, 6, 23, 0.72)",
              backdropFilter: "blur(5px)",
              zIndex: 99998,
            }}
          />

          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "84vw",
              maxWidth: "340px",
              minWidth: "280px",
              height: "100vh",
              background: "linear-gradient(180deg, #020617, #0f172a)",
              zIndex: 99999,
              padding: "16px",
              overflowY: "auto",
              boxShadow: "24px 0 70px rgba(0,0,0,0.55)",
            }}
          >
            <div className="rr-mobile-drawer-header">
              <div>
                <h3>RescueRoute</h3>
                <p>Menu</p>
              </div>

              <button
                type="button"
                className="rr-mobile-drawer-close"
                onClick={closeMenu}
              >
                ×
              </button>
            </div>

            <div className="rr-mobile-sidebar-content">
              <Sidebar onNavigate={closeMenu} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default Navbar;