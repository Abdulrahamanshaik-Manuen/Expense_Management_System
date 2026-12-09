import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLES,
  PERMISSION_MODULES,
  buildPermissionMatrix,
  normalizePermissions,
  hasPermission,
  hasModuleAccess,
  hasAnyModuleAccess,
  isSuperAdmin,
} from '../src/superAdmin/permissions.js';

test('Frontend buildPermissionMatrix and normalizePermissions default missing permissions to false', () => {
  const emptyMatrix = buildPermissionMatrix();
  for (const mod of PERMISSION_MODULES) {
    for (const action of mod.actions) {
      assert.equal(emptyMatrix[mod.key][action], false);
    }
  }

  const normalizedMissing = normalizePermissions(undefined);
  assert.equal(normalizedMissing.dashboard.view, false);
  assert.equal(normalizedMissing.expenses.create, false);

  const normalizedPartial = normalizePermissions({ sales: { view: true } });
  assert.equal(normalizedPartial.sales.view, true);
  assert.equal(normalizedPartial.sales.create, false);
  assert.equal(normalizedPartial.purchases.view, false);
});

test('Frontend hasPermission and module helpers fail closed for Admin and allow Super Admin', () => {
  const uninitializedAdmin = { role: ROLES.ADMIN, isActive: true };
  assert.equal(hasPermission(uninitializedAdmin, 'expenses', 'view'), false);
  assert.equal(hasModuleAccess(uninitializedAdmin, 'dashboard'), false);
  assert.equal(hasAnyModuleAccess(uninitializedAdmin, ['purchases', 'vendors']), false);

  const scopedAdmin = {
    role: ROLES.ADMIN,
    isActive: true,
    permissions: { vendors: { view: true }, expenses: { view: true, create: true } },
  };
  assert.equal(hasModuleAccess(scopedAdmin, 'vendors'), true);
  assert.equal(hasAnyModuleAccess(scopedAdmin, ['purchases', 'vendors']), true);
  assert.equal(hasPermission(scopedAdmin, 'expenses', 'create'), true);
  assert.equal(hasPermission(scopedAdmin, 'expenses', 'delete'), false);

  const disabledAdmin = { ...scopedAdmin, isActive: false };
  assert.equal(hasModuleAccess(disabledAdmin, 'vendors'), false);

  const superAdmin = { role: ROLES.SUPER_ADMIN, isActive: true, permissions: {} };
  assert.equal(isSuperAdmin(superAdmin), true);
  assert.equal(hasPermission(superAdmin, 'company', 'delete'), true);
  assert.equal(hasAnyModuleAccess(superAdmin, ['purchases']), true);
});
