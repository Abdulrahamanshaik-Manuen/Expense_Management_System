export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
};

export const PERMISSION_MODULES = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    actions: ['view'],
  },
  {
    key: 'expenses',
    label: 'Expenses & Categories',
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'purchases',
    label: 'Purchases & Bills',
    actions: ['view', 'create', 'edit', 'delete', 'pay'],
  },
  {
    key: 'vendors',
    label: 'Vendors & Ledger',
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'purchaseOrders',
    label: 'Purchase Orders',
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'purchaseRequests',
    label: 'Purchase Requests',
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'sales',
    label: 'Sales Invoices & Products',
    actions: ['view', 'create', 'edit', 'delete', 'pay'],
  },
  {
    key: 'quotations',
    label: 'Quotations',
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'reports',
    label: 'Reports & Financials',
    actions: ['view'],
  },
  {
    key: 'analytics',
    label: 'Analytics',
    actions: ['view'],
  },
  {
    key: 'company',
    label: 'Company Settings',
    actions: ['view', 'create', 'edit', 'delete'],
  },
];

/**
 * Build a complete permission matrix where every module/action has a boolean flag.
 */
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

export function createFullPermissions() {
  return buildPermissionMatrix(true);
}

/**
 * New Admin accounts fail closed by default until explicitly granted access.
 */
export function createDefaultAdminPermissions() {
  return buildPermissionMatrix(false);
}

/**
 * Normalize raw permission objects so missing modules/actions default to DENY (false).
 */
export function normalizePermissions(rawPermissions, fallbackValue = false) {
  const normalized = {};
  const source = rawPermissions && typeof rawPermissions === 'object' ? rawPermissions : {};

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

export function resolveEffectivePermissions(user) {
  if (!user) return buildPermissionMatrix(false);
  if (user.role === ROLES.SUPER_ADMIN) {
    return buildPermissionMatrix(true);
  }
  return normalizePermissions(user.permissions, false);
}

export function hasUserPermission(user, moduleKey, action) {
  if (!user || !user.isActive) return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;
  const effective = resolveEffectivePermissions(user);
  return Boolean(effective[moduleKey]?.[action]);
}
