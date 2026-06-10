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
  const [departmentsOpen, setDepartmentsOpen] = useState(false);

  const canSeePublicPages = role === "public";

  const canSeeDashboard =
    role === "admin" ||
    role === "dispatcher" ||
    role === "driver" ||
    role === "head_hospitals" ||
    role === "head_police" ||
    role === "head_ambulances";

  const canSeePoliceDashboard = role === "police";

  const canSeeMyProfile =
    role === "driver" ||
    role === "hospital" ||
    role === "police" ||
    role === "dispatcher" ||
    role === "head_hospitals" ||
    role === "head_police" ||
    role === "head_ambulances";

  const canSeeUsers = role === "admin";

  const canSeeDrivers = role === "admin" || role === "head_ambulances";

  const canSeeDriverVerifications =
    role === "admin" || role === "head_ambulances";

  const canSeeAdminMessages = role === "admin";

  const canSeeAmbulances =
    role === "admin" ||
    role === "dispatcher" ||
    role === "head_ambulances";

  const canSeeHospitals =
    role === "admin" ||
    role === "dispatcher" ||
    role === "head_hospitals";

  const canSeeHospitalDetails = role === "head_hospitals";

  const canSeeTrafficSignals =
    role === "admin" ||
    role === "dispatcher" ||
    role === "head_police";

  const canSeePoliceStaff = role === "head_police";

  const canSeeTrips = [
    "admin",
    "dispatcher",
    "driver",
    "hospital",
    "head_hospitals",
    "head_ambulances",
    "head_police",
  ].includes(role);

  const canSeeDriverBookings = role === "driver";

  const canSeeAlerts = [
    "admin",
    "dispatcher",
    "driver",
    "police",
    "head_police",
  ].includes(role);

  const canSeeTelemetry = role === "admin" || role === "dispatcher";

  const canSeeReports =
    role === "admin" ||
    role === "dispatcher" ||
    role === "head_hospitals" ||
    role === "head_police";

  const canSeeLogs = role === "admin";

  const canSeeHospitalCases =
    role === "admin" ||
    role === "dispatcher" ||
    role === "hospital" ||
    role === "head_hospitals";

  const canSeePatients = role === "admin" || role === "hospital";

  const canSeeMap =
    role === "admin" ||
    role === "dispatcher" ||
    role === "driver" ||
    role === "hospital" ||
    role === "police" ||
    role === "head_hospitals" ||
    role === "head_police" ||
    role === "head_ambulances";

  const canSeeDepartments = role === "admin";

  return (
    <div className="sidebar">
      <div className="sidebar-main-menu">
        <h3>Menu</h3>

        {canSeePublicPages && (
          <>
            <NavLink to="/public/profile">My Patient Profile</NavLink>

            <NavLink to="/public/hospitals">
              Hospitals Availability
            </NavLink>

            <NavLink to="/public/map">Nearby Map</NavLink>

            <NavLink to="/public/ambulance-booking">
              Book Ambulance
            </NavLink>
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

        {canSeeDrivers && <NavLink to="/drivers">Drivers</NavLink>}

        {canSeeDriverVerifications && (
          <NavLink to="/driver-verifications">
            Driver Verifications
          </NavLink>
        )}

        {canSeeDepartments && (
          <div className="sidebar-dropdown">
            <button
              type="button"
              className="sidebar-dropdown-btn"
              onClick={() => setDepartmentsOpen((previous) => !previous)}
            >
              <span>Departments</span>
              <span>{departmentsOpen ? "▾" : "▸"}</span>
            </button>

            {departmentsOpen && (
              <div className="sidebar-submenu">
                <NavLink to="/departments/head-hospitals">
                  Head of Hospitals
                </NavLink>

                <NavLink to="/departments/head-ambulances">
                  Head of Ambulances
                </NavLink>

                <NavLink to="/departments/head-police">
                  Head of Police
                </NavLink>
              </div>
            )}
          </div>
        )}

        {canSeeAmbulances && (
          <NavLink to="/ambulances">
            {role === "head_ambulances" ? "Creation" : "Ambulances"}
          </NavLink>
        )}

        {canSeeHospitals && (
          <NavLink to="/hospitals">
            {role === "head_hospitals" ? "Creation" : "Hospitals"}
          </NavLink>
        )}

        {canSeeHospitalDetails && (
          <NavLink to="/hospital-details">Hospitals</NavLink>
        )}

        {canSeeTrafficSignals && (
          <NavLink to="/signals">
            {role === "head_police" ? "Creation" : "Traffic Signals"}
          </NavLink>
        )}

        {canSeePoliceStaff && (
          <NavLink to="/police-staff">Police Staff</NavLink>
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