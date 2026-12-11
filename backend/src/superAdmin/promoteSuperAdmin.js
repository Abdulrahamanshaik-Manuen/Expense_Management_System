import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import { ROLES, createFullPermissions } from './permissions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ENV_PATH = path.resolve(__dirname, '../../.env');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const escapeRegex = (val) => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Promote an explicit, active user account to initial Super Admin via CLI.
 * Enforces strict safety checks to prevent accidental or unauthorized promotion.
 */
export async function promoteUserToSuperAdmin({
  email,
  UserModel = User,
  connection = mongoose.connection,
} = {}) {
  const normalizedEmail = typeof email === 'string' ? email.trim() : '';
  if (!normalizedEmail) {
    throw new Error(
      'An explicit target email argument is required. Usage: node src/superAdmin/promoteSuperAdmin.js <email>'
    );
  }
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new Error(`Invalid email format: "${normalizedEmail}"`);
  }

  if (!connection || connection.readyState !== 1) {
    throw new Error('Database connection is not active. Aborting Super Admin promotion.');
  }

  const existingSuperAdmin = await UserModel.findOne({ role: ROLES.SUPER_ADMIN }).select('email');
  if (existingSuperAdmin) {
    throw new Error(
      `A Super Admin (${existingSuperAdmin.email}) already exists. Manage additional roles through the authenticated Super Admin panel.`
    );
  }

  const targetUser = await UserModel.findOne({
    email: new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i'),
  });
  if (!targetUser) {
    throw new Error(`Target user not found for email: ${normalizedEmail}`);
  }

  if (!targetUser.isActive) {
    throw new Error(
      `Target user "${targetUser.email}" is deactivated and will not be automatically reactivated. Enable the account first.`
    );
  }

  if (targetUser.role === ROLES.SUPER_ADMIN) {
    throw new Error(`Target user "${targetUser.email}" is already a Super Admin.`);
  }

  targetUser.role = ROLES.SUPER_ADMIN;
  targetUser.permissions = createFullPermissions();
  targetUser.permissionsUpdatedBy = targetUser._id;
  targetUser.permissionsUpdatedAt = new Date();
  await targetUser.save();

  return targetUser;
}

const isExecutedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isExecutedDirectly) {
  if (fs.existsSync(ENV_PATH)) {
    dotenv.config({ path: ENV_PATH, override: true });
  }

  const cliEmail = process.argv[2];

  (async () => {
    try {
      // Validate CLI argument before opening a database connection
      if (!cliEmail || !EMAIL_REGEX.test(cliEmail.trim())) {
        throw new Error(
          'Explicit valid email argument is required. Usage: node src/superAdmin/promoteSuperAdmin.js <user-email>'
        );
      }

      await connectDB();
      const promoted = await promoteUserToSuperAdmin({ email: cliEmail });
      console.log(
        `Successfully promoted ${promoted.email} (${promoted.name}) to ${ROLES.SUPER_ADMIN} in database "${mongoose.connection.name}".`
      );
      await mongoose.connection.close();
    } catch (err) {
      console.error('Failed to promote Super Admin:', err.message);
      await mongoose.connection.close().catch(() => { });
      process.exit(1);
    }
  })();
}


