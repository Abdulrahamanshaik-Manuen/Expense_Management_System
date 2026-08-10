import mongoose from 'mongoose';

const quotationSchema = new mongoose.Schema(
  {
    quotationNumber: {
      type: String,
      required: true,
      unique: true,
    },
    vendor: {
      type: String,
      default: '',
    },
    customerName: {
      type: String,
    },
    clientName: {
      type: String,
    },
    customerCompany: {
      type: String,
    },
    customerPhone: {
      type: String,
    },
    clientPhone: {
      type: String,
    },
    customerEmail: {
      type: String,
    },
    clientEmail: {
      type: String,
    },
    customerAddress: {
      type: String,
    },
    clientAddress: {
      type: String,
    },
    customerGst: {
      type: String,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    validUntil: {
      type: Date,
    },
    items: [
      {
        service: { type: String },
        name: { type: String },
        description: { type: String },
        quantity: { type: Number, required: true, default: 1 },
        unit: { type: String, default: 'pcs' },
        rate: { type: Number, default: 0 },
        price: { type: Number, default: 0 },
        discount: { type: Number, default: 0 },
        taxRate: { type: Number, default: 18 },
        hsn: { type: String },
        amount: { type: Number },
      },
    ],
    subtotal: {
      type: Number,
      default: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
    },
    totalAmount: {
      type: Number,
      default: 0,
    },
    amount: {
      type: Number,
      default: 0,
    },
    paymentTerms: {
      type: String,
    },
    deliveryTerms: {
      type: String,
    },
    notes: {
      type: String,
    },
    status: {
      type: String,
      enum: ['Draft', 'Sent', 'Pending', 'Accepted', 'Rejected', 'Expired'],
      default: 'Sent',
    },
    template: {
      type: String,
      default: 'default',
    },
    pdfUrl: {
      type: String,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CompanySetting',
      required: false,
    },
  },
  {
    timestamps: true,
  }
);

const Quotation = mongoose.model('Quotation', quotationSchema);

export default Quotation;
