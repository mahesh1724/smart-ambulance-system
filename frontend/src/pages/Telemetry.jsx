import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function Telemetry() {
  const [telemetryList, setTelemetryList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [error, setError] = useState("");

  const fetchTelemetry = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/telemetry/");
      setTelemetryList(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else if (err.response?.data) {
        setError(JSON.stringify(err.response.data));
      } else {
        setError("Failed to load telemetry records.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
  }, []);

  useEffect(() => {
    if (!autoRefresh) {
      return;
    }

    const intervalId = setInterval(() => {
      fetchTelemetry();
    }, 5000);

    return () => clearInterval(intervalId);
  }, [autoRefresh]);

  return (
    <Layout>
      <div className="page">
        <h1>Ambulance Telemetry Monitor</h1>

        <p>
          Telemetry is now fully automatic. When a driver clicks{" "}
          <b>Submit Trip & Start Tracking</b> from the Trips page, the driver
          browser sends ambulance GPS every 5 seconds.
        </p>

        <div className="info-box">
          Admin and dispatcher can only monitor telemetry here. Manual telemetry
          creation is disabled for security and accuracy.
        </div>

        {error && <div className="error-box">{error}</div>}

        <div className="table-card">
          <div className="table-header">
            <div>
              <h2>Telemetry Records</h2>
              <p>
                Auto refresh:{" "}
                <b className={autoRefresh ? "check-ok" : "check-bad"}>
                  {autoRefresh ? "ON" : "OFF"}
                </b>
              </p>
            </div>

            <div className="telemetry-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={fetchTelemetry}
                disabled={loading}
              >
                {loading ? "Refreshing..." : "Refresh Now"}
              </button>

              <button
                type="button"
                className={autoRefresh ? "danger-btn" : "live-btn"}
                onClick={() => setAutoRefresh((previous) => !previous)}
              >
                {autoRefresh ? "Stop Auto Refresh" : "Start Auto Refresh"}
              </button>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Ambulance</th>
                <th>Trip</th>
                <th>Latitude</th>
                <th>Longitude</th>
                <th>Speed</th>
                <th>Heading</th>
                <th>Recorded At</th>
                <th>Received At</th>
              </tr>
            </thead>

            <tbody>
              {telemetryList.length === 0 ? (
                <tr>
                  <td colSpan="8" className="empty-cell">
                    No telemetry records found.
                  </td>
                </tr>
              ) : (
                telemetryList.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.ambulance_number ||
                        item.ambulance_vehicle_number ||
                        item.ambulance ||
                        "-"}
                    </td>

                    <td>{item.trip || "-"}</td>

                    <td>{item.lat || "-"}</td>

                    <td>{item.lng || "-"}</td>

                    <td>
                      {item.speed_kph !== null &&
                      item.speed_kph !== undefined &&
                      item.speed_kph !== ""
                        ? `${item.speed_kph} km/h`
                        : "-"}
                    </td>

                    <td>
                      {item.heading_deg !== null &&
                      item.heading_deg !== undefined &&
                      item.heading_deg !== ""
                        ? `${item.heading_deg}°`
                        : "-"}
                    </td>

                    <td>
                      {item.recorded_at
                        ? new Date(item.recorded_at).toLocaleString()
                        : "-"}
                    </td>

                    <td>
                      {item.received_at
                        ? new Date(item.received_at).toLocaleString()
                        : "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}

export default Telemetry;