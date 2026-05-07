import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ContactAdmin from "./pages/ContactAdmin";
import AdminMessages from "./pages/AdminMessages";


import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import PoliceDashboard from "./pages/PoliceDashboard";
import Users from "./pages/Users";
import Ambulances from "./pages/Ambulances";
import Hospitals from "./pages/Hospitals";
import TrafficSignals from "./pages/TrafficSignals";
import Trips from "./pages/Trips";
import Alerts from "./pages/Alerts";
import Telemetry from "./pages/Telemetry";
import Reports from "./pages/Reports";
import Logs from "./pages/Logs";
import HospitalCases from "./pages/HospitalCases";
import HospitalPatients from "./pages/HospitalPatients";
import PublicProfile from "./pages/PublicProfile";
import PublicHospitals from "./pages/PublicHospitals";
import PublicMap from "./pages/PublicMap";
import PublicAmbulanceBooking from "./pages/PublicAmbulanceBooking";
import DriverBookings from "./pages/DriverBookings";
import MapView from "./pages/MapView";
import TripRouteMap from "./pages/TripRouteMap";
import MyProfile from "./pages/MyProfile";
import DriverVerifications from "./pages/DriverVerifications";

import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  const adminOnly = ["admin"];
  const adminDispatcher = ["admin", "dispatcher"];

  const tripsRoles = ["admin", "dispatcher", "driver", "hospital", "police"];
  const telemetryRoles = ["admin", "dispatcher"];
  const alertRoles = ["admin", "dispatcher", "driver", "police"];
  const hospitalCaseRoles = ["admin", "dispatcher", "hospital"];
  const patientPageRoles = ["admin", "hospital"];
  const profileRoles = ["driver", "hospital", "police", "dispatcher"];
  const policeOnly = ["police"];
  const driverOnly = ["driver"];

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />

        <Route path="/public/profile" element={<PublicProfile />} />
        <Route path="/public/hospitals" element={<PublicHospitals />} />
        <Route path="/public/map" element={<PublicMap />} />
        <Route path="/contact-admin" element={<ContactAdmin />} />
        <Route
          path="/public/ambulance-booking"
          element={<PublicAmbulanceBooking />}
        />

        <Route
          path="/public-profile"
          element={<Navigate to="/public/profile" replace />}
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
  path="/admin-messages"
  element={
    <ProtectedRoute allowedRoles={adminOnly}>
      <AdminMessages />
    </ProtectedRoute>
  }
/>

        <Route
          path="/police-dashboard"
          element={
            <ProtectedRoute allowedRoles={policeOnly}>
              <PoliceDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/my-profile"
          element={
            <ProtectedRoute allowedRoles={profileRoles}>
              <MyProfile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/driver-bookings"
          element={
            <ProtectedRoute allowedRoles={driverOnly}>
              <DriverBookings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <Users />
            </ProtectedRoute>
          }
        />

        <Route
          path="/driver-verifications"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <DriverVerifications />
            </ProtectedRoute>
          }
        />

        <Route
          path="/ambulances"
          element={
            <ProtectedRoute allowedRoles={adminDispatcher}>
              <Ambulances />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hospitals"
          element={
            <ProtectedRoute allowedRoles={adminDispatcher}>
              <Hospitals />
            </ProtectedRoute>
          }
        />

        <Route
          path="/signals"
          element={
            <ProtectedRoute allowedRoles={adminDispatcher}>
              <TrafficSignals />
            </ProtectedRoute>
          }
        />

        <Route
          path="/trips"
          element={
            <ProtectedRoute allowedRoles={tripsRoles}>
              <Trips />
            </ProtectedRoute>
          }
        />

        <Route
          path="/trips/:tripId/route-map"
          element={
            <ProtectedRoute allowedRoles={tripsRoles}>
              <TripRouteMap />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hospital-cases"
          element={
            <ProtectedRoute allowedRoles={hospitalCaseRoles}>
              <HospitalCases />
            </ProtectedRoute>
          }
        />

        <Route
          path="/patients"
          element={
            <ProtectedRoute allowedRoles={patientPageRoles}>
              <HospitalPatients defaultTab="history" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/patients/profiles"
          element={
            <ProtectedRoute allowedRoles={patientPageRoles}>
              <HospitalPatients defaultTab="profiles" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/patients/history"
          element={
            <ProtectedRoute allowedRoles={patientPageRoles}>
              <HospitalPatients defaultTab="history" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/telemetry"
          element={
            <ProtectedRoute allowedRoles={telemetryRoles}>
              <Telemetry />
            </ProtectedRoute>
          }
        />

        <Route
          path="/alerts"
          element={
            <ProtectedRoute allowedRoles={alertRoles}>
              <Alerts />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports"
          element={
            <ProtectedRoute allowedRoles={adminDispatcher}>
              <Reports />
            </ProtectedRoute>
          }
        />

        <Route
          path="/logs"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <Logs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/map"
          element={
            <ProtectedRoute>
              <MapView />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
