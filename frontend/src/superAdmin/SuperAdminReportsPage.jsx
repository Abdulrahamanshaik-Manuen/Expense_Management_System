import React, { useEffect, useState } from 'react';
import API from '../services/api';
import { showAlert } from '../components/ModalDialog';
import {
  BarChart3,
  Download,
  RefreshCw,
  Users,
  DollarSign,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

const SuperAdminReportsPage = () => {
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [report, setReport] = useState({
    adminMetrics: {
      totalAdmins: 0,
      activeAdmins: 0,
      inactiveAdmins: 0,
      subscribedAdmins: 0,
      expiredAdmins: 0,
    },
    revenueMetrics: {
      totalRevenue: 0,
      pendingAmount: 0,
      refundedAmount: 0,
      paidReceipts: 0,
      totalReceipts: 0,
    },
    planBreakdown: [],
    monthlyTrend: [],
    adminRows: [],
  });

  const loadReports = async (from = fromDate, to = toDate) => {
    setLoading(true);
    try {
      const params = {};
      if (from) params.fromDate = from;
      if (to) params.toDate = to;
      const res = await API.get('/super-admin/reports', { params });
      setReport(res.data || {});
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to load Super Admin reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports('', '');
  }, []);

  const exportCsv = () => {
    const headers = [
      'Admin Name',
      'Email',
      'Account Status',
      'Subscription Plan',
      'Subscription Status',
      'Expiry Date',
      'Modules Enabled',
      'Total Paid',
    ];
    const rows = (report.adminRows || []).map((row) => [
      row.name,
      row.email,
      row.isActive ? 'Active' : 'Deactivated',
      row.planName,
      row.subscriptionStatus,
      row.subscriptionEndDate ? new Date(row.subscriptionEndDate).toLocaleDateString('en-GB') : 'N/A',
      `${row.enabledModulesCount}/${row.totalModulesCount}`,
      row.totalPaid || 0,
    ]);

    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `super-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const { adminMetrics, revenueMetrics, planBreakdown = [], monthlyTrend = [], adminRows = [] } = report;

  return (
    <div className="flex-1 bg-slate-50 text-slate-800 w-full max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <BarChart3 className="text-indigo-600" size={24} />
            Super Admin Reports
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Platform-wide Admin accounts, subscription plans, and billing revenue summary
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 px-3 border border-slate-200 rounded-xl bg-white text-xs text-slate-700"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 px-3 border border-slate-200 rounded-xl bg-white text-xs text-slate-700"
          />
          <button
            type="button"
            onClick={() => loadReports(fromDate, toDate)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <RefreshCw size={13} /> Apply
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Platform Revenue</span>
            <DollarSign size={15} className="text-emerald-600" />
          </div>
          <p className="text-xl font-black text-emerald-600 mt-1">
            {(revenueMetrics?.totalRevenue || 0).toLocaleString()}
          </p>
          <span className="text-[10px] text-slate-400">{revenueMetrics?.paidReceipts || 0} paid receipts</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pending Billing</span>
            <Clock size={15} className="text-amber-600" />
          </div>
          <p className="text-xl font-black text-amber-600 mt-1">
            {(revenueMetrics?.pendingAmount || 0).toLocaleString()}
          </p>
          <span className="text-[10px] text-slate-400">Awaiting settlement</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Admins</span>
            <Users size={15} className="text-indigo-600" />
          </div>
          <p className="text-xl font-black text-slate-900 mt-1">
            {adminMetrics?.activeAdmins || 0} / {adminMetrics?.totalAdmins || 0}
          </p>
          <span className="text-[10px] text-slate-400">{adminMetrics?.inactiveAdmins || 0} deactivated</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Subscriptions</span>
            <CheckCircle2 size={15} className="text-blue-600" />
          </div>
          <p className="text-xl font-black text-blue-600 mt-1">{adminMetrics?.subscribedAdmins || 0}</p>
          <span className="text-[10px] text-slate-400">{adminMetrics?.expiredAdmins || 0} expired/suspended</span>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold">Compiling Super Admin analytics...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Plan-wise breakdown & Monthly Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
              <h2 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Subscription Plan Breakdown
              </h2>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                      <th className="p-3">Plan</th>
                      <th className="p-3">Cycle</th>
                      <th className="p-3 text-right">Price</th>
                      <th className="p-3 text-right">Admins</th>
                      <th className="p-3 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {planBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="text-center py-8 text-slate-400">
                          No subscription plans configured.
                        </td>
                      </tr>
                    ) : (
                      planBreakdown.map((plan) => (
                        <tr key={plan._id} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-800">
                            {plan.name} <span className="text-[10px] text-slate-400">({plan.code})</span>
                          </td>
                          <td className="p-3 text-slate-600">{plan.billingCycle}</td>
                          <td className="p-3 text-right font-semibold">{(plan.price || 0).toLocaleString()}</td>
                          <td className="p-3 text-right font-bold text-indigo-600">{plan.subscriberCount}</td>
                          <td className="p-3 text-right font-black text-emerald-600">
                            {(plan.collectedRevenue || 0).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
              <h2 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Monthly Revenue Collection
              </h2>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                      <th className="p-3">Month</th>
                      <th className="p-3 text-right">Paid Receipts</th>
                      <th className="p-3 text-right">Revenue Collected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {monthlyTrend.length === 0 ? (
                      <tr>
                        <td colSpan="3" className="text-center py-8 text-slate-400">
                          No subscription revenue recorded in this range.
                        </td>
                      </tr>
                    ) : (
                      monthlyTrend.map((m) => (
                        <tr key={m.month} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-800">{m.month}</td>
                          <td className="p-3 text-right font-semibold text-slate-600">{m.count}</td>
                          <td className="p-3 text-right font-black text-emerald-600">
                            {(m.revenue || 0).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Admin Accounts & Subscriptions Report */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-xs font-black text-slate-700 uppercase tracking-wider">
              Admin Accounts & Subscription Summary ({adminRows.length})
            </h2>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                    <th className="p-3.5">Admin</th>
                    <th className="p-3.5">Account</th>
                    <th className="p-3.5">Subscription Plan</th>
                    <th className="p-3.5">Plan Status</th>
                    <th className="p-3.5">Expiry</th>
                    <th className="p-3.5 text-center">Modules Access</th>
                    <th className="p-3.5 text-right">Total Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {adminRows.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center py-8 text-slate-400">
                        No Admin accounts registered.
                      </td>
                    </tr>
                  ) : (
                    adminRows.map((row) => (
                      <tr key={row._id} className="hover:bg-slate-50">
                        <td className="p-3.5">
                          <p className="font-bold text-slate-900">{row.name}</p>
                          <p className="text-[11px] text-slate-500">{row.email}</p>
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                              row.isActive ? 'text-emerald-600' : 'text-red-600'
                            }`}
                          >
                            {row.isActive ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                            {row.isActive ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td className="p-3.5 font-semibold text-slate-700">{row.planName}</td>
                        <td className="p-3.5">
                          <span className="inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            {row.subscriptionStatus}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-500">
                          {row.subscriptionEndDate
                            ? new Date(row.subscriptionEndDate).toLocaleDateString('en-GB')
                            : '—'}
                        </td>
                        <td className="p-3.5 text-center font-bold text-indigo-600">
                          {row.enabledModulesCount} / {row.totalModulesCount}
                        </td>
                        <td className="p-3.5 text-right font-black text-slate-900">
                          {(row.totalPaid || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminReportsPage;
