import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import {
  ROLES,
  getStoredUser,
  hasModuleAccess,
  hasAnyModuleAccess,
} from '../superAdmin/permissions';

const ProtectedRoute = ({ allowedRoles, requiredModule, requiredModules, redirectPath }) => {
  const token = localStorage.getItem('token');
  const user = getStoredUser();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback = redirectPath || (user.role === ROLES.SUPER_ADMIN ? '/access-control' : '/');
    return <Navigate to={fallback} replace />;
  }

  const hasAccess = requiredModule
    ? hasModuleAccess(user, requiredModule)
    : Array.isArray(requiredModules) && requiredModules.length > 0
      ? hasAnyModuleAccess(user, requiredModules)
      : true;

  if (!hasAccess) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert size={24} />
          </div>
          <h2 className="text-lg font-black text-slate-900">Access Restricted</h2>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Your Admin account does not have view permission for this module. Ask your Super Admin to enable access in{' '}
            <strong>Admins</strong>.
          </p>
        </div>
      </div>
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
