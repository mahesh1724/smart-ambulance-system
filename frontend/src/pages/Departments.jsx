import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function Departments() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSummary = async () => {
    try {
      setLoading(true);

      const response = await api.get("/users/department-summary/");

      setSummary(response.data);
    } catch (err) {
      setError("Failed to load department summary.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  if (loading) {
    return (
      <Layout>
        <div className="page">
          <div className="table-card">
            <p>Loading departments...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="page">
        <div className="page-header">
          <div>
            <h1>Departments</h1>

            <p>
              Smart Ambulance System department heads overview.
            </p>
          </div>
        </div>

        <div className="sub-tabs patient-sub-tabs">
          <Link to="/departments/head-hospitals">
            Head of Hospitals
          </Link>

          <Link to="/departments/head-ambulances">
            Head of Ambulances
          </Link>

          <Link to="/departments/head-police">
            Head of Police
          </Link>

          <Link to="/departments/head-staff">
            Head of Staff
          </Link>
        </div>

        {error && (
          <div className="error-box">
            {error}
          </div>
        )}

        <div className="dashboard-grid advanced-dashboard-grid">
          <Link
            to="/departments/head-hospitals"
            className="dashboard-card hospital-card department-click-card"
          >
            <h3>Head of Hospitals</h3>

            <p>
              {summary?.head_hospitals?.total_heads || 0}
            </p>

            <span>
              Hospital department leaders
            </span>
          </Link>

          <Link
            to="/departments/head-ambulances"
            className="dashboard-card ambulance-card department-click-card"
          >
            <h3>Head of Ambulances</h3>

            <p>
              {summary?.head_ambulances?.total_heads || 0}
            </p>

            <span>
              Ambulance department leaders
            </span>
          </Link>

          <Link
            to="/departments/head-police"
            className="dashboard-card police-card department-click-card"
          >
            <h3>Head of Police</h3>

            <p>
              {summary?.head_police?.total_heads || 0}
            </p>

            <span>
              Police department leaders
            </span>
          </Link>

          <Link
            to="/departments/head-staff"
            className="dashboard-card driver-card department-click-card"
          >
            <h3>Head of Staff</h3>

            <p>
              {summary?.head_staff?.total_heads || 0}
            </p>

            <span>
              Staff management leaders
            </span>
          </Link>
        </div>
      </div>
    </Layout>
  );
}

export default Departments;