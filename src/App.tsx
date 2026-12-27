import React from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { HealthBridgeProvider, useHealthBridge } from './context/HealthBridgeContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ToastContainer } from './components/ui';
import { HomePage } from './pages/HomePage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { HospitalsPage } from './pages/HospitalsPage';
import { HospitalProfilePage } from './pages/HospitalProfilePage';
import { DoctorsPage } from './pages/DoctorsPage';
import { BookOpPage } from './pages/BookOpPage';
import { PatientDashboard } from './pages/PatientDashboard';
import { PatientRecordsPage } from './pages/PatientRecordsPage';
import { MedicinesPage } from './pages/MedicinesPage';
import { DoctorDashboard } from './pages/DoctorDashboard';
import { HospitalAdminDashboard } from './pages/HospitalAdminDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { AssistantPage } from './pages/AssistantPage';
import { MedicineScannerPage } from './pages/MedicineScannerPage';
import { RealHospitalsPage } from './pages/RealHospitalsPage';
import { LiveQueuePage } from './pages/LiveQueuePage';
import { DeviceSecurityPage } from './pages/DeviceSecurityPage';

const AppRoutes: React.FC = () => {
  const { toasts, dismissToast } = useHealthBridge();

  return (
    <>
      <Routes>
        {/* Public */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/hospitals" element={<RealHospitalsPage />} />
        <Route path="/real-hospitals" element={<RealHospitalsPage />} />
        <Route path="/hospitals/:hospitalId" element={<HospitalProfilePage />} />
        <Route path="/doctors" element={<DoctorsPage />} />
        <Route path="/book-op" element={<BookOpPage />} />
        <Route path="/live-queue" element={<LiveQueuePage />} />
        <Route path="/medicine-scanner" element={<MedicineScannerPage />} />
        <Route path="/assistant" element={<AssistantPage />} />

        {/* Patient */}
        <Route
          path="/patient"
          element={
            <ProtectedRoute allowedRoles={['patient', 'platform_admin']}>
              <PatientDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/records"
          element={
            <ProtectedRoute allowedRoles={['patient', 'platform_admin']}>
              <PatientRecordsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/medicines"
          element={
            <ProtectedRoute allowedRoles={['patient', 'platform_admin']}>
              <MedicinesPage />
            </ProtectedRoute>
          }
        />

        {/* Doctor */}
        <Route
          path="/doctor"
          element={
            <ProtectedRoute allowedRoles={['doctor', 'platform_admin']}>
              <DoctorDashboard />
            </ProtectedRoute>
          }
        />

        {/* Hospital Admin */}
        <Route
          path="/hospital-admin"
          element={
            <ProtectedRoute allowedRoles={['hospital_admin', 'platform_admin']}>
              <HospitalAdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/security"
          element={
            <ProtectedRoute>
              <DeviceSecurityPage />
            </ProtectedRoute>
          }
        />

        {/* Platform Admin */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['platform_admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <HealthBridgeProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </HealthBridgeProvider>
    </MotionConfig>
  );
}
