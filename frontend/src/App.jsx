import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import ContactAdmin from "./pages/ContactAdmin";
import AdminMessages from "./pages/AdminMessages";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import PoliceDashboard from "./pages/PoliceDashboard";

import Users from "./pages/Users";
import Drivers from "./pages/Drivers";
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

import HeadHospitals from "./pages/departments/HeadHospitals";
import HeadAmbulances from "./pages/departments/HeadAmbulances";
import HeadPolice from "./pages/departments/HeadPolice";

import CreateHeadHospitals from "./pages/departments/CreateHeadHospitals";
import CreateHeadAmbulances from "./pages/departments/CreateHeadAmbulances";
import CreateHeadPolice from "./pages/departments/CreateHeadPolice";
import HeadAmbulanceDetails from "./pages/departments/HeadAmbulanceDetails";
import HeadHospitalDetails from "./pages/departments/HeadHospitalDetails";

import HospitalDetails from "./pages/HospitalDetails";

import PoliceStaff from "./pages/PoliceStaff";
import PoliceStaffDetails from "./pages/PoliceStaffDetails";
import HeadPoliceDetails from "./pages/departments/HeadPoliceDetails";

function App() {
  const adminOnly = ["admin"];

  const adminDispatcher = ["admin", "dispatcher"];

  const departmentHeadRoles = [
    "admin",
    "head_hospitals",
    "head_ambulances",
    "head_police",
  ];

  const tripsRoles = [
    "admin",
    "dispatcher",
    "driver",
    "hospital",
    "police",
    "head_hospitals",
    "head_ambulances",
    "head_police",
  ];

  const telemetryRoles = ["admin", "dispatcher"];

  const alertRoles = [
    "admin",
    "dispatcher",
    "driver",
    "police",
    "head_police",
  ];

  const hospitalCaseRoles = [
    "admin",
    "dispatcher",
    "hospital",
    "head_hospitals",
  ];

  const patientPageRoles = ["admin", "hospital", "head_hospitals"];

  const profileRoles = [
    "driver",
    "hospital",
    "police",
    "dispatcher",
    "head_hospitals",
    "head_ambulances",
    "head_police",
  ];

  const policeOnly = ["police"];

  const driverOnly = ["driver"];
  const policeStaffRoles = ["head_police"];

  const driverManagementRoles = ["admin", "head_ambulances"];

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />

        {/* PUBLIC ROUTES */}
        <Route path="/public/profile" element={<PublicProfile />} />

        <Route path="/public/hospitals" element={<PublicHospitals />} />

        <Route path="/public/map" element={<PublicMap />} />

        <Route
          path="/public/ambulance-booking"
          element={<PublicAmbulanceBooking />}
        />

        <Route
          path="/public-profile"
          element={<Navigate to="/public/profile" replace />}
        />

        {/* COMMON AUTH ROUTES */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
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
          path="/map"
          element={
            <ProtectedRoute>
              <MapView />
            </ProtectedRoute>
          }
        />

        {/* CONTACT + MESSAGES */}
        <Route path="/contact-admin" element={<ContactAdmin />} />

        <Route
          path="/admin-messages"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <AdminMessages />
            </ProtectedRoute>
          }
        />

        {/* POLICE */}
        <Route
          path="/police-dashboard"
          element={
            <ProtectedRoute allowedRoles={policeOnly}>
              <PoliceDashboard />
            </ProtectedRoute>
          }
        />

        {/* DRIVER */}
        <Route
          path="/driver-bookings"
          element={
            <ProtectedRoute allowedRoles={driverOnly}>
              <DriverBookings />
            </ProtectedRoute>
          }
        />

        {/* USERS */}
        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <Users />
            </ProtectedRoute>
          }
        />

        <Route
          path="/drivers"
          element={
            <ProtectedRoute allowedRoles={driverManagementRoles}>
              <Drivers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/driver-verifications"
          element={
            <ProtectedRoute allowedRoles={driverManagementRoles}>
              <DriverVerifications />
            </ProtectedRoute>
          }
        />

        {/* DEPARTMENTS - ADMIN MONITORING */}
        <Route
          path="/departments/head-hospitals"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <HeadHospitals />
            </ProtectedRoute>
          }
        />

        <Route
          path="/departments/head-hospitals/:headId"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <HeadHospitalDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/departments/head-ambulances"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <HeadAmbulances />
            </ProtectedRoute>
          }
        />

        <Route
          path="/departments/head-ambulances/:headId"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <HeadAmbulanceDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/departments/head-police"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <HeadPolice />
            </ProtectedRoute>
          }
        />

        <Route
          path="/departments/head-hospitals/create"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <CreateHeadHospitals />
            </ProtectedRoute>
          }
        />

        <Route
          path="/departments/head-ambulances/create"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <CreateHeadAmbulances />
            </ProtectedRoute>
          }
        />

        <Route
          path="/departments/head-police/create"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <CreateHeadPolice />
            </ProtectedRoute>
          }
        />

        {/* MASTER DATA / CREATION */}
        <Route
          path="/ambulances"
          element={
            <ProtectedRoute
              allowedRoles={[...adminDispatcher, "head_ambulances"]}
            >
              <Ambulances />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hospitals"
          element={
            <ProtectedRoute
              allowedRoles={[...adminDispatcher, "head_hospitals"]}
            >
              <Hospitals />
            </ProtectedRoute>
          }
        />

        <Route
          path="/signals"
          element={
            <ProtectedRoute
              allowedRoles={[...adminDispatcher, "head_police"]}
            >
              <TrafficSignals />
            </ProtectedRoute>
          }
        />

        {/* TRIPS */}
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

        {/* HOSPITAL CASES */}
        <Route
          path="/hospital-cases"
          element={
            <ProtectedRoute allowedRoles={hospitalCaseRoles}>
              <HospitalCases />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hospital-cases/:hospitalId"
          element={
            <ProtectedRoute allowedRoles={hospitalCaseRoles}>
              <HospitalCases />
            </ProtectedRoute>
          }
        />

        {/* PATIENTS */}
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

        {/* TELEMETRY */}
        <Route
          path="/telemetry"
          element={
            <ProtectedRoute allowedRoles={telemetryRoles}>
              <Telemetry />
            </ProtectedRoute>
          }
        />

        {/* ALERTS */}
        <Route
          path="/alerts"
          element={
            <ProtectedRoute allowedRoles={alertRoles}>
              <Alerts />
            </ProtectedRoute>
          }
        />

        {/* REPORTS */}
        <Route
          path="/reports"
          element={
            <ProtectedRoute allowedRoles={departmentHeadRoles}>
              <Reports />
            </ProtectedRoute>
          }
        />

        {/* LOGS */}
        <Route
          path="/logs"
          element={
            <ProtectedRoute allowedRoles={adminOnly}>
              <Logs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hospital-details"
          element={
            <ProtectedRoute allowedRoles={["head_hospitals"]}>
              <HospitalDetails />
            </ProtectedRoute>
          }
        />

        <Route
  path="/police-staff"
  element={
    <ProtectedRoute allowedRoles={policeStaffRoles}>
      <PoliceStaff />
    </ProtectedRoute>
  }
/>

<Route
  path="/police-staff/:policeId"
  element={
    <ProtectedRoute allowedRoles={policeStaffRoles}>
      <PoliceStaffDetails />
    </ProtectedRoute>
  }
/>

<Route
  path="/departments/head-police/:headId"
  element={
    <ProtectedRoute allowedRoles={adminOnly}>
      <HeadPoliceDetails />
    </ProtectedRoute>
  }
/>


        {/* FALLBACK - keep this always last */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
