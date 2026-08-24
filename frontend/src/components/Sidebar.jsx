import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import API from '../services/api';
import {
  LayoutDashboard,
  DollarSign,
  ShoppingBag,
  FileSpreadsheet,
  FileText,
  Layers,
  Users,
  ShieldCheck,
  LogOut,
  BarChart3,
  Building,
  X,
  Brain,
  Wand2
} from 'lucide-react';

const Sidebar = ({ isOpen, onClose }) => {
  const userString = localStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : { name: 'Universal User', role: 'admin' };
  const [activeCompany, setActiveCompany] = useState(null);

  useEffect(() => {
    const loadCompany = () => {
      try {
        const cached = localStorage.getItem('cachedCompanies');
        if (cached) {
          const companies = JSON.parse(cached);
          const activeId = localStorage.getItem('selectedCompanyId');
          const found = companies.find(c => c._id === activeId) || companies[0];
          if (found) setActiveCompany(found);
        }
      } catch (err) {
        console.error('Error reading company cache in sidebar:', err);
      }
    };
    loadCompany();

    window.addEventListener('company-changed', loadCompany);
    return () => window.removeEventListener('company-changed', loadCompany);
  }, []);

  const navItems = [
    { name: 'Home', path: '/', icon: <LayoutDashboard size={20} /> },
    { name: 'Expenses', path: '/expenses', icon: <DollarSign size={20} /> },
    { name: 'Purchases', path: '/purchases', icon: <ShoppingBag size={20} /> },
    { name: 'Sales', path: '/sales', icon: <FileSpreadsheet size={20} /> },
    { name: 'Quotations', path: '/quotations', icon: <FileText size={20} /> },
    { name: 'Reports', path: '/reports', icon: <Layers size={20} /> },
  ];

  // AI features for all users
  navItems.push({ name: 'AI Assistant', path: '/ai', icon: <Brain size={20} /> });
  navItems.push({ name: 'Doc Generator', path: '/ai/document-generator', icon: <Wand2 size={20} /> });

  if (user?.role === 'admin') {
    navItems.push({ name: 'Analytics', path: '/analytics', icon: <BarChart3 size={20} /> });
    navItems.push({ name: 'Company', path: '/company', icon: <Building size={20} /> });
    navItems.push({ name: 'Settings', path: '/settings', icon: <ShieldCheck size={20} /> });
  }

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
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={activeCompany?.logoSquareUrl || activeCompany?.logoUrl || '/logo.png'}
            alt={activeCompany?.companyName || 'Logo'}
            className="w-9 h-9 object-contain rounded-xl bg-white p-0.5 shadow-lg border border-slate-800 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-extrabold text-base sm:text-lg leading-none tracking-tight text-white truncate">Expense</h1>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block truncate">
              Management System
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
            end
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
      <div className="p-4 border-t border-slate-900 bg-slate-950/40 space-y-3">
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
