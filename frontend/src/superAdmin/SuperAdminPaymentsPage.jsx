import React, { useEffect, useState } from 'react';
import API from '../services/api';
import { showAlert, showConfirm } from '../components/ModalDialog';
import {
  CreditCard,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  X,
} from 'lucide-react';

const EMPTY_PAYMENT_FORM = {
  adminUserId: '',
  planId: '',
  amount: '',
  paymentDate: new Date().toISOString().split('T')[0],
  paymentMode: 'UPI',
  referenceNumber: '',
  status: 'Paid',
  notes: '',
};

const SuperAdminPaymentsPage = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({
    totalCollected: 0,
    pendingAmount: 0,
    thisMonthRevenue: 0,
    paidCount: 0,
    pendingCount: 0,
  });
  const [admins, setAdmins] = useState([]);
  const [plans, setPlans] = useState([]);

  const [statusFilter, setStatusFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_PAYMENT_FORM);

  const loadData = async () => {
    setLoading(true);
    try {
      const [payRes, usersRes, plansRes] = await Promise.all([
        API.get('/super-admin/payments'),
        API.get('/super-admin/users'),
        API.get('/super-admin/plans'),
      ]);
      setPayments(payRes.data?.payments || []);
      setSummary(payRes.data?.summary || {});
      setAdmins(usersRes.data || []);
      setPlans(plansRes.data || []);
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to load subscription payments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openRecordModal = () => {
    const firstPlan = plans.find((p) => p.isActive) || plans[0];
    setForm({
      ...EMPTY_PAYMENT_FORM,
      adminUserId: admins[0]?._id || '',
      planId: firstPlan?._id || '',
      amount: firstPlan ? String(firstPlan.price) : '',
      paymentDate: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const handlePlanChange = (planId) => {
    const chosen = plans.find((p) => p._id === planId);
    setForm((prev) => ({
      ...prev,
      planId,
      amount: chosen ? String(chosen.price) : prev.amount,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.post('/super-admin/payments', {
        ...form,
        amount: Number(form.amount),
      });
      setShowModal(false);
      await loadData();
      await showAlert({
        title: 'Payment Recorded',
        message: 'Subscription payment logged successfully.',
        variant: 'success',
      });
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (payment) => {
    const confirmed = await showConfirm({
      title: 'Confirm Subscription Payment',
      message: `Mark receipt ${payment.receiptNumber} as Paid and activate ${payment.adminUser?.name || 'Admin'}'s subscription?`,
      confirmText: 'Mark Paid',
    });
    if (!confirmed) return;

    try {
      await API.put(`/super-admin/payments/${payment._id}/status`, { status: 'Paid' });
      await loadData();
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to update payment status.');
    }
  };

  const filteredPayments = payments.filter((p) => {
    if (statusFilter !== 'All' && p.status !== statusFilter) return false;
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      p.receiptNumber?.toLowerCase().includes(q) ||
      p.adminUser?.name?.toLowerCase().includes(q) ||
      p.adminUser?.email?.toLowerCase().includes(q) ||
      (p.plan?.name || p.planSnapshot?.name || '').toLowerCase().includes(q) ||
      p.referenceNumber?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 bg-slate-50 text-slate-800 w-full max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <CreditCard className="text-indigo-600" size={24} />
            Subscription Payments
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Record and track Admin subscription payments, renewals, and billing receipts
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            onClick={openRecordModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/20 cursor-pointer"
          >
            <Plus size={15} /> Record Payment
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Collected</span>
          <p className="text-xl font-black text-emerald-600 mt-1">
            {(summary.totalCollected || 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">This Month</span>
          <p className="text-xl font-black text-indigo-600 mt-1">
            {(summary.thisMonthRevenue || 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pending Amount</span>
          <p className="text-xl font-black text-amber-600 mt-1">
            {(summary.pendingAmount || 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Paid Receipts</span>
          <p className="text-xl font-black text-slate-900 mt-1">{summary.paidCount || 0}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search receipt #, admin, plan, or ref..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['All', 'Paid', 'Pending', 'Failed', 'Refunded'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="p-3.5">Receipt #</th>
                <th className="p-3.5">Admin</th>
                <th className="p-3.5">Plan & Period</th>
                <th className="p-3.5">Mode / Ref</th>
                <th className="p-3.5 text-right">Amount</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-12 text-slate-400 font-semibold">
                    Loading payment history...
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-12 text-slate-400 font-medium">
                    No subscription payments match your filters.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="p-3.5">
                      <p className="font-bold text-indigo-600">{p.receiptNumber}</p>
                      <p className="text-[10px] text-slate-400">
                        {p.paymentDate ? new Date(p.paymentDate).toLocaleDateString('en-GB') : '—'}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <p className="font-bold text-slate-900">{p.adminUser?.name || 'Admin'}</p>
                      <p className="text-[11px] text-slate-500">{p.adminUser?.email}</p>
                    </td>
                    <td className="p-3.5">
                      <p className="font-bold text-slate-800">{p.plan?.name || p.planSnapshot?.name || 'Plan'}</p>
                      {p.periodStart && p.periodEnd && (
                        <p className="text-[10px] text-slate-400">
                          {new Date(p.periodStart).toLocaleDateString('en-GB')} →{' '}
                          {new Date(p.periodEnd).toLocaleDateString('en-GB')}
                        </p>
                      )}
                    </td>
                    <td className="p-3.5 text-slate-600">
                      <p className="font-semibold">{p.paymentMode}</p>
                      {p.referenceNumber && <p className="text-[10px] text-slate-400">{p.referenceNumber}</p>}
                    </td>
                    <td className="p-3.5 text-right font-black text-slate-900">
                      {(p.amount || 0).toLocaleString()}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`inline-flex text-[10px] font-black px-2 py-0.5 rounded-full border ${
                          p.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : p.status === 'Pending'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      {p.status === 'Pending' ? (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(p)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 size={12} /> Mark Paid
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="text-lg font-black text-slate-900 mb-1">Record Subscription Payment</h3>
            <p className="text-xs text-slate-500 mb-5">Log a billing receipt and activate Admin subscription</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Admin Account *
                </label>
                <select
                  required
                  value={form.adminUserId}
                  onChange={(e) => setForm({ ...form, adminUserId: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select Admin...</option>
                  {admins.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({a.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Subscription Plan *
                </label>
                <select
                  required
                  value={form.planId}
                  onChange={(e) => handlePlanChange(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select Plan...</option>
                  {plans.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.billingCycle} — {p.price})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Amount *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.paymentDate}
                    onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={form.paymentMode}
                    onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                    <option value="Razorpay">Razorpay</option>
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Reference / Transaction ID
                </label>
                <input
                  type="text"
                  value={form.referenceNumber}
                  onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  placeholder="UTR / Txn ID"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Recording...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminPaymentsPage;
