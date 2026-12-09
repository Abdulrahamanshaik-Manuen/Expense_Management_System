import Customer from '../../models/Customer.js';
import SaleInvoice from '../../models/SaleInvoice.js';
import Quotation from '../../models/Quotation.js';
import { computeCustomerDetailsSummary } from '../../utils/calculations.js';

const trimString = (val) => (typeof val === 'string' ? val.trim() : '');

// @desc    Register a new customer
// @route   POST /api/customers
// @access  Private (Sales Create)
export const createCustomer = async (req, res) => {
  try {
    const {
      name,
      companyName,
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
      panNumber,
      paymentTerms,
      bankName,
      accountNumber,
      ifscCode,
      accountHolderName,
      notes,
      companyId,
    } = req.body;

    const cleanName = trimString(name);
    const cleanEmail = trimString(email).toLowerCase();

    if (!cleanName || !cleanEmail) {
      return res.status(400).json({ message: 'Customer name and email are required' });
    }

    const customerExists = await Customer.findOne({ name: cleanName });
    if (customerExists) {
      return res.status(400).json({ message: 'Customer with this name already exists' });
    }

    const customer = new Customer({
      name: cleanName,
      companyName: trimString(companyName),
      category: trimString(category),
      contactPerson: trimString(contactPerson),
      email: cleanEmail,
      phone: trimString(phone),
      address: trimString(address),
      country: trimString(country),
      state: trimString(state),
      city: trimString(city),
      pincode: trimString(pincode),
      gstNumber: trimString(gstNumber),
      panNumber: trimString(panNumber),
      paymentTerms: trimString(paymentTerms),
      bankName: trimString(bankName),
      accountNumber: trimString(accountNumber),
      ifscCode: trimString(ifscCode),
      accountHolderName: trimString(accountHolderName),
      notes: trimString(notes),
      ...(companyId ? { companyId } : {}),
      createdBy: req.user?._id,
    });

    const createdCustomer = await customer.save();
    res.status(201).json(createdCustomer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all customers
// @route   GET /api/customers
// @access  Private (Sales View)
export const getCustomers = async (req, res) => {
  try {
    const customers = await Customer.find({}).sort({ createdAt: -1 });
    res.json(customers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get customer by ID
// @route   GET /api/customers/:id
// @access  Private (Sales View)
export const getCustomerById = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }
    res.json(customer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get full customer details and all related sales invoices / quotations
// @route   GET /api/customers/:id/details
// @access  Private (Sales View)
export const getCustomerDetails = async (req, res) => {
  try {
    const { companyId = '' } = req.query;
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const [saleInvoices, quotations] = await Promise.all([
      SaleInvoice.find({})
        .populate('companyId')
        .sort({ invoiceDate: -1, createdAt: -1 }),
      Quotation.find({})
        .populate('companyId')
        .sort({ date: -1, createdAt: -1 }),
    ]);

    res.json(
      computeCustomerDetailsSummary({
        customer,
        saleInvoices,
        quotations,
        companyId,
      })
    );
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a customer
// @route   PUT /api/customers/:id
// @access  Private (Sales Edit)
export const updateCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const stringFields = [
      'name',
      'companyName',
      'category',
      'contactPerson',
      'phone',
      'address',
      'country',
      'state',
      'city',
      'pincode',
      'gstNumber',
      'panNumber',
      'paymentTerms',
      'bankName',
      'accountNumber',
      'ifscCode',
      'accountHolderName',
      'notes',
    ];

    for (const field of stringFields) {
      if (req.body[field] !== undefined) {
        customer[field] = trimString(req.body[field]);
      }
    }

    if (req.body.email !== undefined) {
      customer.email = trimString(req.body.email).toLowerCase();
    }
    if (req.body.companyId !== undefined) {
      customer.companyId = req.body.companyId || undefined;
    }

    const updatedCustomer = await customer.save();
    res.json(updatedCustomer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a customer
// @route   DELETE /api/customers/:id
// @access  Private (Sales Delete)
export const deleteCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    await customer.deleteOne();
    res.json({ message: 'Customer removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
