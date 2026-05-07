import { useState } from "react";
import { NavLink } from "react-router-dom";

function Sidebar() {
  const user = JSON.parse(localStorage.getItem("user"));
  const publicProfile = JSON.parse(localStorage.getItem("public_profile"));

  const role = publicProfile
    ? "public"
    : user?.is_superuser
    ? "admin"
    : user?.role;

  const [patientsOpen, setPatientsOpen] = useState(false);

  const canSeePublicPages = role === "public";

  const canSeeDashboard =
    role === "admin" || role === "dispatcher" || role === "driver";

  const canSeePoliceDashboard = role === "police";

  const canSeeMyProfile =
    role === "driver" ||
    role === "hospital" ||
    role === "police" ||
    role === "dispatcher";

  const canSeeUsers = role === "admin";
  const canSeeDriverVerifications = role === "admin";
  const canSeeAdminMessages = role === "admin";

  const canSeeMasterData = role === "admin" || role === "dispatcher";

  const canSeeTrips = ["admin", "dispatcher", "driver", "hospital"].includes(
    role
  );

  const canSeeDriverBookings = role === "driver";

  const canSeeAlerts = ["admin", "dispatcher", "driver", "police"].includes(
    role
  );

  const canSeeTelemetry = role === "admin" || role === "dispatcher";

  const canSeeReports = role === "admin" || role === "dispatcher";
  const canSeeLogs = role === "admin";

  const canSeeHospitalCases =
    role === "admin" || role === "dispatcher" || role === "hospital";

  const canSeePatients = role === "admin" || role === "hospital";

  const canSeeMap =
    role === "admin" ||
    role === "dispatcher" ||
    role === "driver" ||
    role === "hospital" ||
    role === "police";

  return (
    <div className="sidebar">
      <div className="sidebar-main-menu">
        <h3>Menu</h3>

        {canSeePublicPages && (
          <>
            <NavLink to="/public/profile">My Patient Profile</NavLink>
            <NavLink to="/public/hospitals">Hospitals Availability</NavLink>
            <NavLink to="/public/map">Nearby Map</NavLink>
            <NavLink to="/public/ambulance-booking">Book Ambulance</NavLink>
          </>
        )}

        {canSeeDashboard && <NavLink to="/dashboard">Dashboard</NavLink>}

        {canSeePoliceDashboard && (
          <NavLink to="/police-dashboard">Police Dashboard</NavLink>
        )}

        {canSeeMyProfile && <NavLink to="/my-profile">My Profile</NavLink>}

        {canSeeDriverBookings && (
          <NavLink to="/driver-bookings">Driver Bookings</NavLink>
        )}

        {canSeeMap && <NavLink to="/map">Live Map</NavLink>}

        {canSeeUsers && <NavLink to="/users">Users</NavLink>}

        {canSeeDriverVerifications && (
          <NavLink to="/driver-verifications">Driver Verifications</NavLink>
        )}

        {canSeeMasterData && (
          <>
            <NavLink to="/ambulances">Ambulances</NavLink>
            <NavLink to="/hospitals">Hospitals</NavLink>
            <NavLink to="/signals">Traffic Signals</NavLink>
          </>
        )}

        {canSeeTrips && <NavLink to="/trips">Emergency Trips</NavLink>}

        {canSeeHospitalCases && (
          <NavLink to="/hospital-cases">Hospital Cases</NavLink>
        )}

        {canSeePatients && (
          <div className="sidebar-dropdown">
            <button
              type="button"
              className="sidebar-dropdown-btn"
              onClick={() => setPatientsOpen((previous) => !previous)}
            >
              <span>Patients</span>
              <span>{patientsOpen ? "▾" : "▸"}</span>
            </button>

            {patientsOpen && (
              <div className="sidebar-submenu">
                <NavLink to="/patients/profiles">Patient Profiles</NavLink>
                <NavLink to="/patients/history">Patients History</NavLink>
              </div>
            )}
          </div>
        )}

        {canSeeTelemetry && <NavLink to="/telemetry">Telemetry</NavLink>}

        {canSeeAlerts && <NavLink to="/alerts">Signal Alerts</NavLink>}

        {canSeeReports && <NavLink to="/reports">Reports</NavLink>}

        {canSeeLogs && <NavLink to="/logs">System Logs</NavLink>}
      </div>

      <div className="sidebar-bottom-menu">
  {role !== "admin" && (
    <NavLink to="/contact-admin" className="sidebar-contact-link">
      Contact Admin
    </NavLink>
  )}

  {canSeeAdminMessages && (
    <NavLink to="/admin-messages" className="sidebar-message-link">
      Messages
    </NavLink>
  )}
</div>
    </div>
  );
}

export default Sidebar;