import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import {
  ROLES,
  createFullPermissions,
  normalizePermissions,
} from './permissions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ENV_PATH = path.resolve(__dirname, '../../.env');

const hasAnyConfiguredPermissionKey = (permissions) => {
  if (!permissions || typeof permissions !== 'object' || Array.isArray(permissions)) {
    return false;
  }
  return Object.keys(permissions).length > 0;
};

/**
 * Compute migrated permissions for an existing user without removing any existing
 * explicit permissions.
 *
 * - Legacy pre-RBAC Admin users with missing/empty permissions receive full
 *   permissions so existing workflows keep operating safely.
 * - Admin users with an existing permission map preserve every explicit boolean
 *   while filling newly introduced missing keys with `false` (fail-closed).
 */
export function computeMigratedUserPermissions(user) {
  if (!user) {
    return { changed: false, reason: 'missing_user', permissions: null };
  }

  if (user.role === ROLES.SUPER_ADMIN) {
    const full = createFullPermissions();
    const currentNormalized = normalizePermissions(user.permissions, false);
    const changed = JSON.stringify(user.permissions) !== JSON.stringify(full) ||
      JSON.stringify(currentNormalized) !== JSON.stringify(full);
    return {
      changed,
      reason: 'super_admin_full_access',
      permissions: full,
    };
  }

  if (!hasAnyConfiguredPermissionKey(user.permissions)) {
    return {
      changed: true,
      reason: 'legacy_admin_preserved_full',
      permissions: createFullPermissions(),
    };
  }

  // Preserve all existing explicit keys; default only missing new keys to false
  const normalized = normalizePermissions(user.permissions, false);
  const changed = JSON.stringify(user.permissions) !== JSON.stringify(normalized);
  return {
    changed,
    reason: changed ? 'filled_missing_keys_fail_closed' : 'already_up_to_date',
    permissions: normalized,
  };
}

export async function migrateExistingAdminPermissions({ UserModel = User } = {}) {
  const users = await UserModel.find({});
  const summary = {
    totalScanned: users.length,
    updatedLegacyAdmins: 0,
    updatedPartialAdmins: 0,
    updatedSuperAdmins: 0,
    unchanged: 0,
  };

  for (const user of users) {
    const result = computeMigratedUserPermissions(user);
    if (!result.changed) {
      summary.unchanged += 1;
      continue;
    }

    user.permissions = result.permissions;
    await user.save({ validateBeforeSave: false });

    if (result.reason === 'legacy_admin_preserved_full') {
      summary.updatedLegacyAdmins += 1;
    } else if (result.reason === 'super_admin_full_access') {
      summary.updatedSuperAdmins += 1;
    } else {
      summary.updatedPartialAdmins += 1;
    }
  }

  return summary;
}

const isExecutedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isExecutedDirectly) {
  dotenv.config({ path: ENV_PATH, override: true });

  connectDB()
    .then(async () => {
      if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB connection is not active.');
      }
      const summary = await migrateExistingAdminPermissions();
      console.log('Admin permissions migration complete:', JSON.stringify(summary));
      await mongoose.connection.close();
    })
    .catch(async (err) => {
      console.error('Admin permissions migration failed:', err.message);
      await mongoose.connection.close().catch(() => {});
      process.exit(1);
    });
}
