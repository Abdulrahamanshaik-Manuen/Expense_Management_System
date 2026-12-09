import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Outlet, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import Dashboard from './pages/admin/Dashboard';
import Expenses from './pages/admin/Expenses';
import Purchases from './pages/admin/Purchases';
import Sales from './pages/admin/Sales';
import Quotation from './pages/admin/Quotation';
import Reports from './pages/admin/Reports';
import Analytics from './pages/admin/Analytics';
import Company from './pages/admin/Company';
import AccessControlPage from './superAdmin/AccessControlPage';
import SubscriptionModelsPage from './superAdmin/SubscriptionModelsPage';
import SuperAdminReportsPage from './superAdmin/SuperAdminReportsPage';
import SuperAdminPaymentsPage from './superAdmin/SuperAdminPaymentsPage';
import API from './services/api';
import { ROLES, getStoredUser, isSuperAdmin, syncCurrentUserProfile } from './superAdmin/permissions';
import { applyTheme } from './utils/theme.js';
import { ModalDialogProvider } from './components/ModalDialog';

// Layout wrapper
const Layout = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    syncCurrentUserProfile(API);
  }, []);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden relative max-w-full">
      {/* Mobile Backdrop Overlay */}
      {isMobileMenuOpen && (
        <div
          onClick={() => setIsMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300"
          aria-hidden="true"
        />
      )}

      {/* Sidebar with mobile drawer toggle */}
      <Sidebar isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden w-full max-w-full">
        <Header onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)} />
        <main className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 custom-scrollbar">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

function DefaultHomeRedirect() {
  const user = getStoredUser();
  return <Navigate to={isSuperAdmin(user) ? '/access-control' : '/'} replace />;
}

function App() {
  const [, setUserSyncTick] = useState(0);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme-mode') || 'light';
    const savedAccent = localStorage.getItem('theme-accent') || 'blue';
    applyTheme(savedTheme, savedAccent);

    const handleUserUpdated = () => setUserSyncTick((n) => n + 1);
    window.addEventListener('user-updated', handleUserUpdated);
    return () => window.removeEventListener('user-updated', handleUserUpdated);
  }, []);

  return (
    <ModalDialogProvider>
      <Router>
        <Routes>
          {/* Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />

          {/* Guarded Workspace Routes */}
          <Route element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]} />}>
            <Route element={<Layout />}>
              {/* Super Admin Only Portal (Admins, Subscription Models, Reports, Payments) */}
              <Route element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]} redirectPath="/" />}>
                <Route path="/access-control" element={<AccessControlPage />} />
                <Route path="/super-admin/subscriptions" element={<SubscriptionModelsPage />} />
                <Route path="/super-admin/reports" element={<SuperAdminReportsPage />} />
                <Route path="/super-admin/payments" element={<SuperAdminPaymentsPage />} />
              </Route>

              {/* Admin Business Workspace Routes */}
              <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} redirectPath="/access-control" />}>
                <Route element={<ProtectedRoute requiredModule="dashboard" />}>
                  <Route path="/" element={<Dashboard />} />
                </Route>
                <Route element={<ProtectedRoute requiredModule="expenses" />}>
                  <Route path="/expenses" element={<Expenses />} />
                </Route>
                <Route element={<ProtectedRoute requiredModules={['purchases', 'vendors', 'purchaseOrders', 'purchaseRequests']} />}>
                  <Route path="/purchases" element={<Purchases />} />
                </Route>
                <Route element={<ProtectedRoute requiredModule="sales" />}>
                  <Route path="/sales" element={<Sales />} />
                </Route>
                <Route element={<ProtectedRoute requiredModule="quotations" />}>
                  <Route path="/quotations" element={<Quotation />} />
                </Route>
                <Route element={<ProtectedRoute requiredModule="reports" />}>
                  <Route path="/reports" element={<Reports />} />
                </Route>
                <Route element={<ProtectedRoute requiredModule="analytics" />}>
                  <Route path="/analytics" element={<Analytics />} />
                </Route>
                <Route element={<ProtectedRoute requiredModule="company" />}>
                  <Route path="/company" element={<Company />} />
                </Route>
              </Route>
            </Route>
          </Route>

          {/* Catch-all redirect based on role */}
          <Route path="*" element={<DefaultHomeRedirect />} />
        </Routes>
      </Router>
    </ModalDialogProvider>
  );
}

export default App;
