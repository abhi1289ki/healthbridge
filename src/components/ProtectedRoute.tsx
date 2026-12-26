import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { UserRole } from '../types';
import { dashboardPathForRole } from '../lib/utils';

export const ProtectedRoute: React.FC<{
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { currentUser, loading } = useHealthBridge();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F7FA]">
        <div className="hb-card px-8 py-6 text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-teal-100 border-t-teal-600" />
          <p className="text-sm font-semibold text-navy-900">Loading HealthBridge…</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={dashboardPathForRole(currentUser.role)} replace />;
  }

  return <>{children}</>;
};
