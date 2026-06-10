import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/Layout";
import api from "../../api/axios";

function HeadHospitals() {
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

  const fetchHeadHospitals = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      let response;

      try {
        response = await api.get("/users/head-hospitals/");
      } catch (firstError) {
        response = await api.get("/users/?role=head_hospitals");
      }

      setHeads(normalizeList(response.data));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to load Head of Hospitals."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHeadHospitals();
  }, []);

  return (
    <Layout>
      <div className="page">
        <div className="dashboard-hero">
          <div>
            <h1>Head of Hospitals</h1>
            <p>
              Admin monitoring page for hospital department heads, created
              hospitals, hospital staff, hold actions, account status, and
              activity.
            </p>
          </div>

          <button
            type="button"
            className="secondary-btn"
            onClick={fetchHeadHospitals}
          >
            Refresh
          </button>
        </div>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        {loading ? (
          <div className="table-card">
            <p>Loading Head of Hospitals...</p>
          </div>
        ) : heads.length === 0 ? (
          <div className="table-card">
            <h2>No Head of Hospitals Found</h2>
            <p>Create Head of Hospitals first from the create page.</p>

            <button
              type="button"
              onClick={() => navigate("/departments/head-hospitals/create")}
            >
              Create Head of Hospitals
            </button>
          </div>
        ) : (
          <div className="table-card">
            <div className="bulk-upload-header">
              <div>
                <h2>Head of Hospitals List</h2>
                <p>Click any ID card to open full monitoring details.</p>
              </div>

              <button
                type="button"
                onClick={() => navigate("/departments/head-hospitals/create")}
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
                    navigate(`/departments/head-hospitals/${head.id}`)
                  }
                >
                  <div className="department-head-card-top">
                    {head.profile_picture_url ? (
                      <img
                        src={head.profile_picture_url}
                        alt={
                          head.full_name ||
                          head.employee_code ||
                          "Head of Hospitals"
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
                      <h3>{head.employee_code || "HOH ID"}</h3>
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
                      Hospitals Created:{" "}
                      <b>{head.created_hospitals_count || 0}</b>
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

export default HeadHospitals;