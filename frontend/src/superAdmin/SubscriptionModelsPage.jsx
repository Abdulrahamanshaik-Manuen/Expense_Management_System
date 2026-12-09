import React, { useEffect, useState } from 'react';
import API from '../services/api';
import { showAlert, showConfirm } from '../components/ModalDialog';
import {
  Layers,
  Plus,
  Edit,
  Trash,
  CheckCircle2,
  XCircle,
  Users,
  Building,
  X,
  RefreshCw,
} from 'lucide-react';

const EMPTY_PLAN = {
  name: '',
  code: '',
  description: '',
  price: '',
  billingCycle: 'Monthly',
  durationDays: '30',
  maxCompanies: '1',
  featuresText: '',
  isActive: true,
};

const CYCLE_DEFAULT_DAYS = {
  Monthly: '30',
  Quarterly: '90',
  Yearly: '365',
};

const SubscriptionModelsPage = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [plans, setPlans] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [form, setForm] = useState(EMPTY_PLAN);

  const loadPlans = async () => {
    setLoading(true);
    try {
      const res = await API.get('/super-admin/plans');
      setPlans(res.data || []);
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to load subscription plans.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const openCreateModal = () => {
    setEditingPlanId(null);
    setForm(EMPTY_PLAN);
    setShowModal(true);
  };

  const openEditModal = (plan) => {
    setEditingPlanId(plan._id);
    setForm({
      name: plan.name || '',
      code: plan.code || '',
      description: plan.description || '',
      price: String(plan.price ?? ''),
      billingCycle: plan.billingCycle || 'Monthly',
      durationDays: String(plan.durationDays ?? '30'),
      maxCompanies: String(plan.maxCompanies ?? '1'),
      featuresText: Array.isArray(plan.features) ? plan.features.join(', ') : '',
      isActive: Boolean(plan.isActive),
    });
    setShowModal(true);
  };

  const handleCycleChange = (cycle) => {
    setForm((prev) => ({
      ...prev,
      billingCycle: cycle,
      durationDays: CYCLE_DEFAULT_DAYS[cycle] || prev.durationDays,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        code: form.code,
        description: form.description,
        price: Number(form.price),
        billingCycle: form.billingCycle,
        durationDays: Number(form.durationDays || 30),
        maxCompanies: Number(form.maxCompanies || 1),
        features: form.featuresText,
        isActive: form.isActive,
      };

      if (editingPlanId) {
        const res = await API.put(`/super-admin/plans/${editingPlanId}`, payload);
        setPlans((prev) => prev.map((p) => (p._id === res.data._id ? res.data : p)));
      } else {
        const res = await API.post('/super-admin/plans', payload);
        setPlans((prev) => [res.data, ...prev]);
      }

      setShowModal(false);
      await showAlert({
        title: editingPlanId ? 'Plan Updated' : 'Plan Created',
        message: `Subscription model "${payload.name}" saved successfully.`,
        variant: 'success',
      });
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to save subscription plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (plan) => {
    const confirmed = await showConfirm({
      title: 'Delete Subscription Model',
      message: `Delete plan "${plan.name}" (${plan.code})?`,
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await API.delete(`/super-admin/plans/${plan._id}`);
      setPlans((prev) => prev.filter((p) => p._id !== plan._id));
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Unable to delete subscription plan.');
    }
  };

  const activeCount = plans.filter((p) => p.isActive).length;
  const totalSubscribers = plans.reduce((sum, p) => sum + (p.subscriberCount || 0), 0);

  return (
    <div className="flex-1 bg-slate-50 text-slate-800 w-full max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <Layers className="text-indigo-600" size={24} />
            Subscription Models
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure SaaS subscription tiers, pricing, billing cycles, and company limits for Admins
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadPlans}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/20 cursor-pointer"
          >
            <Plus size={15} /> Create Plan
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Plans</span>
          <p className="text-xl font-black text-slate-900 mt-1">{plans.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Plans</span>
          <p className="text-xl font-black text-emerald-600 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Assigned Admins</span>
          <p className="text-xl font-black text-indigo-600 mt-1">{totalSubscribers}</p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold">Loading subscription models...</p>
        </div>
      ) : plans.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <Layers size={36} className="mx-auto text-slate-300 mb-3" />
          <h3 className="text-sm font-black text-slate-800">No Subscription Models Yet</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Create your first subscription tier (e.g., Starter, Growth, Enterprise) to assign to Admins and track billing.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
          >
            <Plus size={14} /> Create Subscription Plan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan._id}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between hover:border-indigo-300 transition-all"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block text-[9px] font-black uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 mb-1.5">
                      {plan.code}
                    </span>
                    <h3 className="text-base font-black text-slate-900">{plan.name}</h3>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      plan.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {plan.isActive ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                    {plan.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div>
                  <span className="text-2xl font-black text-slate-900">
                    {(plan.price || 0).toLocaleString()}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {' '}/ {plan.billingCycle} ({plan.durationDays} days)
                  </span>
                </div>

                {plan.description && (
                  <p className="text-xs text-slate-600 leading-relaxed">{plan.description}</p>
                )}

                <div className="flex items-center gap-4 text-[11px] font-bold text-slate-600 pt-2 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1">
                    <Building size={13} className="text-slate-400" />
                    Max {plan.maxCompanies || 1} {plan.maxCompanies === 1 ? 'Company' : 'Companies'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users size={13} className="text-slate-400" />
                    {plan.subscriberCount || 0} {plan.subscriberCount === 1 ? 'Admin' : 'Admins'}
                  </span>
                </div>

                {Array.isArray(plan.features) && plan.features.length > 0 && (
                  <ul className="space-y-1.5 pt-2">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="text-[11px] text-slate-600 flex items-start gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openEditModal(plan)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-indigo-600 cursor-pointer"
                >
                  <Edit size={13} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(plan)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-red-50 text-xs font-bold text-red-600 cursor-pointer"
                >
                  <Trash size={13} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="text-lg font-black text-slate-900 mb-1">
              {editingPlanId ? 'Edit Subscription Model' : 'Create Subscription Model'}
            </h3>
            <p className="text-xs text-slate-500 mb-5">Define pricing, duration, and capacity limits</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Plan Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-10 px-3.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                    placeholder="e.g. Growth Pro"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Plan Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    className="w-full h-10 px-3.5 border border-slate-200 rounded-xl text-xs uppercase focus:outline-none focus:border-indigo-500"
                    placeholder="e.g. PRO"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Price *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                    placeholder="2999"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Billing Cycle
                  </label>
                  <select
                    value={form.billingCycle}
                    onChange={(e) => handleCycleChange(e.target.value)}
                    className="w-full h-10 px-2.5 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Days *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.durationDays}
                    onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Max Companies
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.maxCompanies}
                    onChange={(e) => setForm({ ...form, maxCompanies: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full p-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  placeholder="Short plan summary..."
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Features (comma separated)
                </label>
                <input
                  type="text"
                  value={form.featuresText}
                  onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  placeholder="Multi-company, GST Invoices, Ledger Auditor"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="accent-indigo-600"
                />
                Plan is active and available for assignment
              </label>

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
                  {saving ? 'Saving...' : editingPlanId ? 'Update Plan' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubscriptionModelsPage;
