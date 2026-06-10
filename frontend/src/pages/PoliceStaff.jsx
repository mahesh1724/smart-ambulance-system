import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/axios";

function PoliceStaff() {
  const navigate = useNavigate();

  const [policeStaff, setPoliceStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const getPoliceId = (police) => {
    return (
      police.employee_code ||
      police.police_code ||
      police.employee_code ||
police.user_code ||
"-"
    );
  };

  const fetchPoliceStaff = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/users/");
      const users = normalizeList(response.data);

      const policeUsers = users.filter((item) => item.role === "police");

      setPoliceStaff(policeUsers);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Failed to load police staff. Backend should allow head_police to read police users."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPoliceStaff();
  }, []);

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>Police Staff</h1>
            <p>
              View all traffic police staff under Head of Police monitoring.
              Click a police name or ID to open full details.
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={fetchPoliceStaff}
          >
            Refresh
          </button>
        </div>

        {error && <div className="error-box">{error}</div>}

        <div className="table-card">
          <div className="dashboard-table-header">
            <div>
              <h2>Traffic Police List</h2>
              <p>Total police staff: {policeStaff.length}</p>
            </div>
          </div>

          {loading ? (
            <p>Loading police staff...</p>
          ) : policeStaff.length === 0 ? (
            <p className="empty-cell">No police staff found.</p>
          ) : (
            <div className="trip-box-grid">
              {policeStaff.map((police) => (
                <button
                  key={police.id}
                  type="button"
                  className="trip-box-btn"
                  onClick={() => navigate(`/police-staff/${police.id}`)}
                >
                  <span className="status-badge police">Police</span>

                  <h3>{police.full_name || police.employee_code || "Police Staff"}</h3>

                  <p>
                    <b>Police ID:</b> {getPoliceId(police)}
                  </p>

                  <p>
                    <b>Login ID / Employee ID:</b> {police.employee_code || police.user_code || "-"}
                  </p>

                  <p>
                    <b>Phone:</b> {police.phone || "-"}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

export default PoliceStaff;