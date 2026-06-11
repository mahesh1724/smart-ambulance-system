import { NavLink } from "react-router-dom";

function PublicLayout({ children }) {
  return (
    <div className="public-page">
      <div className="public-header">
        <div>
          <h2>Smart Ambulance Public Portal</h2>
          <p>Patient profile and hospital emergency availability</p>
        </div>

        <nav className="public-nav">
          <NavLink to="/public/profile">Public Profile</NavLink>
          <NavLink to="/public/hospitals">Hospitals Availability</NavLink>
        </nav>
      </div>

      <div className="public-profile-card">{children}</div>
    </div>
  );
}

export default PublicLayout;