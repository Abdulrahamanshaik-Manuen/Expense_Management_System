import User from '../models/User.js';
import SubscriptionPlan from './SubscriptionPlan.js';
import SubscriptionPayment from './SubscriptionPayment.js';
import {
  ROLES,
  PERMISSION_MODULES,
  buildPermissionMatrix,
  createFullPermissions,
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
    .populate('permissionsUpdatedBy', 'name email')
    .populate('subscriptionPlan', 'name code price billingCycle durationDays maxCompanies');

  return populated ? formatManagedUser(populated) : null;
};

const generateReceiptNumber = async () => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `SUB-${dateStr}-`;
  const count = await SubscriptionPayment.countDocuments({
    receiptNumber: new RegExp(`^${prefix}`),
  });

  let nextNum = count + 1;
  const lastPayment = await SubscriptionPayment.findOne({
    receiptNumber: new RegExp(`^${prefix}`),
  }).sort({ receiptNumber: -1 });

  if (lastPayment?.receiptNumber) {
    const match = lastPayment.receiptNumber.match(/\d+$/);
    if (match) {
      const serial = parseInt(match[0], 10);
      if (!isNaN(serial) && serial >= nextNum) {
        nextNum = serial + 1;
      }
    }
  }

  return `${prefix}${String(nextNum).padStart(3, '0')}`;
};

// ============================================================================
// ADMINS & PERMISSIONS
// ============================================================================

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

export const getManagedUsers = async (req, res) => {
  try {
    const users = await User.find({ role: ROLES.ADMIN })
      .select('-password -resetPasswordToken -resetPasswordExpire')
      .populate('allowedCompanies', 'companyName prefix')
      .populate('permissionsUpdatedBy', 'name email')
      .populate('subscriptionPlan', 'name code price billingCycle durationDays maxCompanies')
      .sort({ createdAt: -1 });

    res.json(users.map(formatManagedUser));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createManagedUser = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      permissions,
      allowedCompanies = [],
      subscriptionPlan = null,
      subscriptionStatus = 'None',
    } = req.body;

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

    let subStart;
    let subEnd;
    let resolvedStatus = subscriptionStatus;
    if (subscriptionPlan) {
      const planDoc = await SubscriptionPlan.findById(subscriptionPlan);
      if (!planDoc) {
        return res.status(404).json({ message: 'Selected subscription plan not found.' });
      }
      subStart = new Date();
      subEnd = new Date(subStart.getTime() + planDoc.durationDays * 86400000);
      if (resolvedStatus === 'None') resolvedStatus = 'Active';
    }

    const normalizedPermissions = normalizePermissions(permissions, false);

    const created = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: ROLES.ADMIN,
      permissions: normalizedPermissions,
      allowedCompanies: Array.isArray(allowedCompanies) ? allowedCompanies : [],
      subscriptionPlan: subscriptionPlan || null,
      subscriptionStatus: resolvedStatus || 'None',
      ...(subStart ? { subscriptionStartDate: subStart } : {}),
      ...(subEnd ? { subscriptionEndDate: subEnd } : {}),
      permissionsUpdatedBy: req.user._id,
      permissionsUpdatedAt: new Date(),
    });

    res.status(201).json(await fetchAndFormatUser(created._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateAdminPermissions = async (req, res) => {
  try {
    const { permissions, allowedCompanies, subscriptionPlan, subscriptionStatus } = req.body;
    const targetUser = await User.findById(req.params.id);

    if (!targetUser) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (targetUser.role === ROLES.SUPER_ADMIN) {
      return res.status(403).json({ message: 'Super Admin accounts cannot be modified from here.' });
    }

    if (permissions !== undefined) {
      targetUser.permissions = normalizePermissions(permissions, false);
    }
    if (allowedCompanies !== undefined) {
      targetUser.allowedCompanies = Array.isArray(allowedCompanies) ? allowedCompanies : [];
    }
    if (subscriptionPlan !== undefined) {
      if (!subscriptionPlan) {
        targetUser.subscriptionPlan = null;
        targetUser.subscriptionStatus = 'None';
        targetUser.subscriptionStartDate = undefined;
        targetUser.subscriptionEndDate = undefined;
      } else {
        const planDoc = await SubscriptionPlan.findById(subscriptionPlan);
        if (!planDoc) {
          return res.status(404).json({ message: 'Subscription plan not found.' });
        }
        targetUser.subscriptionPlan = planDoc._id;
        const start = new Date();
        targetUser.subscriptionStartDate = start;
        targetUser.subscriptionEndDate = new Date(start.getTime() + planDoc.durationDays * 86400000);
        targetUser.subscriptionStatus = subscriptionStatus && subscriptionStatus !== 'None'
          ? subscriptionStatus
          : 'Active';
      }
    } else if (subscriptionStatus !== undefined) {
      targetUser.subscriptionStatus = subscriptionStatus;
    }

    targetUser.permissionsUpdatedBy = req.user._id;
    targetUser.permissionsUpdatedAt = new Date();

    await targetUser.save();
    res.json(await fetchAndFormatUser(targetUser._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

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

export const assignAdminSubscription = async (req, res) => {
  try {
    const { subscriptionPlan, subscriptionStatus = 'Active', startDate, endDate } = req.body;
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({ message: 'Admin user not found.' });
    }
    if (targetUser.role === ROLES.SUPER_ADMIN) {
      return res.status(403).json({ message: 'Cannot assign subscriptions to Super Admin.' });
    }

    if (!subscriptionPlan) {
      targetUser.subscriptionPlan = null;
      targetUser.subscriptionStatus = 'None';
      targetUser.subscriptionStartDate = undefined;
      targetUser.subscriptionEndDate = undefined;
    } else {
      const planDoc = await SubscriptionPlan.findById(subscriptionPlan);
      if (!planDoc) {
        return res.status(404).json({ message: 'Subscription plan not found.' });
      }
      const start = startDate ? new Date(startDate) : new Date();
      const end = endDate
        ? new Date(endDate)
        : new Date(start.getTime() + planDoc.durationDays * 86400000);

      targetUser.subscriptionPlan = planDoc._id;
      targetUser.subscriptionStatus = subscriptionStatus;
      targetUser.subscriptionStartDate = start;
      targetUser.subscriptionEndDate = end;
    }

    targetUser.permissionsUpdatedBy = req.user._id;
    targetUser.permissionsUpdatedAt = new Date();
    await targetUser.save();

    res.json(await fetchAndFormatUser(targetUser._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============================================================================
// SUBSCRIPTION MODELS
// ============================================================================

export const getSubscriptionPlans = async (req, res) => {
  try {
    const [plans, admins] = await Promise.all([
      SubscriptionPlan.find({}).sort({ price: 1, createdAt: -1 }),
      User.find({ role: ROLES.ADMIN, subscriptionPlan: { $ne: null } }).select('subscriptionPlan subscriptionStatus'),
    ]);

    const countByPlan = new Map();
    for (const admin of admins) {
      const pid = String(admin.subscriptionPlan);
      countByPlan.set(pid, (countByPlan.get(pid) || 0) + 1);
    }

    res.json(
      plans.map((p) => {
        const plain = p.toObject();
        plain.subscriberCount = countByPlan.get(String(p._id)) || 0;
        return plain;
      })
    );
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createSubscriptionPlan = async (req, res) => {
  try {
    const {
      name,
      code,
      description = '',
      price,
      billingCycle = 'Monthly',
      durationDays,
      maxCompanies = 1,
      features = [],
      isActive = true,
    } = req.body;

    if (!name?.trim() || !code?.trim() || price === undefined || price === '') {
      return res.status(400).json({ message: 'Plan name, code, and price are required.' });
    }

    const defaultDuration =
      billingCycle === 'Yearly' ? 365 : billingCycle === 'Quarterly' ? 90 : 30;
    const resolvedDuration = Number(durationDays || defaultDuration);

    const parsedFeatures = Array.isArray(features)
      ? features.map((f) => String(f).trim()).filter(Boolean)
      : String(features || '')
          .split(',')
          .map((f) => f.trim())
          .filter(Boolean);

    const created = await SubscriptionPlan.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description.trim(),
      price: Number(price),
      billingCycle,
      durationDays: resolvedDuration,
      maxCompanies: Number(maxCompanies || 1),
      features: parsedFeatures,
      isActive: Boolean(isActive),
      createdBy: req.user._id,
    });

    const plain = created.toObject();
    plain.subscriberCount = 0;
    res.status(201).json(plain);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'A subscription plan with this name or code already exists.' });
    }
    res.status(500).json({ message: error.message });
  }
};

export const updateSubscriptionPlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ message: 'Subscription plan not found.' });
    }

    const {
      name,
      code,
      description,
      price,
      billingCycle,
      durationDays,
      maxCompanies,
      features,
      isActive,
    } = req.body;

    if (name !== undefined) plan.name = name.trim();
    if (code !== undefined) plan.code = code.trim().toUpperCase();
    if (description !== undefined) plan.description = description.trim();
    if (price !== undefined) plan.price = Number(price);
    if (billingCycle !== undefined) plan.billingCycle = billingCycle;
    if (durationDays !== undefined) plan.durationDays = Number(durationDays);
    if (maxCompanies !== undefined) plan.maxCompanies = Number(maxCompanies);
    if (features !== undefined) {
      plan.features = Array.isArray(features)
        ? features.map((f) => String(f).trim()).filter(Boolean)
        : String(features || '')
            .split(',')
            .map((f) => f.trim())
            .filter(Boolean);
    }
    if (typeof isActive === 'boolean') plan.isActive = isActive;

    const updated = await plan.save();
    const subscriberCount = await User.countDocuments({
      role: ROLES.ADMIN,
      subscriptionPlan: updated._id,
    });
    const plain = updated.toObject();
    plain.subscriberCount = subscriberCount;
    res.json(plain);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Another subscription plan already uses that name or code.' });
    }
    res.status(500).json({ message: error.message });
  }
};

export const deleteSubscriptionPlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ message: 'Subscription plan not found.' });
    }

    const [assignedAdmins, linkedPayments] = await Promise.all([
      User.countDocuments({ subscriptionPlan: plan._id }),
      SubscriptionPayment.countDocuments({ plan: plan._id }),
    ]);

    if (assignedAdmins > 0 || linkedPayments > 0) {
      return res.status(400).json({
        message: 'Cannot delete a plan that is assigned to Admins or referenced by payment history. Deactivate it instead.',
      });
    }

    await plan.deleteOne();
    res.json({ message: 'Subscription plan deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============================================================================
// PAYMENTS (ADMIN SUBSCRIPTION BILLING)
// ============================================================================

export const getSubscriptionPayments = async (req, res) => {
  try {
    const { status = 'All', adminId = '' } = req.query;
    const query = {};
    if (status && status !== 'All') query.status = status;
    if (adminId) query.adminUser = adminId;

    const [payments, allPayments] = await Promise.all([
      SubscriptionPayment.find(query)
        .populate('adminUser', 'name email isActive subscriptionStatus')
        .populate('plan', 'name code billingCycle price durationDays')
        .populate('recordedBy', 'name email')
        .sort({ paymentDate: -1, createdAt: -1 }),
      SubscriptionPayment.find({}),
    ]);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let totalCollected = 0;
    let pendingAmount = 0;
    let thisMonthRevenue = 0;
    let paidCount = 0;
    let pendingCount = 0;

    for (const p of allPayments) {
      if (p.status === 'Paid') {
        totalCollected += p.amount || 0;
        paidCount += 1;
        if (new Date(p.paymentDate || p.createdAt) >= monthStart) {
          thisMonthRevenue += p.amount || 0;
        }
      } else if (p.status === 'Pending') {
        pendingAmount += p.amount || 0;
        pendingCount += 1;
      }
    }

    res.json({
      payments,
      summary: {
        totalCollected,
        pendingAmount,
        thisMonthRevenue,
        paidCount,
        pendingCount,
        totalCount: allPayments.length,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createSubscriptionPayment = async (req, res) => {
  try {
    const {
      adminUserId,
      planId,
      amount,
      paymentDate,
      periodStart,
      periodEnd,
      paymentMode = 'UPI',
      referenceNumber = '',
      status = 'Paid',
      notes = '',
    } = req.body;

    if (!adminUserId || !planId) {
      return res.status(400).json({ message: 'Admin user and subscription plan are required.' });
    }

    const [adminDoc, planDoc] = await Promise.all([
      User.findById(adminUserId),
      SubscriptionPlan.findById(planId),
    ]);

    if (!adminDoc || adminDoc.role !== ROLES.ADMIN) {
      return res.status(404).json({ message: 'Target Admin account not found.' });
    }
    if (!planDoc) {
      return res.status(404).json({ message: 'Subscription plan not found.' });
    }

    const pDate = paymentDate ? new Date(paymentDate) : new Date();
    const pStart = periodStart ? new Date(periodStart) : pDate;
    const pEnd = periodEnd
      ? new Date(periodEnd)
      : new Date(pStart.getTime() + planDoc.durationDays * 86400000);

    const resolvedAmount = amount !== undefined && amount !== '' ? Number(amount) : planDoc.price;
    const receiptNumber = await generateReceiptNumber();

    const payment = await SubscriptionPayment.create({
      receiptNumber,
      adminUser: adminDoc._id,
      plan: planDoc._id,
      planSnapshot: {
        name: planDoc.name,
        code: planDoc.code,
        billingCycle: planDoc.billingCycle,
        price: planDoc.price,
      },
      amount: resolvedAmount,
      paymentDate: pDate,
      periodStart: pStart,
      periodEnd: pEnd,
      paymentMode,
      referenceNumber: referenceNumber.trim(),
      status,
      notes: notes.trim(),
      recordedBy: req.user._id,
    });

    if (status === 'Paid') {
      adminDoc.subscriptionPlan = planDoc._id;
      adminDoc.subscriptionStatus = 'Active';
      adminDoc.subscriptionStartDate = pStart;
      adminDoc.subscriptionEndDate = pEnd;
      await adminDoc.save();
    }

    const populated = await SubscriptionPayment.findById(payment._id)
      .populate('adminUser', 'name email isActive subscriptionStatus')
      .populate('plan', 'name code billingCycle price durationDays')
      .populate('recordedBy', 'name email');

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateSubscriptionPaymentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['Paid', 'Pending', 'Failed', 'Refunded'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: `Invalid status. Allowed: ${allowed.join(', ')}` });
    }

    const payment = await SubscriptionPayment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ message: 'Subscription payment not found.' });
    }

    payment.status = status;
    await payment.save();

    if (status === 'Paid') {
      await User.findByIdAndUpdate(payment.adminUser, {
        subscriptionPlan: payment.plan,
        subscriptionStatus: 'Active',
        subscriptionStartDate: payment.periodStart || payment.paymentDate,
        subscriptionEndDate: payment.periodEnd,
      });
    }

    const populated = await SubscriptionPayment.findById(payment._id)
      .populate('adminUser', 'name email isActive subscriptionStatus')
      .populate('plan', 'name code billingCycle price durationDays')
      .populate('recordedBy', 'name email');

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============================================================================
// SUPER ADMIN REPORTS
// ============================================================================

export const getSuperAdminReports = async (req, res) => {
  try {
    const { fromDate = '', toDate = '' } = req.query;
    const fromStart = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
    const toEnd = toDate ? new Date(`${toDate}T23:59:59`) : null;

    const [admins, plans, payments] = await Promise.all([
      User.find({ role: ROLES.ADMIN })
        .select('-password -resetPasswordToken -resetPasswordExpire')
        .populate('subscriptionPlan', 'name code price billingCycle'),
      SubscriptionPlan.find({}).sort({ price: 1 }),
      SubscriptionPayment.find({})
        .populate('adminUser', 'name email')
        .populate('plan', 'name code billingCycle'),
    ]);

    const filteredPayments = payments.filter((p) => {
      const dt = new Date(p.paymentDate || p.createdAt);
      if (fromStart && dt < fromStart) return false;
      if (toEnd && dt > toEnd) return false;
      return true;
    });

    let totalRevenue = 0;
    let pendingAmount = 0;
    let refundedAmount = 0;
    let paidReceipts = 0;

    const revenueByPlan = new Map();
    const paidByAdmin = new Map();
    const monthlyMap = new Map();

    for (const p of filteredPayments) {
      const amt = p.amount || 0;
      const planId = String(p.plan?._id || p.plan || '');
      const adminId = String(p.adminUser?._id || p.adminUser || '');

      if (p.status === 'Paid') {
        totalRevenue += amt;
        paidReceipts += 1;
        if (planId) revenueByPlan.set(planId, (revenueByPlan.get(planId) || 0) + amt);
        if (adminId) paidByAdmin.set(adminId, (paidByAdmin.get(adminId) || 0) + amt);

        const dt = new Date(p.paymentDate || p.createdAt);
        const monthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const existingMonth = monthlyMap.get(monthKey) || { month: monthKey, revenue: 0, count: 0 };
        existingMonth.revenue += amt;
        existingMonth.count += 1;
        monthlyMap.set(monthKey, existingMonth);
      } else if (p.status === 'Pending') {
        pendingAmount += amt;
      } else if (p.status === 'Refunded') {
        refundedAmount += amt;
      }
    }

    const planBreakdown = plans.map((plan) => {
      const pid = String(plan._id);
      const assigned = admins.filter((a) => String(a.subscriptionPlan?._id || a.subscriptionPlan || '') === pid);
      return {
        _id: plan._id,
        name: plan.name,
        code: plan.code,
        billingCycle: plan.billingCycle,
        price: plan.price,
        isActive: plan.isActive,
        subscriberCount: assigned.length,
        activeSubscribers: assigned.filter((a) => a.subscriptionStatus === 'Active').length,
        collectedRevenue: revenueByPlan.get(pid) || 0,
      };
    });

    const adminRows = admins.map((a) => {
      const effectivePerms = resolveEffectivePermissions(a);
      const enabledModulesCount = PERMISSION_MODULES.filter((m) => Boolean(effectivePerms[m.key]?.view)).length;
      return {
        _id: a._id,
        name: a.name,
        email: a.email,
        isActive: a.isActive,
        planName: a.subscriptionPlan?.name || 'None',
        planCode: a.subscriptionPlan?.code || '',
        subscriptionStatus: a.subscriptionStatus || 'None',
        subscriptionEndDate: a.subscriptionEndDate || null,
        totalPaid: paidByAdmin.get(String(a._id)) || 0,
        enabledModulesCount,
        totalModulesCount: PERMISSION_MODULES.length,
      };
    });

    const monthlyTrend = [...monthlyMap.values()].sort((a, b) => a.month.localeCompare(b.month));

    res.json({
      adminMetrics: {
        totalAdmins: admins.length,
        activeAdmins: admins.filter((a) => a.isActive).length,
        inactiveAdmins: admins.filter((a) => !a.isActive).length,
        subscribedAdmins: admins.filter((a) => a.subscriptionStatus === 'Active' || a.subscriptionStatus === 'Trial').length,
        expiredAdmins: admins.filter((a) => a.subscriptionStatus === 'Expired' || a.subscriptionStatus === 'Suspended').length,
      },
      revenueMetrics: {
        totalRevenue,
        pendingAmount,
        refundedAmount,
        paidReceipts,
        totalReceipts: filteredPayments.length,
      },
      planBreakdown,
      monthlyTrend,
      adminRows,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
