import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function Reports() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  const fetchReport = async () => {
    try {
      const response = await api.get("/reports/dashboard/");
      setReport(response.data);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to load reports.");
      }
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  return (
    <Layout>
      <div className="page">
        <h1>Reports</h1>
        <p>View operational summary and system performance counts.</p>

        {error && <div className="error-box">{error}</div>}

        {!report ? (
          <div className="table-card">
            <p>Loading reports...</p>
          </div>
        ) : (
          <>
            <div className="report-grid">
              <div className="report-card">
                <h3>Total Ambulances</h3>
                <p>{report.total_ambulances}</p>
              </div>

              <div className="report-card">
                <h3>Available Ambulances</h3>
                <p>{report.available_ambulances}</p>
              </div>

              <div className="report-card">
                <h3>Dispatched Ambulances</h3>
                <p>{report.dispatched_ambulances}</p>
              </div>

              <div className="report-card">
                <h3>Total Hospitals</h3>
                <p>{report.total_hospitals}</p>
              </div>

              <div className="report-card">
                <h3>Active Hospitals</h3>
                <p>{report.active_hospitals}</p>
              </div>

              <div className="report-card">
                <h3>Total Signals</h3>
                <p>{report.total_signals}</p>
              </div>

              <div className="report-card">
                <h3>Active Signals</h3>
                <p>{report.active_signals}</p>
              </div>

              <div className="report-card">
                <h3>Total Trips</h3>
                <p>{report.total_trips}</p>
              </div>

              <div className="report-card">
                <h3>Active Trips</h3>
                <p>{report.active_trips}</p>
              </div>

              <div className="report-card">
                <h3>Completed Trips</h3>
                <p>{report.completed_trips}</p>
              </div>

              <div className="report-card">
                <h3>Total Alerts</h3>
                <p>{report.total_alerts}</p>
              </div>

              <div className="report-card">
                <h3>Pending Alerts</h3>
                <p>{report.pending_alerts}</p>
              </div>

              <div className="report-card">
                <h3>Cleared Alerts</h3>
                <p>{report.cleared_alerts}</p>
              </div>
            </div>

            <div className="table-card">
              <h2>Report Summary</h2>

              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Metric</th>
                    <th>Count</th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td>Ambulances</td>
                    <td>Total Ambulances</td>
                    <td>{report.total_ambulances}</td>
                  </tr>
                  <tr>
                    <td>Ambulances</td>
                    <td>Available Ambulances</td>
                    <td>{report.available_ambulances}</td>
                  </tr>
                  <tr>
                    <td>Ambulances</td>
                    <td>Dispatched Ambulances</td>
                    <td>{report.dispatched_ambulances}</td>
                  </tr>
                  <tr>
                    <td>Hospitals</td>
                    <td>Total Hospitals</td>
                    <td>{report.total_hospitals}</td>
                  </tr>
                  <tr>
                    <td>Hospitals</td>
                    <td>Active Hospitals</td>
                    <td>{report.active_hospitals}</td>
                  </tr>
                  <tr>
                    <td>Traffic Signals</td>
                    <td>Total Signals</td>
                    <td>{report.total_signals}</td>
                  </tr>
                  <tr>
                    <td>Traffic Signals</td>
                    <td>Active Signals</td>
                    <td>{report.active_signals}</td>
                  </tr>
                  <tr>
                    <td>Trips</td>
                    <td>Total Trips</td>
                    <td>{report.total_trips}</td>
                  </tr>
                  <tr>
                    <td>Trips</td>
                    <td>Active Trips</td>
                    <td>{report.active_trips}</td>
                  </tr>
                  <tr>
                    <td>Trips</td>
                    <td>Completed Trips</td>
                    <td>{report.completed_trips}</td>
                  </tr>
                  <tr>
                    <td>Alerts</td>
                    <td>Total Alerts</td>
                    <td>{report.total_alerts}</td>
                  </tr>
                  <tr>
                    <td>Alerts</td>
                    <td>Pending Alerts</td>
                    <td>{report.pending_alerts}</td>
                  </tr>
                  <tr>
                    <td>Alerts</td>
                    <td>Cleared Alerts</td>
                    <td>{report.cleared_alerts}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}

export default Reports;