import mongoose from 'mongoose';

const quotationItemSchema = new mongoose.Schema(
  {
    productRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
    },
    service: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    hsnCode: {
      type: String,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      default: 1,
      min: 0.001,
    },
    unit: {
      type: String,
      default: 'Pcs',
      trim: true,
    },
    rate: {
      type: Number,
      required: true,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxRate: {
      type: Number,
      default: 18,
      min: 0,
    },
    itemSubtotal: {
      type: Number,
      default: 0,
      min: 0,
    },
    itemGst: {
      type: Number,
      default: 0,
      min: 0,
    },
    itemTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: true }
);

const quotationSchema = new mongoose.Schema(
  {
    quotationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CompanySetting',
    },
    vendor: {
      type: String,
      trim: true,
    },
    // Client Details
    clientName: {
      type: String,
      required: true,
      trim: true,
    },
    clientCompany: {
      type: String,
      trim: true,
    },
    clientPhone: {
      type: String,
      trim: true,
    },
    clientEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    clientAddress: {
      type: String,
      trim: true,
    },
    clientGst: {
      type: String,
      trim: true,
      uppercase: true,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    validUntil: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['Draft', 'Sent', 'Pending', 'Accepted', 'Rejected', 'Expired', 'Converted'],
      default: 'Draft',
    },
    items: {
      type: [quotationItemSchema],
      validate: [
        (v) => Array.isArray(v) && v.length > 0,
        'Quotation must contain at least one item.',
      ],
    },
    taxRate: {
      type: Number,
      default: 18,
      min: 0,
    },
    subtotal: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    gstTotal: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    cgstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    sgstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    igstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    grandTotal: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    amount: {
      type: Number,
      default: 0,
      min: 0,
    },
    amountInWords: {
      type: String,
      trim: true,
    },
    subject: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    terms: {
      type: String,
      trim: true,
    },
    acceptedAt: {
      type: Date,
    },
    rejectedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    convertedInvoiceRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SaleInvoice',
    },
    pdfUrl: {
      type: String,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const Quotation = mongoose.model('Quotation', quotationSchema);

export default Quotation;
