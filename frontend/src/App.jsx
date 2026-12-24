import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import LoginPage                from './pages/LoginPage';
import RegisterPage             from './pages/RegisterPage';
import RegisterDoctorPage       from './pages/RegisterDoctorPage';
import RegisterReceptionistPage from './pages/RegisterReceptionistPage';

import PatientOverviewPage      from './pages/PatientOverviewPage';
import PatientBookPage          from './pages/PatientBookPage';
import PatientAppointmentsPage  from './pages/PatientAppointmentsPage';
import PatientProfilePage       from './pages/PatientProfilePage';

import DoctorDashboard          from './pages/DoctorDashboard';
import DoctorAvailabilityPage   from './pages/DoctorAvailabilityPage';

import ReceptionDashboard       from './pages/ReceptionDashboard';
import ReceptionNewPage         from './pages/ReceptionNewPage';
import ReceptionDoctorsPage     from './pages/ReceptionDoctorsPage';
import ReceptionPatientsPage    from './pages/ReceptionPatientsPage';

const P = (role, el) => <ProtectedRoute role={role}>{el}</ProtectedRoute>;

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/login"                 element={<LoginPage />} />
          <Route path="/register"              element={<RegisterPage />} />
          <Route path="/register/doctor"       element={<RegisterDoctorPage />} />
          <Route path="/register/receptionist" element={<RegisterReceptionistPage />} />

          {/* Patient */}
          <Route path="/patient"              element={P('patient', <PatientOverviewPage />)} />
          <Route path="/patient/book"         element={P('patient', <PatientBookPage />)} />
          <Route path="/patient/appointments" element={P('patient', <PatientAppointmentsPage />)} />
          <Route path="/patient/profile"      element={P('patient', <PatientProfilePage />)} />

          {/* Doctor */}
          <Route path="/doctor"              element={P('doctor', <DoctorDashboard />)} />
          <Route path="/doctor/schedule"     element={P('doctor', <DoctorDashboard />)} />
          <Route path="/doctor/availability" element={P('doctor', <DoctorAvailabilityPage />)} />
          <Route path="/doctor/patients"     element={P('doctor', <DoctorDashboard />)} />

          {/* Receptionist */}
          <Route path="/reception"          element={P('receptionist', <ReceptionDashboard />)} />
          <Route path="/reception/new"      element={P('receptionist', <ReceptionNewPage />)} />
          <Route path="/reception/doctors"  element={P('receptionist', <ReceptionDoctorsPage />)} />
          <Route path="/reception/patients" element={P('receptionist', <ReceptionPatientsPage />)} />

          {/* Defaults */}
          <Route path="/"  element={<Navigate to="/login" replace />} />
          <Route path="*"  element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
