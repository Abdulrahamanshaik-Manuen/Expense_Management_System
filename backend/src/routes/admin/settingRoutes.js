import express from 'express';
import asyncHandler from 'express-async-handler';
import CompanySetting from '../../models/CompanySetting.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';
import { upload } from '../../middlewares/uploadMiddleware.js';
import { ROLES } from '../../superAdmin/permissions.js';

const router = express.Router();

// @desc    Get all company invoice setting profiles
// @route   GET /api/settings
// @access  Private
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const query =
      req.user.role !== ROLES.SUPER_ADMIN &&
      Array.isArray(req.user.allowedCompanies) &&
      req.user.allowedCompanies.length > 0
        ? { _id: { $in: req.user.allowedCompanies } }
        : {};
    const settingsList = await CompanySetting.find(query).sort({ createdAt: -1 });
    res.json(settingsList);
  })
);

// @desc    Create a new company setting profile (includes logo uploads)
// @route   POST /api/settings
// @access  Private
router.post(
  '/',
  protect,
  authorizePermission('company', 'create'),
  upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'logoSquare', maxCount: 1 }
  ]),
  asyncHandler(async (req, res) => {
    const {
      companyName,
      prefix,
      address,
      mobile,
      phone,
      gstNumber,
      accountHolderName,
      bankName,
      accountNumber,
      ifscCode,
      defaultHsnCode,
      noteText,
      currency,
    } = req.body;

    const normalizedPrefix = typeof prefix === 'string' ? prefix.trim().toUpperCase() : '';
    if (!normalizedPrefix) {
      res.status(400);
      throw new Error('Company prefix is required.');
    }

    const settings = new CompanySetting({
      companyName,
      prefix: normalizedPrefix,
      address,
      mobile,
      phone,
      gstNumber,
      accountHolderName,
      bankName,
      accountNumber,
      ifscCode,
      ...(defaultHsnCode ? { defaultHsnCode } : {}),
      ...(noteText ? { noteText } : {}),
      ...(currency ? { currency } : {}),
    });

    if (req.files) {
      if (req.files['logo'] && req.files['logo'][0]) {
        const base64Data = req.files['logo'][0].buffer.toString('base64');
        settings.logoUrl = `data:${req.files['logo'][0].mimetype};base64,${base64Data}`;
      }
      if (req.files['logoSquare'] && req.files['logoSquare'][0]) {
        const base64Data = req.files['logoSquare'][0].buffer.toString('base64');
        settings.logoSquareUrl = `data:${req.files['logoSquare'][0].mimetype};base64,${base64Data}`;
      }
    }

    const createdSettings = await settings.save();
    res.status(201).json(createdSettings);
  })
);

// @desc    Update a specific company setting profile (includes logo uploads)
// @route   PUT /api/settings/:id
// @access  Private
router.put(
  '/:id',
  protect,
  authorizePermission('company', 'edit'),
  upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'logoSquare', maxCount: 1 }
  ]),
  asyncHandler(async (req, res) => {
    const settings = await CompanySetting.findById(req.params.id);
    if (!settings) {
      res.status(404);
      throw new Error('Company setting profile not found');
    }

    const {
      companyName,
      prefix,
      address,
      mobile,
      phone,
      gstNumber,
      accountHolderName,
      bankName,
      accountNumber,
      ifscCode,
      defaultHsnCode,
      noteText,
      currency,
    } = req.body;

    if (companyName !== undefined) settings.companyName = companyName;
    if (prefix !== undefined) {
      const normalizedPrefix = typeof prefix === 'string' ? prefix.trim().toUpperCase() : '';
      if (!normalizedPrefix) {
        res.status(400);
        throw new Error('Company prefix is required.');
      }
      settings.prefix = normalizedPrefix;
    }
    if (!settings.prefix || !settings.prefix.trim()) {
      res.status(400);
      throw new Error('Company prefix is required.');
    }
    if (address !== undefined) settings.address = address;
    if (mobile !== undefined) settings.mobile = mobile;
    if (phone !== undefined) settings.phone = phone;
    if (gstNumber !== undefined) settings.gstNumber = gstNumber;
    if (accountHolderName !== undefined) settings.accountHolderName = accountHolderName;
    if (bankName !== undefined) settings.bankName = bankName;
    if (accountNumber !== undefined) settings.accountNumber = accountNumber;
    if (ifscCode !== undefined) settings.ifscCode = ifscCode;
    if (defaultHsnCode !== undefined) settings.defaultHsnCode = defaultHsnCode;
    if (noteText !== undefined) settings.noteText = noteText;
    if (currency !== undefined) settings.currency = currency;

    if (req.files) {
      if (req.files['logo'] && req.files['logo'][0]) {
        const base64Data = req.files['logo'][0].buffer.toString('base64');
        settings.logoUrl = `data:${req.files['logo'][0].mimetype};base64,${base64Data}`;
      }
      if (req.files['logoSquare'] && req.files['logoSquare'][0]) {
        const base64Data = req.files['logoSquare'][0].buffer.toString('base64');
        settings.logoSquareUrl = `data:${req.files['logoSquare'][0].mimetype};base64,${base64Data}`;
      }
    }

    const updatedSettings = await settings.save();
    res.json(updatedSettings);
  })
);

// @desc    Delete a specific company setting profile
// @route   DELETE /api/settings/:id
// @access  Private
router.delete(
  '/:id',
  protect,
  authorizePermission('company', 'delete'),
  asyncHandler(async (req, res) => {
    const settings = await CompanySetting.findById(req.params.id);
    if (!settings) {
      res.status(404);
      throw new Error('Company setting profile not found');
    }

    const totalProfiles = await CompanySetting.countDocuments();
    if (totalProfiles <= 1) {
      res.status(400);
      throw new Error('Cannot delete the last remaining company profile. The system requires at least one profile.');
    }

    await settings.deleteOne();
    res.json({ message: 'Company profile removed successfully' });
  })
);

export default router;
