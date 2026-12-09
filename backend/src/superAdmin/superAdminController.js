import User from '../models/User.js';
import {
  ROLES,
  PERMISSION_MODULES,
  buildPermissionMatrix,
  createFullPermissions,
  createDefaultAdminPermissions,
  normalizePermissions,
  resolveEffectivePermissions,
} from './permissions.js';

const formatManagedUser = (userDoc) => {
  const plain = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete plain.password;
  delete plain.resetPasswordToken;
  delete plain.resetPasswordExpire;

  return {
    ...plain,
    permissions: resolveEffectivePermissions(plain),
  };
};

const fetchAndFormatUser = async (userId) => {
  const populated = await User.findById(userId)
    .select('-password -resetPasswordToken -resetPasswordExpire')
    .populate('allowedCompanies', 'companyName prefix')
    .populate('permissionsUpdatedBy', 'name email');

  return populated ? formatManagedUser(populated) : null;
};

// @desc    Get available modules, actions, and preset permission templates
// @route   GET /api/super-admin/catalog
// @access  Private (Super Admin)
export const getPermissionCatalog = async (req, res) => {
  const viewOnly = buildPermissionMatrix(false);
  for (const mod of PERMISSION_MODULES) {
    if (mod.actions.includes('view')) {
      viewOnly[mod.key].view = true;
    }
  }

  const accountsOnly = buildPermissionMatrix(false);
  for (const key of ['dashboard', 'expenses', 'purchases', 'vendors', 'sales', 'reports', 'analytics']) {
    const modDef = PERMISSION_MODULES.find((m) => m.key === key);
    if (!modDef) continue;
    for (const action of modDef.actions) {
      accountsOnly[key][action] = action !== 'delete';
    }
  }

  res.json({
    modules: PERMISSION_MODULES,
    presets: {
      fullAccess: createFullPermissions(),
      viewOnly,
      accountsOnly,
      revokeAll: buildPermissionMatrix(false),
    },
  });
};

// @desc    Get all admin users for access-control management
// @route   GET /api/super-admin/users
// @access  Private (Super Admin)
export const getManagedUsers = async (req, res) => {
  try {
    const users = await User.find({ role: ROLES.ADMIN })
      .select('-password -resetPasswordToken -resetPasswordExpire')
      .populate('allowedCompanies', 'companyName prefix')
      .populate('permissionsUpdatedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(users.map(formatManagedUser));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a new Admin user with explicit access controls
// @route   POST /api/super-admin/users
// @access  Private (Super Admin)
export const createManagedUser = async (req, res) => {
  try {
    const { name, email, password, role, permissions, allowedCompanies = [] } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }
    if (role && role !== ROLES.ADMIN) {
      return res.status(403).json({ message: 'Only Admin accounts can be created from Access Control.' });
    }

    const existing = await User.findOne({ email: email.trim().toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: 'A user with this email already exists.' });
    }

    // Fail-closed: Admin accounts receive ONLY explicitly selected permissions
    const normalizedPermissions = normalizePermissions(permissions, false);

    const created = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: ROLES.ADMIN,
      permissions: normalizedPermissions,
      allowedCompanies: Array.isArray(allowedCompanies) ? allowedCompanies : [],
      permissionsUpdatedBy: req.user._id,
      permissionsUpdatedAt: new Date(),
    });

    res.status(201).json(await fetchAndFormatUser(created._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update module/action permissions & company access for an Admin user
// @route   PUT /api/super-admin/users/:id/permissions
// @access  Private (Super Admin)
export const updateAdminPermissions = async (req, res) => {
  try {
    const { permissions, allowedCompanies } = req.body;
    const targetUser = await User.findById(req.params.id);

    if (!targetUser) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (targetUser.role === ROLES.SUPER_ADMIN) {
      return res.status(400).json({
        message: 'Super Admin accounts always have full access. Demote to Admin first to restrict permissions.',
      });
    }

    if (permissions !== undefined) {
      targetUser.permissions = normalizePermissions(permissions, false);
    }
    if (allowedCompanies !== undefined) {
      targetUser.allowedCompanies = Array.isArray(allowedCompanies) ? allowedCompanies : [];
    }
    targetUser.permissionsUpdatedBy = req.user._id;
    targetUser.permissionsUpdatedAt = new Date();

    await targetUser.save();
    res.json(await fetchAndFormatUser(targetUser._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Activate or deactivate an Admin account
// @route   PUT /api/super-admin/users/:id/status
// @access  Private (Super Admin)
export const updateUserStatus = async (req, res) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive boolean value is required.' });
    }

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (targetUser.role === ROLES.SUPER_ADMIN) {
      return res.status(403).json({ message: 'Super Admin accounts cannot be modified from here.' });
    }

    targetUser.isActive = isActive;
    await targetUser.save();
    res.json(await fetchAndFormatUser(targetUser._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
