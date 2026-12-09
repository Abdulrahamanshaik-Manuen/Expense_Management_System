export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
};

export const PERMISSION_MODULES = [
  { key: 'dashboard', label: 'Dashboard', actions: ['view'] },
  { key: 'expenses', label: 'Expenses & Categories', actions: ['view', 'create', 'edit', 'delete', 'approve'] },
  { key: 'purchases', label: 'Purchases & Bills', actions: ['view', 'create', 'edit', 'delete', 'pay'] },
  { key: 'vendors', label: 'Vendors & Ledger', actions: ['view', 'create', 'edit', 'delete'] },
  { key: 'purchaseOrders', label: 'Purchase Orders', actions: ['view', 'create', 'edit', 'delete', 'approve'] },
  { key: 'purchaseRequests', label: 'Purchase Requests', actions: ['view', 'create', 'edit', 'delete', 'approve'] },
  { key: 'sales', label: 'Sales Invoices & Products', actions: ['view', 'create', 'edit', 'delete', 'pay'] },
  { key: 'quotations', label: 'Quotations', actions: ['view', 'create', 'edit', 'delete'] },
  { key: 'reports', label: 'Reports & Financials', actions: ['view'] },
  { key: 'analytics', label: 'Analytics', actions: ['view'] },
  { key: 'company', label: 'Company Settings', actions: ['view', 'create', 'edit', 'delete'] },
];

export const ACTION_LABELS = {
  view: 'View',
  create: 'Create',
  edit: 'Edit',
  delete: 'Delete',
  approve: 'Approve',
  pay: 'Record Pay',
};

export function buildPermissionMatrix(defaultValue = false) {
  const matrix = {};
  for (const mod of PERMISSION_MODULES) {
    matrix[mod.key] = {};
    for (const action of mod.actions) {
      matrix[mod.key][action] = Boolean(defaultValue);
    }
  }
  return matrix;
}

export function normalizePermissions(rawPermissions, fallbackValue = false) {
  const source = rawPermissions && typeof rawPermissions === 'object' ? rawPermissions : {};
  const normalized = {};
  for (const mod of PERMISSION_MODULES) {
    const modSource = source[mod.key] && typeof source[mod.key] === 'object' ? source[mod.key] : {};
    normalized[mod.key] = {};
    for (const action of mod.actions) {
      normalized[mod.key][action] =
        typeof modSource[action] === 'boolean' ? modSource[action] : Boolean(fallbackValue);
    }
  }
  return normalized;
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  if (!user) return;
  const existing = getStoredUser() || {};
  const merged = {
    ...existing,
    ...user,
    token: user.token || existing.token,
  };
  localStorage.setItem('user', JSON.stringify(merged));
  window.dispatchEvent(new Event('user-updated'));
}

export function isSuperAdmin(user) {
  return user?.role === ROLES.SUPER_ADMIN;
}

export function hasPermission(user, moduleKey, action) {
  if (!user) return false;
  if (user.isActive === false) return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;
  const effective = normalizePermissions(user.permissions, false);
  return Boolean(effective[moduleKey]?.[action]);
}

export function hasModuleAccess(user, moduleKey) {
  return hasPermission(user, moduleKey, 'view');
}

export function hasAnyModuleAccess(user, moduleKeys = []) {
  if (!user) return false;
  if (user.isActive === false) return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;
  return moduleKeys.some((key) => hasModuleAccess(user, key));
}

export async function syncCurrentUserProfile(API) {
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const res = await API.get('/auth/profile');
    if (res.data) {
      setStoredUser(res.data);
      return res.data;
    }
  } catch {
    // Response interceptor handles 401 expiry
  }
  return getStoredUser();
}
