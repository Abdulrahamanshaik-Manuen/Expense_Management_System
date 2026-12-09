import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  DollarSign,
  ShoppingBag,
  FileSpreadsheet,
  FileText,
  Layers,
  LogOut,
  BarChart3,
  Building,
  Users,
  CreditCard,
  X,
} from 'lucide-react';
import {
  getStoredUser,
  isSuperAdmin,
  hasModuleAccess,
  hasAnyModuleAccess,
} from '../superAdmin/permissions';

const Sidebar = ({ isOpen, onClose }) => {
  const [user, setUser] = useState(() => getStoredUser());

  useEffect(() => {
    const syncUser = () => setUser(getStoredUser());
    window.addEventListener('user-updated', syncUser);
    return () => window.removeEventListener('user-updated', syncUser);
  }, []);

  const navItems = isSuperAdmin(user)
    ? [
        { name: 'Admins', path: '/access-control', icon: <Users size={20} />, visible: true },
        { name: 'Subscription Models', path: '/super-admin/subscriptions', icon: <Layers size={20} />, visible: true },
        { name: 'Reports', path: '/super-admin/reports', icon: <BarChart3 size={20} />, visible: true },
        { name: 'Payments', path: '/super-admin/payments', icon: <CreditCard size={20} />, visible: true },
      ]
    : [
        { name: 'Home', path: '/', icon: <LayoutDashboard size={20} />, visible: hasModuleAccess(user, 'dashboard') },
        { name: 'Expenses', path: '/expenses', icon: <DollarSign size={20} />, visible: hasModuleAccess(user, 'expenses') },
        {
          name: 'Purchases',
          path: '/purchases',
          icon: <ShoppingBag size={20} />,
          visible: hasAnyModuleAccess(user, ['purchases', 'vendors', 'purchaseOrders', 'purchaseRequests']),
        },
        { name: 'Sales', path: '/sales', icon: <FileSpreadsheet size={20} />, visible: hasModuleAccess(user, 'sales') },
        { name: 'Quotations', path: '/quotations', icon: <FileText size={20} />, visible: hasModuleAccess(user, 'quotations') },
        { name: 'Reports', path: '/reports', icon: <Layers size={20} />, visible: hasModuleAccess(user, 'reports') },
        { name: 'Analytics', path: '/analytics', icon: <BarChart3 size={20} />, visible: hasModuleAccess(user, 'analytics') },
        { name: 'Company', path: '/company', icon: <Building size={20} />, visible: hasModuleAccess(user, 'company') },
      ].filter((item) => item.visible);

  const handleLogout = () => {
    onClose?.();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
  };

  return (
    <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-950 text-slate-100 flex flex-col h-full border-r border-slate-900/50 shadow-2xl transition-transform duration-300 transform ${
      isOpen ? 'translate-x-0' : '-translate-x-full'
    } lg:static lg:translate-x-0 lg:h-screen lg:sticky lg:top-0 lg:shadow-xl`}>
      {/* Brand Logo & Mobile Close Button */}
      <div className="p-5 sm:p-6 border-b border-slate-900 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="font-extrabold text-base sm:text-lg leading-none tracking-tight text-white">Expense</h1>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
              {isSuperAdmin(user) ? 'Super Admin Portal' : 'Management System'}
            </span>
          </div>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors"
          aria-label="Close Sidebar"
        >
          <X size={20} />
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto custom-scrollbar">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group text-xs font-bold uppercase tracking-wider ${isActive
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/30'
                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
              }`
            }
          >
            {item.icon}
            {item.name}
          </NavLink>
        ))}
      </nav>

      {/* User Badge Info & Logout */}
      <div className="p-4 border-t border-slate-900 bg-slate-950/40 space-y-2.5">
        {user && (
          <div className="px-3 py-2 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-200 truncate">{user.name}</p>
              <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
            </div>
            <span
              className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full shrink-0 ${
                isSuperAdmin(user)
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                  : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              }`}
            >
              {isSuperAdmin(user) ? 'Super Admin' : 'Admin'}
            </span>
          </div>
        )}

        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-900 text-slate-300 hover:bg-red-950/30 hover:border-red-900/50 hover:text-red-400 text-xs font-bold transition-all duration-200 cursor-pointer bg-slate-900/30 shadow-sm"
        >
          <LogOut size={14} />
          Logout
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
