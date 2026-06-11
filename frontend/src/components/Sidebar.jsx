import { NavLink } from "react-router-dom";
import { useState } from "react";

function Sidebar({ onNavigate }) {
  const [departmentsOpen, setDepartmentsOpen] = useState(false);
  const [patientsOpen, setPatientsOpen] = useState(false);

  const user = JSON.parse(localStorage.getItem("user"));
  const publicProfile = JSON.parse(localStorage.getItem("public_profile"));

  const role = publicProfile
    ? "public"
    : user?.is_superuser
    ? "admin"
    : user?.role || "";

  const close = () => {
    if (onNavigate) onNavigate();
  };

  return (
    <>
      <div className="sidebar-main-menu">
        <NavLink to="/dashboard" onClick={close}>
          Dashboard
        </NavLink>

        {role === "admin" && (
          <>
            <NavLink to="/users" onClick={close}>
              Users
            </NavLink>

            <NavLink to="/ambulances" onClick={close}>
              Ambulances
            </NavLink>

            <NavLink to="/hospitals" onClick={close}>
              Hospitals
            </NavLink>

            <NavLink to="/signals" onClick={close}>
              Traffic Signals
            </NavLink>

            <NavLink to="/trips" onClick={close}>
              Trips
            </NavLink>

            <NavLink to="/alerts" onClick={close}>
              Alerts
            </NavLink>

            <div className="sidebar-dropdown">
              <button
                type="button"
                className="sidebar-dropdown-btn"
                onClick={() => setDepartmentsOpen((prev) => !prev)}
              >
                <span>Departments</span>
                <b>{departmentsOpen ? "▴" : "▾"}</b>
              </button>

              {departmentsOpen && (
                <div className="sidebar-submenu">
                  <NavLink to="/departments" onClick={close}>
                    Overview
                  </NavLink>

                  <NavLink to="/departments/head-hospitals" onClick={close}>
                    Head of Hospitals
                  </NavLink>

                  <NavLink to="/departments/head-ambulances" onClick={close}>
                    Head of Ambulances
                  </NavLink>

                  <NavLink to="/departments/head-police" onClick={close}>
                    Head of Police
                  </NavLink>

                  <NavLink to="/departments/head-staff" onClick={close}>
                    Head of Staff
                  </NavLink>
                </div>
              )}
            </div>

            <div className="sidebar-dropdown">
              <button
                type="button"
                className="sidebar-dropdown-btn"
                onClick={() => setPatientsOpen((prev) => !prev)}
              >
                <span>Patients</span>
                <b>{patientsOpen ? "▴" : "▾"}</b>
              </button>

              {patientsOpen && (
                <div className="sidebar-submenu">
                  <NavLink to="/public-profiles" onClick={close}>
                    Patient Profiles
                  </NavLink>

                  <NavLink to="/hospital-patients" onClick={close}>
                    Patient History
                  </NavLink>

                  <NavLink to="/bookings" onClick={close}>
                    Bookings
                  </NavLink>
                </div>
              )}
            </div>

            <NavLink to="/reports" onClick={close}>
              Reports
            </NavLink>

            <NavLink to="/logs" onClick={close}>
              Logs
            </NavLink>

            <NavLink to="/admin-messages" onClick={close}>
              Admin Messages
            </NavLink>
          </>
        )}

        {role === "driver" && (
          <>
            <NavLink to="/driver-bookings" onClick={close}>
              Driver Bookings
            </NavLink>

            <NavLink to="/trips" onClick={close}>
              Emergency Trips
            </NavLink>

            <NavLink to="/map" onClick={close}>
              Live Map
            </NavLink>
          </>
        )}

        {role === "police" && (
          <>
            <NavLink to="/alerts" onClick={close}>
              Signal Alerts
            </NavLink>

            <NavLink to="/signals" onClick={close}>
              Assigned Signal
            </NavLink>

            <NavLink to="/map" onClick={close}>
              Live Map
            </NavLink>
          </>
        )}

        {role === "hospital" && (
          <>
            <NavLink to="/hospital-patients" onClick={close}>
              Patient Profiles
            </NavLink>

            <NavLink to="/hospitals" onClick={close}>
              Hospital Details
            </NavLink>

            <NavLink to="/alerts" onClick={close}>
              Incoming Alerts
            </NavLink>
          </>
        )}

        {role === "dispatcher" && (
          <>
            <NavLink to="/trips" onClick={close}>
              Trips
            </NavLink>

            <NavLink to="/ambulances" onClick={close}>
              Ambulances
            </NavLink>

            <NavLink to="/map" onClick={close}>
              Live Map
            </NavLink>
          </>
        )}

        {role === "head_hospitals" && (
          <>
            <NavLink to="/head-hospitals" onClick={close}>
              Hospitals
            </NavLink>

            <NavLink to="/hospital-patients" onClick={close}>
              Patient History
            </NavLink>
          </>
        )}

        {role === "head_police" && (
          <>
            <NavLink to="/signals" onClick={close}>
              Traffic Signals
            </NavLink>

            <NavLink to="/trips" onClick={close}>
              Route Signals
            </NavLink>

            <NavLink to="/alerts" onClick={close}>
              Alerts
            </NavLink>

            <NavLink to="/map" onClick={close}>
              Live Map
            </NavLink>
          </>
        )}

        {role === "head_ambulances" && (
          <>
            <NavLink to="/ambulances" onClick={close}>
              Ambulances
            </NavLink>

            <NavLink to="/trips" onClick={close}>
              Trips
            </NavLink>
          </>
        )}

        {role === "head_staff" && (
          <>
            <NavLink to="/users" onClick={close}>
              Staff
            </NavLink>

            <NavLink to="/reports" onClick={close}>
              Reports
            </NavLink>
          </>
        )}

        {role === "public" && (
          <>
            <NavLink to="/public-profile" onClick={close}>
              My Profile
            </NavLink>

            <NavLink to="/public-hospitals" onClick={close}>
              Hospitals
            </NavLink>

            <NavLink to="/public-booking" onClick={close}>
              Book Ambulance
            </NavLink>

            <NavLink to="/contact-admin" onClick={close}>
              Contact Admin
            </NavLink>
          </>
        )}
      </div>

      <div className="sidebar-bottom-menu">
        {!publicProfile && (
          <NavLink to="/profile" onClick={close}>
            Profile
          </NavLink>
        )}

        <NavLink to="/contact-admin" onClick={close}>
          Help / Contact
        </NavLink>
      </div>
    </>
  );
}

export default Sidebar;