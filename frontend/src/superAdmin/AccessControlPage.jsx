import React, { useEffect, useState } from 'react';
import API from '../services/api';
import { showAlert, showConfirm } from '../components/ModalDialog';
import {
  ShieldCheck,
  UserPlus,
  Users,
  Search,
  Lock,
  CheckCircle2,
  XCircle,
  Save,
  Building,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  ROLES,
  PERMISSION_MODULES,
  ACTION_LABELS,
  buildPermissionMatrix,
  normalizePermissions,
} from './permissions';

const AccessControlPage = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastSavedUserId, setLastSavedUserId] = useState('');
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [plans, setPlans] = useState([]);
  const [presets, setPresets] = useState({});
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedUserId, setSelectedUserId] = useState('');
  const [draftPermissions, setDraftPermissions] = useState(() => buildPermissionMatrix(false));
  const [draftCompanies, setDraftCompanies] = useState([]);
  const [draftPlanId, setDraftPlanId] = useState('');
  const [draftSubStatus, setDraftSubStatus] = useState('None');

  // Create Admin modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    presetKey: 'revokeAll',
    subscriptionPlan: '',
  });

  const loadData = async () => {
    setLoading(true);
    setLastSavedUserId('');
    try {
      const [usersRes, catalogRes, companiesRes, plansRes] = await Promise.all([
        API.get('/super-admin/users'),
        API.get('/super-admin/catalog'),
        API.get('/settings'),
        API.get('/super-admin/plans'),
      ]);
      const adminList = (usersRes.data || []).filter((u) => u.role === ROLES.ADMIN);
      setUsers(adminList);
      setPresets(catalogRes.data?.presets || {});
      setCompanies(companiesRes.data || []);
      setPlans(plansRes.data || []);

      if (adminList.length > 0) {
        const currentSelected = adminList.find((u) => u._id === selectedUserId);
        selectUser(currentSelected || adminList[0]);
      } else {
        setSelectedUserId('');
      }
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to load access control settings.');
    } finally {
      setLoading(false);
    }
  };

  const selectUser = (user) => {
    if (!user) return;
    if (user._id !== selectedUserId) {
      setLastSavedUserId('');
    }
    setSelectedUserId(user._id);
    setDraftPermissions(normalizePermissions(user.permissions, false));
    setDraftCompanies(
      Array.isArray(user.allowedCompanies)
        ? user.allowedCompanies.map((c) => String(c._id || c))
        : []
    );
    setDraftPlanId(user.subscriptionPlan?._id || user.subscriptionPlan || '');
    setDraftSubStatus(user.subscriptionStatus || 'None');
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedUser = users.find((u) => u._id === selectedUserId) || null;

  const hasUnsavedChanges = (() => {
    if (!selectedUser) return false;
    const savedPermissions = normalizePermissions(selectedUser.permissions, false);
    for (const mod of PERMISSION_MODULES) {
      for (const action of mod.actions) {
        if (Boolean(draftPermissions?.[mod.key]?.[action]) !== Boolean(savedPermissions?.[mod.key]?.[action])) {
          return true;
        }
      }
    }

    const savedCompanies = Array.isArray(selectedUser.allowedCompanies)
      ? selectedUser.allowedCompanies.map((c) => String(c._id || c)).sort()
      : [];
    const currentCompanies = [...draftCompanies].map(String).sort();
    if (savedCompanies.length !== currentCompanies.length) return true;
    for (let i = 0; i < savedCompanies.length; i += 1) {
      if (savedCompanies[i] !== currentCompanies[i]) return true;
    }

    const savedPlanId = String(selectedUser.subscriptionPlan?._id || selectedUser.subscriptionPlan || '');
    if (savedPlanId !== String(draftPlanId || '')) return true;

    const savedSubStatus = String(selectedUser.subscriptionStatus || 'None');
    if (savedSubStatus !== String(draftSubStatus || 'None')) return true;

    return false;
  })();

  const filteredUsers = users.filter((u) => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q)
    );
  });

  const activeAdmins = users.filter((u) => u.isActive).length;
  const inactiveAdmins = users.filter((u) => !u.isActive).length;

  const togglePermission = (moduleKey, action) => {
    setLastSavedUserId('');
    setDraftPermissions((prev) => ({
      ...prev,
      [moduleKey]: {
        ...(prev[moduleKey] || {}),
        [action]: !prev[moduleKey]?.[action],
      },
    }));
  };

  const toggleModuleAll = (mod) => {
    setLastSavedUserId('');
    const currentRow = draftPermissions[mod.key] || {};
    const allEnabled = mod.actions.every((action) => Boolean(currentRow[action]));
    const updatedRow = {};
    for (const action of mod.actions) {
      updatedRow[action] = !allEnabled;
    }
    setDraftPermissions((prev) => ({
      ...prev,
      [mod.key]: updatedRow,
    }));
  };

  const applyPreset = (presetKey) => {
    const template = presets[presetKey];
    if (template) {
      setLastSavedUserId('');
      setDraftPermissions(normalizePermissions(template, false));
    }
  };

  const toggleCompanyAccess = (companyId) => {
    setLastSavedUserId('');
    const idStr = String(companyId);
    setDraftCompanies((prev) =>
      prev.includes(idStr) ? prev.filter((id) => id !== idStr) : [...prev, idStr]
    );
  };

  const handleSavePermissions = async () => {
    if (!selectedUser || saving || !hasUnsavedChanges) return;
    setSaving(true);
    try {
      const res = await API.put(`/super-admin/users/${selectedUser._id}/permissions`, {
        permissions: draftPermissions,
        allowedCompanies: draftCompanies,
        subscriptionPlan: draftPlanId || null,
        subscriptionStatus: draftPlanId ? (draftSubStatus === 'None' ? 'Active' : draftSubStatus) : 'None',
      });
      setUsers((prev) => prev.map((u) => (u._id === res.data._id ? res.data : u)));
      setLastSavedUserId(res.data._id);
      selectUser(res.data);
      await showAlert({
        title: 'Permissions Updated',
        message: `Access controls saved for ${res.data.name}.`,
        variant: 'success',
      });
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to update permissions.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (user) => {
    const nextStatus = !user.isActive;
    const confirmed = await showConfirm({
      title: nextStatus ? 'Activate Account' : 'Deactivate Account',
      message: `${nextStatus ? 'Restore' : 'Revoke'} login access for ${user.name} (${user.email})?`,
      confirmText: nextStatus ? 'Activate' : 'Deactivate',
      variant: nextStatus ? 'primary' : 'danger',
    });
    if (!confirmed) return;

    try {
      const res = await API.put(`/super-admin/users/${user._id}/status`, { isActive: nextStatus });
      setUsers((prev) => prev.map((u) => (u._id === res.data._id ? res.data : u)));
      if (selectedUserId === res.data._id) selectUser(res.data);
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to update account status.');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const initialPerms = presets[newUserForm.presetKey] || buildPermissionMatrix(false);

      const res = await API.post('/super-admin/users', {
        name: newUserForm.name,
        email: newUserForm.email,
        password: newUserForm.password,
        role: ROLES.ADMIN,
        permissions: initialPerms,
        subscriptionPlan: newUserForm.subscriptionPlan || null,
      });

      setUsers((prev) => [res.data, ...prev]);
      selectUser(res.data);
      setShowCreateModal(false);
      setNewUserForm({
        name: '',
        email: '',
        password: '',
        presetKey: 'revokeAll',
        subscriptionPlan: '',
      });
      await showAlert({
        title: 'Admin Created',
        message: `Created Admin account for ${res.data.name}.`,
        variant: 'success',
      });
    } catch (err) {
      await showAlert(err.response?.data?.message || 'Failed to create Admin account.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 bg-slate-50 text-slate-800 w-full max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <ShieldCheck className="text-indigo-600" size={24} />
            Access Control
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage Admin accounts, read/write permissions, and company access boundaries
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer transition-colors"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/20 cursor-pointer transition-all"
          >
            <UserPlus size={15} /> Add Admin
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Admins</span>
          <p className="text-xl font-black text-slate-900 mt-1">{users.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Admins</span>
          <p className="text-xl font-black text-emerald-600 mt-1">{activeAdmins}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Deactivated Admins</span>
          <p className="text-xl font-black text-red-600 mt-1">{inactiveAdmins}</p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold">Loading Admin accounts and permission matrix...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Panel: Admin List */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col gap-4">
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search admin by name or email..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1 custom-scrollbar">
              {filteredUsers.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No Admin accounts found.</p>
              ) : (
                filteredUsers.map((u) => {
                  const isSelected = u._id === selectedUserId;
                  return (
                    <div
                      key={u._id}
                      onClick={() => selectUser(u)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer ${isSelected
                          ? 'bg-indigo-50/70 border-indigo-400 shadow-sm'
                          : 'bg-slate-50/60 border-slate-200 hover:bg-white'
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">{u.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                        </div>
                        {u.subscriptionPlan?.name && (
                          <span className="text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full shrink-0">
                            {u.subscriptionPlan.name}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold ${u.isActive ? 'text-emerald-600' : 'text-red-600'
                            }`}
                        >
                          {u.isActive ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </span>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            className={`text-[10px] font-bold hover:underline cursor-pointer ${u.isActive ? 'text-red-600' : 'text-emerald-600'
                              }`}
                          >
                            {u.isActive ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel: Permission Matrix */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
            {!selectedUser ? (
              <div className="text-center py-20 text-slate-400">
                <Users size={36} className="mx-auto mb-2 opacity-50" />
                <p className="text-xs font-semibold">Select an Admin account from the left panel to manage access controls.</p>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Lock size={16} className="text-indigo-600" />
                      Permissions for {selectedUser.name}
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {selectedUser.email}
                      {selectedUser.permissionsUpdatedAt
                        ? ` • Last updated ${new Date(selectedUser.permissionsUpdatedAt).toLocaleString('en-GB')}`
                        : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={saving || !hasUnsavedChanges}
                    onClick={handleSavePermissions}
                    title={!hasUnsavedChanges ? 'No unsaved changes' : 'Save updated access controls'}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold shadow-md transition-colors ${!hasUnsavedChanges && !saving
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50'
                      }`}
                  >
                    {!hasUnsavedChanges && lastSavedUserId === selectedUser._id && !saving ? (
                      <>
                        <CheckCircle2 size={14} className="text-emerald-600" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Save size={14} />
                        {saving ? 'Saving...' : 'Save Access Controls'}
                      </>
                    )}
                  </button>
                </div>

                {/* Preset Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                    Quick Presets:
                  </span>
                  <button
                    type="button"
                    onClick={() => applyPreset('fullAccess')}
                    className="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold cursor-pointer"
                  >
                    Full Access
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('accountsOnly')}
                    className="px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold cursor-pointer"
                  >
                    Accounts Only
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('viewOnly')}
                    className="px-3 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-[11px] font-bold cursor-pointer"
                  >
                    View Only
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('revokeAll')}
                    className="px-3 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold cursor-pointer"
                  >
                    Revoke All
                  </button>
                </div>

                {/* Assigned Subscription Plan */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Assigned Subscription Model
                    </label>
                    <select
                      value={draftPlanId}
                      onChange={(e) => {
                        setLastSavedUserId('');
                        setDraftPlanId(e.target.value);
                        if (e.target.value && draftSubStatus === 'None') setDraftSubStatus('Active');
                        if (!e.target.value) setDraftSubStatus('None');
                      }}
                      className="w-full h-9 px-3 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">No Subscription Plan</option>
                      {plans.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} ({p.billingCycle} — {p.price})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Subscription Status
                    </label>
                    <select
                      value={draftSubStatus}
                      onChange={(e) => {
                        setLastSavedUserId('');
                        setDraftSubStatus(e.target.value);
                      }}
                      className="w-full h-9 px-3 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="None">None</option>
                      <option value="Active">Active</option>
                      <option value="Trial">Trial</option>
                      <option value="Expired">Expired</option>
                      <option value="Suspended">Suspended</option>
                    </select>
                  </div>
                </div>

                {/* Module Matrix Table */}
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="p-3.5">Module</th>
                        <th className="p-3.5">Allowed Actions</th>
                        <th className="p-3.5 text-right">Row Toggle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {PERMISSION_MODULES.map((mod) => {
                        const modPerms = draftPermissions[mod.key] || {};
                        const allChecked = mod.actions.every((a) => Boolean(modPerms[a]));
                        return (
                          <tr key={mod.key} className="hover:bg-slate-50/70">
                            <td className="p-3.5 font-bold text-slate-800 whitespace-nowrap">
                              {mod.label}
                            </td>
                            <td className="p-3.5">
                              <div className="flex flex-wrap gap-2">
                                {mod.actions.map((action) => {
                                  const checked = Boolean(modPerms[action]);
                                  return (
                                    <label
                                      key={action}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer select-none transition-colors ${checked
                                          ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                                        }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => togglePermission(mod.key, action)}
                                        className="accent-indigo-600 cursor-pointer"
                                      />
                                      {ACTION_LABELS[action] || action}
                                    </label>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="p-3.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => toggleModuleAll(mod)}
                                className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                              >
                                {allChecked ? 'Clear All' : 'Enable All'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Allowed Companies Scope */}
                {companies.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                          <Building size={14} className="text-indigo-600" />
                          Company Access Scope
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Leave all unchecked to allow access to every company profile, or select specific companies.
                        </p>
                      </div>
                      {draftCompanies.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setLastSavedUserId('');
                            setDraftCompanies([]);
                          }}
                          className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                        >
                          Allow All
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {companies.map((c) => {
                        const selected = draftCompanies.includes(String(c._id));
                        return (
                          <label
                            key={c._id}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer select-none ${selected
                                ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                                : 'bg-white border-slate-200 text-slate-600'
                              }`}
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => toggleCompanyAccess(c._id)}
                              className="accent-indigo-600 cursor-pointer"
                            />
                            {c.companyName} ({c.prefix})
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Create Admin Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="text-lg font-black text-slate-900 mb-1">Create Admin Account</h3>
            <p className="text-xs text-slate-500 mb-5">Provision a new Admin account with read/write access</p>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  placeholder="admin@company.com"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newUserForm.password}
                  onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  placeholder="Minimum 6 characters"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Initial Access
                  </label>
                  <select
                    value={newUserForm.presetKey}
                    onChange={(e) => setNewUserForm({ ...newUserForm, presetKey: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="revokeAll">None (Deny All)</option>
                    <option value="viewOnly">View Only</option>
                    <option value="accountsOnly">Accounts Only</option>
                    <option value="fullAccess">Full Access</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Subscription Model
                  </label>
                  <select
                    value={newUserForm.subscriptionPlan}
                    onChange={(e) => setNewUserForm({ ...newUserForm, subscriptionPlan: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">None</option>
                    {plans.filter((p) => p.isActive).map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccessControlPage;
