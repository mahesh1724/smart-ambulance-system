import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function Departments() {
  const [summary, setSummary] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const fetchSummary = async () => {
    try {
      setLoading(true);

      const response = await api.get(
        "/users/department-summary/"
      );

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
              Smart Ambulance System department heads
              overview.
            </p>
          </div>
        </div>

        {error && (
          <div className="error-box">
            {error}
          </div>
        )}

        <div className="dashboard-grid advanced-dashboard-grid">
          <div className="dashboard-card hospital-card">
            <h3>Head of Hospitals</h3>

            <p>
              {summary?.head_hospitals?.total_heads || 0}
            </p>

            <span>
              Hospital department leaders
            </span>
          </div>

          <div className="dashboard-card ambulance-card">
            <h3>Head of Ambulances</h3>

            <p>
              {summary?.head_ambulances?.total_heads || 0}
            </p>

            <span>
              Ambulance department leaders
            </span>
          </div>

          <div className="dashboard-card police-card">
            <h3>Head of Police</h3>

            <p>
              {summary?.head_police?.total_heads || 0}
            </p>

            <span>
              Police department leaders
            </span>
          </div>

          <div className="dashboard-card driver-card">
            <h3>Head of Staff</h3>

            <p>
              {summary?.head_staff?.total_heads || 0}
            </p>

            <span>
              Staff management leaders
            </span>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default Departments;