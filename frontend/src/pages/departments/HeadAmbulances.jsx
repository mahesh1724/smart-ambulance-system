import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/Layout";
import api from "../../api/axios";

function HeadAmbulances() {
  const navigate = useNavigate();

  const [heads, setHeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const fetchHeadAmbulances = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.get("/users/head-ambulances/");
      setHeads(normalizeList(response.data));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to load Head of Ambulances."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHeadAmbulances();
  }, []);

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>Head of Ambulances</h1>
            <p>
              Admin monitoring page for ambulance department heads, created
              drivers, account status, and activity.
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={fetchHeadAmbulances}
          >
            Refresh
          </button>
        </div>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        {loading ? (
          <div className="table-card">
            <p>Loading Head of Ambulances...</p>
          </div>
        ) : heads.length === 0 ? (
          <div className="table-card">
            <h2>No Head of Ambulances Found</h2>
            <p>Create Head of Ambulances first from the create page.</p>

            <button
              type="button"
              onClick={() => navigate("/departments/head-ambulances/create")}
            >
              Create Head of Ambulances
            </button>
          </div>
        ) : (
          <div className="table-card">
            <div className="bulk-upload-header">
              <div>
                <h2>Head of Ambulances List</h2>
                <p>Click any ID card to open full monitoring details.</p>
              </div>

              <button
                type="button"
                onClick={() => navigate("/departments/head-ambulances/create")}
              >
                Create New Head
              </button>
            </div>

            <div className="department-head-grid">
              {heads.map((head) => (
                <button
                  type="button"
                  key={head.id}
                  className="department-head-card"
                  onClick={() =>
                    navigate(`/departments/head-ambulances/${head.id}`)
                  }
                >
                  <div className="department-head-card-top">
                    {head.profile_picture_url ? (
                      <img
                        src={head.profile_picture_url}
                        alt={
                          head.full_name ||
                          head.employee_code ||
                          "Head of Ambulances"
                        }
                        className="department-head-avatar"
                      />
                    ) : (
                      <div className="department-head-avatar empty-avatar">
                        {(head.full_name || head.employee_code || "H")
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                    )}

                    <div>
                      <h3>{head.employee_code || "HOA ID"}</h3>
                      <p>{head.full_name || head.employee_code || "-"}</p>
                    </div>
                  </div>

                  <div className="department-head-info">
                    <span>
                      Login ID / Employee ID:{" "}
                      <b>{head.employee_code || "-"}</b>
                    </span>

                    <span>
                      Phone: <b>{head.phone || "-"}</b>
                    </span>

                    <span>
                      Drivers Created: <b>{head.created_drivers_count || 0}</b>
                    </span>

                    <span>
                      Status:{" "}
                      <b className={head.is_active ? "text-green" : "text-red"}>
                        {head.is_active ? "Active" : "Inactive"}
                      </b>
                    </span>

                    <span>
                      Last Seen:{" "}
                      <b>
                        {head.last_seen_at
                          ? new Date(head.last_seen_at).toLocaleString()
                          : "Not tracked yet"}
                      </b>
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default HeadAmbulances;