import Invoice from '../../models/Invoice.js';
import SaleInvoice from '../../models/SaleInvoice.js';
import CompanySetting from '../../models/CompanySetting.js';
import { generateInvoiceBuffer } from '../../utils/generateInvoice.js';
import { computeSaleInvoiceTotals, enrichSaleInvoice } from '../../utils/calculations.js';
import asyncHandler from 'express-async-handler';

// =============================================
// SALE INVOICE endpoints (used by Sales page)
// =============================================

// @desc    Create a new Sales Invoice
// @route   POST /api/invoices
// @access  Private (Manager/Admin)
export const createInvoice = asyncHandler(async (req, res) => {
  const {
    customer,
    customerName,
    customerCompany,
    customerPhone,
    customerEmail,
    customerAddress,
    customerGst,
    items,
    discountAmount,
    dueDate,
    amountPaid,
    companyId,
  } = req.body;

  if (!customerName || !customerEmail) {
    res.status(400);
    throw new Error('Customer name and email are required');
  }
  if (!items || items.length === 0) {
    res.status(400);
    throw new Error('Invoice must contain at least one item');
  }

  const computed = computeSaleInvoiceTotals({
    items,
    discountAmount,
    amountPaid,
  });

  // Generate invoice number dynamically from stored company prefix
  const currentYear = new Date().getFullYear();
  const companyPrefix = await CompanySetting.getRequiredPrefix(companyId);

  const prefix = `${companyPrefix}${currentYear}`;
  const count = await SaleInvoice.countDocuments({
    invoiceNumber: new RegExp(`^${prefix}`),
  });
  
  // Find highest serial number to avoid duplicate generation if previous invoices were deleted
  let nextNum = count + 1;
  const lastInvoice = await SaleInvoice.findOne({
    invoiceNumber: new RegExp(`^${prefix}`),
  }).sort({ invoiceNumber: -1 });

  if (lastInvoice && lastInvoice.invoiceNumber) {
    const match = lastInvoice.invoiceNumber.match(/\d+$/);
    if (match) {
      const lastSerial = parseInt(match[0].slice(-3), 10);
      if (!isNaN(lastSerial) && lastSerial >= nextNum) {
        nextNum = lastSerial + 1;
      }
    }
  }

  const sequentialNum = String(nextNum).padStart(3, '0');
  const invoiceNumber = `${prefix}${sequentialNum}`;


  const invoice = new SaleInvoice({
    invoiceNumber,
    ...(customer ? { customer } : {}),
    customerName,
    customerCompany,
    customerPhone,
    customerEmail,
    customerAddress,
    customerGst,
    items,
    taxAmount: computed.taxAmount,
    discountAmount: computed.discountAmount,
    totalAmount: computed.totalAmount,
    paymentStatus: computed.paymentStatus,
    amountPaid: computed.amountPaid,
    amountDue: computed.amountDue,
    dueDate,
    createdBy: req.user._id,
    ...(companyId ? { companyId } : {}),
  });

  const createdInvoice = await invoice.save();

  res.status(201).json(enrichSaleInvoice(createdInvoice));
});

// @desc    Get all Sales Invoices
// @route   GET /api/invoices
// @access  Private
export const getInvoices = asyncHandler(async (req, res) => {
  const invoices = await SaleInvoice.find({})
    .sort({ invoiceDate: -1, createdAt: -1 })
    .populate('createdBy', 'name email')
    .populate('companyId')
    .populate('customer', 'name companyName email phone gstNumber');
  
  res.json(invoices.map(enrichSaleInvoice));
});

// @desc    Get Invoice by ID
// @route   GET /api/invoices/:id
// @access  Private
export const getInvoiceById = asyncHandler(async (req, res) => {
  const invoice = await SaleInvoice.findById(req.params.id)
    .populate('createdBy', 'name email')
    .populate('companyId')
    .populate('customer', 'name companyName email phone gstNumber');
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }
  res.json(enrichSaleInvoice(invoice));
});

// @desc    Log payment against an invoice
// @route   PUT /api/invoices/:id/payment
// @access  Private (Manager/Admin)
export const updateInvoicePayment = asyncHandler(async (req, res) => {
  const { amountPaid: newPayment } = req.body;
  const invoice = await SaleInvoice.findById(req.params.id);
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }

  const additionalPayment = Number(newPayment);
  if (isNaN(additionalPayment) || additionalPayment <= 0) {
    res.status(400);
    throw new Error('Invalid payment amount');
  }

  invoice.amountPaid += additionalPayment;
  if (invoice.amountPaid > invoice.totalAmount) {
    invoice.amountPaid = invoice.totalAmount;
  }
  invoice.amountDue = invoice.totalAmount - invoice.amountPaid;

  if (invoice.amountPaid >= invoice.totalAmount) {
    invoice.paymentStatus = 'Paid';
  } else if (invoice.amountPaid > 0) {
    invoice.paymentStatus = 'Partial';
  }

  const updatedInvoice = await invoice.save();

  res.json(updatedInvoice);
});

// @desc    Delete a Sales Invoice
// @route   DELETE /api/invoices/:id
// @access  Private (Admin Only)
export const deleteInvoice = asyncHandler(async (req, res) => {
  const invoice = await SaleInvoice.findById(req.params.id);
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }
  await invoice.deleteOne();
  res.json({ message: 'Invoice removed successfully' });
});

// @desc    Update an existing Sales Invoice
// @route   PUT /api/invoices/:id
// @access  Private (Manager/Admin)
export const updateInvoice = asyncHandler(async (req, res) => {
  const {
    customer,
    customerName,
    customerCompany,
    customerPhone,
    customerEmail,
    customerAddress,
    customerGst,
    items,
    discountAmount,
    dueDate,
    amountPaid,
    paymentStatus,
    companyId,
  } = req.body;

  const invoice = await SaleInvoice.findById(req.params.id);
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }

  if (customer !== undefined) invoice.customer = customer || undefined;
  if (customerName !== undefined) invoice.customerName = customerName;
  if (customerCompany !== undefined) invoice.customerCompany = customerCompany;
  if (customerPhone !== undefined) invoice.customerPhone = customerPhone;
  if (customerEmail !== undefined) invoice.customerEmail = customerEmail;
  if (customerAddress !== undefined) invoice.customerAddress = customerAddress;
  if (customerGst !== undefined) invoice.customerGst = customerGst;
  if (dueDate !== undefined) invoice.dueDate = dueDate;
  if (companyId !== undefined) invoice.companyId = companyId;

  if (items !== undefined) {
    let parsedItems = items;
    if (typeof items === 'string') {
      parsedItems = JSON.parse(items);
    }
    invoice.items = parsedItems;
  }

  // Recalculate totals on backend
  const computed = computeSaleInvoiceTotals({
    items: invoice.items,
    discountAmount: discountAmount !== undefined ? discountAmount : invoice.discountAmount || 0,
    amountPaid: amountPaid !== undefined ? amountPaid : invoice.amountPaid,
    paymentStatus,
  });

  invoice.taxAmount = computed.taxAmount;
  invoice.discountAmount = computed.discountAmount;
  invoice.totalAmount = computed.totalAmount;
  invoice.amountPaid = computed.amountPaid;
  invoice.amountDue = computed.amountDue;
  invoice.paymentStatus = computed.paymentStatus;

  const updatedInvoice = await invoice.save();

  res.json(enrichSaleInvoice(updatedInvoice));
});


// =============================================
// DOWNLOAD endpoint (Word / PDF)
// =============================================

// @desc    Download invoice as Word or PDF
// @route   GET /api/invoices/:id/download?format=docx|pdf
// @access  Private (admin/manager)
export const downloadInvoice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { format, companyId } = req.query;

  // Try SaleInvoice first, then fallback to Invoice
  let invoice = await SaleInvoice.findById(id);
  if (!invoice) {
    invoice = await Invoice.findById(id);
  }
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }

  const invoiceData = invoice.toObject();
  
  if (companyId) {
    invoiceData.companyId = companyId;
  }

  // Normalize client/company fields for the generator
  if (!invoiceData.client) invoiceData.client = invoiceData.customerName || 'N/A';
  invoiceData.date = invoiceData.invoiceDate || invoiceData.date || new Date();

  // Pass through all customer detail fields for BILL TO section
  invoiceData.customerName    = invoiceData.customerName   || invoiceData.client || 'N/A';
  invoiceData.customerAddress = invoiceData.customerAddress || 'N/A';
  invoiceData.customerPhone   = invoiceData.customerPhone  || invoiceData.phone  || 'N/A';
  invoiceData.customerGst     = invoiceData.customerGst    || 'N/A';

  // Normalize line items — handle both SaleInvoice (name/price) and Invoice (description/unitPrice)
  if (!invoiceData.items) invoiceData.items = [];
  invoiceData.items = invoiceData.items.map((item) => {
    const qty   = item.quantity  || 1;
    const price = item.unitPrice || item.price || 0;
    const tot   = item.total     || (qty * price);
    return {
      description: item.description || item.name || 'Item',
      quantity:    qty,
      unitPrice:   price,
      total:       tot,
    };
  });

  const buffer = await generateInvoiceBuffer(invoiceData, format);
  const filename = `${invoiceData.invoiceNumber || 'invoice'}.${format === 'pdf' ? 'pdf' : 'docx'}`;
  const mime = format === 'pdf'
    ? 'application/pdf'
    : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
});
