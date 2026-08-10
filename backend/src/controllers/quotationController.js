import Quotation from '../models/Quotation.js';

// Initial seed dataset to seed database if empty
const INITIAL_SEED_QUOTATIONS = [
  {
    quotationNumber: 'Q20240056',
    vendor: 'Tech Solutions Pvt. Ltd.',
    clientName: 'Amit Verma',
    customerName: 'Amit Verma',
    clientPhone: '+91-987-654-3210',
    customerPhone: '+91-987-654-3210',
    clientEmail: 'amit.verma@techsolutions.com',
    customerEmail: 'amit.verma@techsolutions.com',
    clientAddress: '404, Tech Park, Phase-1, Guntur-522002',
    customerAddress: '404, Tech Park, Phase-1, Guntur-522002',
    date: '2024-05-20',
    validUntil: '2024-05-30',
    items: [
      { service: 'Web Application Development & SEO setup', name: 'Web Application Development & SEO setup', quantity: 1, rate: 30000, price: 30000, amount: 30000 },
      { service: 'Cloud Server Configuration & Deployment', name: 'Cloud Server Configuration & Deployment', quantity: 1, rate: 15000, price: 15000, amount: 15000 }
    ],
    amount: 45000,
    totalAmount: 45000,
    status: 'Sent'
  },
  {
    quotationNumber: 'Q20240055',
    vendor: 'Creative Minds',
    clientName: 'Sanjay Kumar',
    customerName: 'Sanjay Kumar',
    clientPhone: '+91-987-001-2345',
    customerPhone: '+91-987-001-2345',
    clientEmail: 'sanjay@creativeminds.in',
    customerEmail: 'sanjay@creativeminds.in',
    clientAddress: 'Vaarahi Enclave, 2nd Floor, Brodipet, Guntur-2',
    customerAddress: 'Vaarahi Enclave, 2nd Floor, Brodipet, Guntur-2',
    date: '2024-05-18',
    validUntil: '2024-05-28',
    items: [
      { service: 'Brand Logo Design & Corporate Identity', name: 'Brand Logo Design & Corporate Identity', quantity: 1, rate: 12500, price: 12500, amount: 12500 },
      { service: 'Responsive landing Page Design', name: 'Responsive landing Page Design', quantity: 1, rate: 10000, price: 10000, amount: 10000 }
    ],
    amount: 22500,
    totalAmount: 22500,
    status: 'Pending'
  },
  {
    quotationNumber: 'Q20240054',
    vendor: 'Office Needs Co.',
    clientName: 'Priya Reddy',
    customerName: 'Priya Reddy',
    clientPhone: '+91-988-555-1234',
    customerPhone: '+91-988-555-1234',
    clientEmail: 'priya@officeneeds.com',
    customerEmail: 'priya@officeneeds.com',
    clientAddress: '123, Business Park, 3rd Floor, MG Road, Guntur-522001',
    customerAddress: '123, Business Park, 3rd Floor, MG Road, Guntur-522001',
    date: '2024-05-16',
    validUntil: '2024-05-26',
    items: [
      { service: 'Office Stationary Packs', name: 'Office Stationary Packs', quantity: 5, rate: 1550, price: 1550, amount: 7750 },
      { service: 'Ergonomic Executive Office Chairs', name: 'Ergonomic Executive Office Chairs', quantity: 2, rate: 2500, price: 2500, amount: 5000 }
    ],
    amount: 12750,
    totalAmount: 12750,
    status: 'Sent'
  },
  {
    quotationNumber: 'Q20240053',
    vendor: 'Prime Suppliers',
    clientName: 'Anil Gupta',
    customerName: 'Anil Gupta',
    clientPhone: '+91-995-111-9999',
    customerPhone: '+91-995-111-9999',
    clientEmail: 'anil@primesuppliers.co.in',
    customerEmail: 'anil@primesuppliers.co.in',
    clientAddress: 'Subhash Road, Kothapet, Guntur-522001',
    customerAddress: 'Subhash Road, Kothapet, Guntur-522001',
    date: '2024-05-15',
    validUntil: '2024-05-25',
    items: [
      { service: 'Enterprise Dedicated Server Rack Hosting (1 Year)', name: 'Enterprise Dedicated Server Rack Hosting (1 Year)', quantity: 1, rate: 78900, price: 78900, amount: 78900 }
    ],
    amount: 78900,
    totalAmount: 78900,
    status: 'Accepted'
  },
  {
    quotationNumber: 'Q20240052',
    vendor: 'Global Traders',
    clientName: 'Vikram Singh',
    customerName: 'Vikram Singh',
    clientPhone: '+91-912-345-6789',
    customerPhone: '+91-912-345-6789',
    clientEmail: 'vikram.singh@globaltraders.com',
    customerEmail: 'vikram.singh@globaltraders.com',
    clientAddress: 'Plot 89, Port Road, Guntur-522015',
    customerAddress: 'Plot 89, Port Road, Guntur-522015',
    date: '2024-05-13',
    validUntil: '2024-05-23',
    items: [
      { service: 'Logistics Distribution & Bulk Freight Shipping Services', name: 'Logistics Distribution & Bulk Freight Shipping Services', quantity: 1, rate: 33600, price: 33600, amount: 33600 }
    ],
    amount: 33600,
    totalAmount: 33600,
    status: 'Rejected'
  },
  {
    quotationNumber: 'Q20240051',
    vendor: 'IT Hub Solutions',
    clientName: 'Rajesh Naidu',
    customerName: 'Rajesh Naidu',
    clientPhone: '+91-984-802-2334',
    customerPhone: '+91-984-802-2334',
    clientEmail: 'rajesh@ithubsolutions.net',
    customerEmail: 'rajesh@ithubsolutions.net',
    clientAddress: 'Ring Road Junction, Guntur-522006',
    customerAddress: 'Ring Road Junction, Guntur-522006',
    date: '2024-05-10',
    validUntil: '2024-05-20',
    items: [
      { service: 'Managed Firewall & Network Router Configurations', name: 'Managed Firewall & Network Router Configurations', quantity: 2, rate: 28000, price: 28000, amount: 56000 }
    ],
    amount: 56000,
    totalAmount: 56000,
    status: 'Accepted'
  },
  {
    quotationNumber: 'Q20240050',
    vendor: 'Stationery World',
    clientName: 'Kalyan Chakravarthy',
    customerName: 'Kalyan Chakravarthy',
    clientPhone: '+91-900-333-8888',
    customerPhone: '+91-900-333-8888',
    clientEmail: 'kalyan@stationeryworld.co',
    customerEmail: 'kalyan@stationeryworld.co',
    clientAddress: 'Bazar Street, Brodipet, Guntur-522002',
    customerAddress: 'Bazar Street, Brodipet, Guntur-522002',
    date: '2024-05-08',
    validUntil: '2024-05-18',
    items: [
      { service: 'Premium Quality GSM 80 A4 Printer Paper Reams', name: 'Premium Quality GSM 80 A4 Printer Paper Reams', quantity: 10, rate: 645, price: 645, amount: 6450 }
    ],
    amount: 6450,
    totalAmount: 6450,
    status: 'Sent'
  },
  {
    quotationNumber: 'Q20240049',
    vendor: 'Build Right Pvt. Ltd.',
    clientName: 'Ramesh Babu',
    customerName: 'Ramesh Babu',
    clientPhone: '+91-944-012-3456',
    customerPhone: '+91-944-012-3456',
    clientEmail: 'ramesh@buildright.com',
    customerEmail: 'ramesh@buildright.com',
    clientAddress: 'Amaravathi Road, Gorantla, Guntur-522034',
    customerAddress: 'Amaravathi Road, Gorantla, Guntur-522034',
    date: '2024-05-06',
    validUntil: '2024-05-16',
    items: [
      { service: 'Office Renovation & Modular Desk Cabin Partitions', name: 'Office Renovation & Modular Desk Cabin Partitions', quantity: 1, rate: 125000, price: 125000, amount: 125000 }
    ],
    amount: 125000,
    totalAmount: 125000,
    status: 'Pending'
  },
  {
    quotationNumber: 'Q20240048',
    vendor: 'Digital Point',
    clientName: 'Suresh Kumar',
    customerName: 'Suresh Kumar',
    clientPhone: '+91-986-666-7777',
    customerPhone: '+91-986-666-7777',
    clientEmail: 'suresh@digitalpoint.in',
    customerEmail: 'suresh@digitalpoint.in',
    clientAddress: 'Beside HDFC Bank, Kothapet, Guntur-522001',
    customerAddress: 'Beside HDFC Bank, Kothapet, Guntur-522001',
    date: '2024-05-04',
    validUntil: '2024-05-14',
    items: [
      { service: 'Targeted PPC Ads Leads Campaign Setup & Copywriting', name: 'Targeted PPC Ads Leads Campaign Setup & Copywriting', quantity: 1, rate: 18700, price: 18700, amount: 18700 }
    ],
    amount: 18700,
    totalAmount: 18700,
    status: 'Accepted'
  },
  {
    quotationNumber: 'Q20240047',
    vendor: 'Green Energy Co.',
    clientName: 'Nageswara Rao',
    customerName: 'Nageswara Rao',
    clientPhone: '+91-950-222-1111',
    customerPhone: '+91-950-222-1111',
    clientEmail: 'nageswararao@greenenergy.org',
    customerEmail: 'nageswararao@greenenergy.org',
    clientAddress: 'Tenali Road, Guntur-522020',
    customerAddress: 'Tenali Road, Guntur-522020',
    date: '2024-05-02',
    validUntil: '2024-05-12',
    items: [
      { service: 'Industrial Solar Plant Mechanical Design & Consulting', name: 'Industrial Solar Plant Mechanical Design & Consulting', quantity: 1, rate: 64300, price: 64300, amount: 64300 }
    ],
    amount: 64300,
    totalAmount: 64300,
    status: 'Rejected'
  }
];

// Generate sequential quotation number QYYYYXXXX
const generateSequentialQuotationNumber = async () => {
  const year = new Date().getFullYear();
  const allQuotes = await Quotation.find({}, 'quotationNumber');
  
  let maxNumber = 0;
  allQuotes.forEach(q => {
    if (q.quotationNumber) {
      const match = q.quotationNumber.match(/\d+/g);
      if (match) {
        const numStr = match.join('');
        // Extract trailing suffix or digits
        const lastDigits = parseInt(numStr.slice(-4)) || 0;
        if (lastDigits > maxNumber) maxNumber = lastDigits;
      }
    }
  });

  const nextNumber = String(maxNumber + 1).padStart(4, '0');
  return `Q${year}${nextNumber}`;
};

// @desc    Get all quotations
// @route   GET /api/quotations
// @access  Public / Protected
export const getQuotations = async (req, res) => {
  try {
    let count = await Quotation.countDocuments();
    if (count === 0) {
      console.log('Seeding initial MongoDB quotations...');
      await Quotation.insertMany(INITIAL_SEED_QUOTATIONS);
    }

    const quotations = await Quotation.find().sort({ createdAt: -1 });

    // Format output for frontend consistency
    const formatted = quotations.map(q => {
      const obj = q.toObject();
      return {
        _id: obj._id,
        id: obj.quotationNumber || `Q${obj._id}`,
        quotationNumber: obj.quotationNumber,
        vendor: obj.vendor || 'Tech Solutions Pvt. Ltd.',
        clientName: obj.clientName || obj.customerName || '',
        customerName: obj.customerName || obj.clientName || '',
        clientPhone: obj.clientPhone || obj.customerPhone || '',
        clientEmail: obj.clientEmail || obj.customerEmail || '',
        clientAddress: obj.clientAddress || obj.customerAddress || '',
        date: obj.date ? new Date(obj.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        validUntil: obj.validUntil ? new Date(obj.validUntil).toISOString().split('T')[0] : '',
        items: (obj.items || []).map(item => ({
          service: item.service || item.name || '',
          quantity: item.quantity || 1,
          rate: item.rate || item.price || 0,
          amount: item.amount || (item.quantity || 1) * (item.rate || item.price || 0)
        })),
        amount: obj.amount || obj.totalAmount || 0,
        totalAmount: obj.totalAmount || obj.amount || 0,
        status: obj.status || 'Sent',
        createdAt: obj.createdAt
      };
    });

    res.json(formatted);
  } catch (error) {
    console.error('Error fetching quotations:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single quotation by ID
// @route   GET /api/quotations/:id
// @access  Public / Protected
export const getQuotationById = async (req, res) => {
  try {
    const quote = await Quotation.findById(req.params.id);
    if (!quote) {
      return res.status(404).json({ message: 'Quotation not found' });
    }
    const obj = quote.toObject();
    res.json({
      _id: obj._id,
      id: obj.quotationNumber,
      quotationNumber: obj.quotationNumber,
      vendor: obj.vendor,
      clientName: obj.clientName || obj.customerName,
      clientPhone: obj.clientPhone || obj.customerPhone,
      clientEmail: obj.clientEmail || obj.customerEmail,
      clientAddress: obj.clientAddress || obj.customerAddress,
      date: obj.date ? new Date(obj.date).toISOString().split('T')[0] : '',
      validUntil: obj.validUntil ? new Date(obj.validUntil).toISOString().split('T')[0] : '',
      items: (obj.items || []).map(item => ({
        service: item.service || item.name || '',
        quantity: item.quantity || 1,
        rate: item.rate || item.price || 0,
        amount: item.amount || (item.quantity || 1) * (item.rate || item.price || 0)
      })),
      amount: obj.amount || obj.totalAmount || 0,
      status: obj.status || 'Sent'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new quotation
// @route   POST /api/quotations
// @access  Public / Protected
export const createQuotation = async (req, res) => {
  try {
    const {
      vendor,
      clientName,
      customerName,
      clientPhone,
      customerPhone,
      clientEmail,
      customerEmail,
      clientAddress,
      customerAddress,
      date,
      validUntil,
      items,
      amount,
      totalAmount,
      status
    } = req.body;

    const quotationNumber = req.body.quotationNumber || req.body.id || await generateSequentialQuotationNumber();

    const compiledItems = (items || []).map(i => ({
      service: i.service || i.name || '',
      name: i.name || i.service || '',
      quantity: Number(i.quantity || 1),
      rate: Number(i.rate || i.price || 0),
      price: Number(i.price || i.rate || 0),
      amount: Number(i.amount || (Number(i.quantity || 1) * Number(i.rate || i.price || 0)))
    }));

    const computedTotal = compiledItems.reduce((acc, curr) => acc + curr.amount, 0) || amount || totalAmount || 0;

    const newQuotation = new Quotation({
      quotationNumber,
      vendor: vendor || 'Tech Solutions Pvt. Ltd.',
      clientName: clientName || customerName || '',
      customerName: customerName || clientName || '',
      clientPhone: clientPhone || customerPhone || '',
      customerPhone: customerPhone || clientPhone || '',
      clientEmail: clientEmail || customerEmail || '',
      customerEmail: customerEmail || clientEmail || '',
      clientAddress: clientAddress || customerAddress || '',
      customerAddress: customerAddress || clientAddress || '',
      date: date ? new Date(date) : new Date(),
      validUntil: validUntil ? new Date(validUntil) : null,
      items: compiledItems,
      subtotal: computedTotal,
      taxAmount: 0,
      totalAmount: computedTotal,
      amount: computedTotal,
      status: status || 'Sent'
    });

    const saved = await newQuotation.save();
    const obj = saved.toObject();

    res.status(201).json({
      _id: obj._id,
      id: obj.quotationNumber,
      quotationNumber: obj.quotationNumber,
      vendor: obj.vendor,
      clientName: obj.clientName || obj.customerName,
      clientPhone: obj.clientPhone || obj.customerPhone,
      clientEmail: obj.clientEmail || obj.customerEmail,
      clientAddress: obj.clientAddress || obj.customerAddress,
      date: obj.date ? new Date(obj.date).toISOString().split('T')[0] : '',
      validUntil: obj.validUntil ? new Date(obj.validUntil).toISOString().split('T')[0] : '',
      items: (obj.items || []).map(item => ({
        service: item.service || item.name || '',
        quantity: item.quantity || 1,
        rate: item.rate || item.price || 0,
        amount: item.amount || (item.quantity || 1) * (item.rate || item.price || 0)
      })),
      amount: obj.amount || obj.totalAmount || 0,
      status: obj.status || 'Sent'
    });
  } catch (error) {
    console.error('Error creating quotation:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update quotation
// @route   PUT /api/quotations/:id
// @access  Public / Protected
export const updateQuotation = async (req, res) => {
  try {
    const { id } = req.params;
    let quote = await Quotation.findById(id);

    if (!quote) {
      // Try searching by quotationNumber if id is string QYYYYXXXX
      quote = await Quotation.findOne({ quotationNumber: id });
    }

    if (!quote) {
      return res.status(404).json({ message: 'Quotation not found' });
    }

    const {
      vendor,
      clientName,
      customerName,
      clientPhone,
      customerPhone,
      clientEmail,
      customerEmail,
      clientAddress,
      customerAddress,
      date,
      validUntil,
      items,
      amount,
      totalAmount,
      status
    } = req.body;

    if (vendor !== undefined) quote.vendor = vendor;
    if (clientName !== undefined || customerName !== undefined) {
      quote.clientName = clientName || customerName;
      quote.customerName = customerName || clientName;
    }
    if (clientPhone !== undefined || customerPhone !== undefined) {
      quote.clientPhone = clientPhone || customerPhone;
      quote.customerPhone = customerPhone || clientPhone;
    }
    if (clientEmail !== undefined || customerEmail !== undefined) {
      quote.clientEmail = clientEmail || customerEmail;
      quote.customerEmail = customerEmail || clientEmail;
    }
    if (clientAddress !== undefined || customerAddress !== undefined) {
      quote.clientAddress = clientAddress || customerAddress;
      quote.customerAddress = customerAddress || clientAddress;
    }
    if (date !== undefined) quote.date = new Date(date);
    if (validUntil !== undefined) quote.validUntil = validUntil ? new Date(validUntil) : null;
    if (status !== undefined) quote.status = status;

    if (items) {
      const compiledItems = items.map(i => ({
        service: i.service || i.name || '',
        name: i.name || i.service || '',
        quantity: Number(i.quantity || 1),
        rate: Number(i.rate || i.price || 0),
        price: Number(i.price || i.rate || 0),
        amount: Number(i.amount || (Number(i.quantity || 1) * Number(i.rate || i.price || 0)))
      }));
      quote.items = compiledItems;

      const computedTotal = compiledItems.reduce((acc, curr) => acc + curr.amount, 0);
      quote.subtotal = computedTotal;
      quote.totalAmount = computedTotal;
      quote.amount = computedTotal;
    } else if (amount !== undefined || totalAmount !== undefined) {
      quote.totalAmount = totalAmount || amount;
      quote.amount = amount || totalAmount;
    }

    const updated = await quote.save();
    const obj = updated.toObject();

    res.json({
      _id: obj._id,
      id: obj.quotationNumber,
      quotationNumber: obj.quotationNumber,
      vendor: obj.vendor,
      clientName: obj.clientName || obj.customerName,
      clientPhone: obj.clientPhone || obj.customerPhone,
      clientEmail: obj.clientEmail || obj.customerEmail,
      clientAddress: obj.clientAddress || obj.customerAddress,
      date: obj.date ? new Date(obj.date).toISOString().split('T')[0] : '',
      validUntil: obj.validUntil ? new Date(obj.validUntil).toISOString().split('T')[0] : '',
      items: (obj.items || []).map(item => ({
        service: item.service || item.name || '',
        quantity: item.quantity || 1,
        rate: item.rate || item.price || 0,
        amount: item.amount || (item.quantity || 1) * (item.rate || item.price || 0)
      })),
      amount: obj.amount || obj.totalAmount || 0,
      status: obj.status || 'Sent'
    });
  } catch (error) {
    console.error('Error updating quotation:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete quotation
// @route   DELETE /api/quotations/:id
// @access  Public / Protected
export const deleteQuotation = async (req, res) => {
  try {
    const { id } = req.params;
    let quote = await Quotation.findById(id);
    if (!quote) {
      quote = await Quotation.findOne({ quotationNumber: id });
    }

    if (!quote) {
      return res.status(404).json({ message: 'Quotation not found' });
    }

    await Quotation.deleteOne({ _id: quote._id });
    res.json({ message: 'Quotation removed successfully', id });
  } catch (error) {
    console.error('Error deleting quotation:', error);
    res.status(500).json({ message: error.message });
  }
};
