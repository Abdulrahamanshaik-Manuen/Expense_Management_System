import Vendor from '../../models/Vendor.js';
import PurchaseEntry from '../../models/PurchaseEntry.js';
import PurchaseOrder from '../../models/PurchaseOrder.js';
import SupplierLedger from '../../models/SupplierLedger.js';
import Expense from '../../models/Expense.js';
import { computeVendorDetailsSummary } from '../../utils/calculations.js';

const CERT_FILE_FIELD_MAP = {
  gstCertificate: 'gstCertificateUrl',
  panCard: 'panCardUrl',
  incorporationProof: 'incorporationProofUrl',
  msmeCertificate: 'msmeCertificateUrl',
};

const extractCertificationUrls = (files = {}) => {
  const result = {};
  Object.entries(CERT_FILE_FIELD_MAP).forEach(([inputField, schemaField]) => {
    const file = files?.[inputField]?.[0];
    if (file) {
      result[schemaField] = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
    }
  });
  return result;
};

const trimString = (val) => (typeof val === 'string' ? val.trim() : '');

const parseAddressBlock = (raw) => {
  if (!raw) return null;
  let obj = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (typeof obj !== 'object' || Array.isArray(obj)) return null;
  return {
    attention: trimString(obj.attention),
    addressLine1: trimString(obj.addressLine1),
    addressLine2: trimString(obj.addressLine2),
    city: trimString(obj.city),
    state: trimString(obj.state),
    country: trimString(obj.country),
    pincode: trimString(obj.pincode),
    phone: trimString(obj.phone),
  };
};

const parseBooleanFlag = (val) => val === true || val === 'true' || val === '1';

const resolveVendorAddresses = (body = {}, existingVendor = null) => {
  const parsedBilling = parseAddressBlock(body.billingAddress);
  const parsedShipping = parseAddressBlock(body.shippingAddress);
  const sameAsBilling = body.shippingSameAsBilling !== undefined
    ? parseBooleanFlag(body.shippingSameAsBilling)
    : Boolean(existingVendor?.shippingSameAsBilling);

  const fallbackBilling = {
    attention: trimString(existingVendor?.billingAddress?.attention),
    addressLine1: trimString(body.address !== undefined ? body.address : (existingVendor?.billingAddress?.addressLine1 || existingVendor?.address)),
    addressLine2: trimString(existingVendor?.billingAddress?.addressLine2),
    city: trimString(body.city !== undefined ? body.city : (existingVendor?.billingAddress?.city || existingVendor?.city)),
    state: trimString(body.state !== undefined ? body.state : (existingVendor?.billingAddress?.state || existingVendor?.state)),
    country: trimString(body.country !== undefined ? body.country : (existingVendor?.billingAddress?.country || existingVendor?.country)),
    pincode: trimString(body.pincode !== undefined ? body.pincode : (existingVendor?.billingAddress?.pincode || existingVendor?.pincode)),
    phone: trimString(existingVendor?.billingAddress?.phone || body.phone || existingVendor?.phone),
  };

  const billingAddress = parsedBilling || fallbackBilling;
  const formattedStreet = [billingAddress.addressLine1, billingAddress.addressLine2].filter(Boolean).join(', ');
  const shippingAddress = sameAsBilling
    ? { ...billingAddress }
    : (parsedShipping || existingVendor?.shippingAddress || {});

  return {
    billingAddress,
    shippingSameAsBilling: sameAsBilling,
    shippingAddress,
    address: trimString(body.address) || formattedStreet,
    country: trimString(body.country) || billingAddress.country,
    state: trimString(body.state) || billingAddress.state,
    city: trimString(body.city) || billingAddress.city,
    pincode: trimString(body.pincode) || billingAddress.pincode,
  };
};

// @desc    Register a new vendor
// @route   POST /api/vendors
// @access  Private (Admin Only)
export const createVendor = async (req, res) => {
  try {
    const {
      name,
      category,
      contactPerson,
      email,
      phone,
      gstNumber,
      paymentTerms,
      bankName,
      accountNumber,
      ifscCode,
      accountHolderName,
    } = req.body;

    const vendorExists = await Vendor.findOne({ name });
    if (vendorExists) {
      return res.status(400).json({ message: 'Vendor with this name already exists' });
    }

    const certifications = extractCertificationUrls(req.files);
    const resolvedAddresses = resolveVendorAddresses(req.body);

    const vendor = new Vendor({
      name,
      category: trimString(category),
      contactPerson,
      email,
      phone,
      address: resolvedAddresses.address,
      country: resolvedAddresses.country,
      state: resolvedAddresses.state,
      city: resolvedAddresses.city,
      pincode: resolvedAddresses.pincode,
      billingAddress: resolvedAddresses.billingAddress,
      shippingSameAsBilling: resolvedAddresses.shippingSameAsBilling,
      shippingAddress: resolvedAddresses.shippingAddress,
      gstNumber,
      paymentTerms,
      bankName,
      accountNumber,
      ifscCode,
      accountHolderName,
      ...certifications,
    });

    const createdVendor = await vendor.save();
    res.status(201).json(createdVendor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all vendors
// @route   GET /api/vendors
// @access  Private
export const getVendors = async (req, res) => {
  try {
    const vendors = await Vendor.find({});
    res.json(vendors);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get vendor by ID
// @route   GET /api/vendors/:id
// @access  Private
export const getVendorById = async (req, res) => {
  try {
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }
    res.json(vendor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get full vendor details and all related transactions/ledger
// @route   GET /api/vendors/:id/details
// @access  Private
export const getVendorDetails = async (req, res) => {
  try {
    const { companyId = '' } = req.query;
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    const [purchaseEntries, purchaseOrders, supplierLedger, expenses] = await Promise.all([
      PurchaseEntry.find({ vendor: vendor._id })
        .populate('poRef', 'poNumber')
        .populate('companyId')
        .sort({ purchaseDate: -1, createdAt: -1 }),
      PurchaseOrder.find({ vendor: vendor._id })
        .populate('companyId')
        .sort({ createdAt: -1 }),
      SupplierLedger.find({ vendor: vendor._id })
        .populate('purchaseEntry', 'purchaseVoucherNumber invoiceNumber totalAmount amountPaid paymentStatus')
        .sort({ date: 1, createdAt: 1 }),
      Expense.find({})
        .populate('category', 'name')
        .populate('companyId')
        .sort({ date: -1, createdAt: -1 }),
    ]);

    res.json(
      computeVendorDetailsSummary({
        vendor,
        purchaseEntries,
        purchaseOrders,
        supplierLedger,
        expenses,
        companyId,
      })
    );
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a vendor
// @route   PUT /api/vendors/:id
// @access  Private (Admin Only)
export const updateVendor = async (req, res) => {
  try {
    const {
      name,
      category,
      contactPerson,
      email,
      phone,
      address,
      country,
      state,
      city,
      pincode,
      gstNumber,
      paymentTerms,
      bankName,
      accountNumber,
      ifscCode,
      accountHolderName,
    } = req.body;

    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    vendor.name = name || vendor.name;
    if (category !== undefined) vendor.category = trimString(category);
    vendor.contactPerson = contactPerson || vendor.contactPerson;
    vendor.email = email || vendor.email;
    vendor.phone = phone || vendor.phone;

    const resolvedAddresses = resolveVendorAddresses(req.body, vendor);
    vendor.address = resolvedAddresses.address || vendor.address;
    vendor.country = resolvedAddresses.country;
    vendor.state = resolvedAddresses.state;
    vendor.city = resolvedAddresses.city;
    vendor.pincode = resolvedAddresses.pincode;
    vendor.billingAddress = resolvedAddresses.billingAddress;
    vendor.shippingSameAsBilling = resolvedAddresses.shippingSameAsBilling;
    vendor.shippingAddress = resolvedAddresses.shippingAddress;

    vendor.gstNumber = gstNumber || vendor.gstNumber;
    vendor.paymentTerms = paymentTerms || vendor.paymentTerms;
    
    // Explicitly update bank account details if they are provided, otherwise keep existing values
    if (bankName !== undefined) vendor.bankName = bankName;
    if (accountNumber !== undefined) vendor.accountNumber = accountNumber;
    if (ifscCode !== undefined) vendor.ifscCode = ifscCode;
    if (accountHolderName !== undefined) vendor.accountHolderName = accountHolderName;

    Object.assign(vendor, extractCertificationUrls(req.files));

    const updatedVendor = await vendor.save();
    res.json(updatedVendor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a vendor
// @route   DELETE /api/vendors/:id
// @access  Private (Admin Only)
export const deleteVendor = async (req, res) => {
  try {
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    await vendor.deleteOne();
    res.json({ message: 'Vendor removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
