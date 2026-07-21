import React, { useState, useEffect } from 'react';
import { Sparkles, Menu } from 'lucide-react';
import API from '../services/api';

const Header = ({ onToggleMobileMenu }) => {
  const [companies, setCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');

  // Helper to extract initials
  const getInitials = (name) => {
    if (!name) return 'S';
    const words = name.trim().split(/\s+/);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return words[0][0].toUpperCase();
  };

  const fetchCompanies = async () => {
    try {
      const res = await API.get('/settings');
      setCompanies(res.data);
      const activeId = localStorage.getItem('selectedCompanyId');
      if (activeId) {
        setSelectedCompanyId(activeId);
      } else if (res.data.length > 0) {
        localStorage.setItem('selectedCompanyId', res.data[0]._id);
        setSelectedCompanyId(res.data[0]._id);
      }
    } catch (err) {
      console.error('Failed to fetch companies in header:', err);
    }
  };

  useEffect(() => {
    fetchCompanies();

    const handleCompanyUpdate = () => {
      fetchCompanies();
    };

    window.addEventListener('company-changed', handleCompanyUpdate);
    return () => {
      window.removeEventListener('company-changed', handleCompanyUpdate);
    };
  }, []);

  const activeCompany = companies.find(c => c._id === selectedCompanyId) || companies[0];

  const handleCompanyChange = (e) => {
    const newId = e.target.value;
    localStorage.setItem('selectedCompanyId', newId);
    setSelectedCompanyId(newId);
    window.location.reload();
  };

  return (
    <header className="h-16 sm:h-20 bg-white border-b border-slate-200 px-3 sm:px-8 flex items-center justify-between text-slate-800 sticky top-0 z-30 animate-fade-in w-full gap-2">
      {/* Left Branding & Mobile Toggle */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="lg:hidden p-1.5 sm:p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          aria-label="Toggle Mobile Menu"
        >
          <Menu size={22} />
        </button>
        <div className="min-w-0">
          <h2 className="text-xs sm:text-xl font-extrabold text-slate-900 flex items-center gap-1 sm:gap-2 tracking-tight">
            <Sparkles className="text-blue-600 shrink-0" size={16} />
            <span className="truncate">Expense Management</span>
          </h2>
          <p className="text-[10px] sm:text-xs text-slate-500 hidden sm:block">Real-time data pipeline</p>
        </div>
      </div>

      {/* User / Company Profile Info Widget */}
      <div className="flex items-center gap-2 sm:gap-3.5 bg-slate-50/50 hover:bg-slate-50 border border-slate-200 p-1.5 sm:p-2.5 pl-2.5 sm:pl-4 pr-2.5 sm:pr-5 rounded-2xl shadow-sm transition-all duration-200 select-none shrink-0">
        {/* Avatar / Uncropped Company Logo Container */}
        <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center font-black text-white text-xs sm:text-sm shadow-sm shrink-0 overflow-hidden p-0.5">
          {activeCompany && activeCompany.logoSquareUrl ? (
            <img 
              src={activeCompany.logoSquareUrl} 
              alt={activeCompany.companyName} 
              className="w-full h-full object-contain rounded-lg" 
            />
          ) : activeCompany && activeCompany.logoUrl ? (
            <img 
              src={activeCompany.logoUrl} 
              alt={activeCompany.companyName} 
              className="w-full h-full object-contain p-0.5 rounded-lg" 
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center font-bold text-white text-xs sm:text-sm">
              <span>{activeCompany ? getInitials(activeCompany.companyName) : 'SU'}</span>
            </div>
          )}
        </div>

        {/* Company Dropdown / Selection */}
        <div className="flex flex-col text-left justify-center min-w-[90px] sm:min-w-[150px]">
          {companies.length > 0 ? (
            <select
              value={selectedCompanyId}
              onChange={handleCompanyChange}
              className="text-xs sm:text-sm font-bold text-slate-800 tracking-tight leading-tight bg-transparent border-none focus:ring-0 focus:outline-none p-0 pr-4 sm:pr-6 cursor-pointer appearance-none relative select-company-dropdown max-w-[100px] sm:max-w-none truncate"
              style={{
                backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><polyline points='6 9 12 15 18 9'></polyline></svg>")`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right center',
                backgroundSize: '14px',
                paddingRight: '16px'
              }}
            >
              {companies.map((c) => (
                <option key={c._id} value={c._id} className="text-slate-800 bg-white font-semibold">
                  {c.companyName}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[10px] sm:text-xs font-semibold text-slate-450">No Companies</span>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;

