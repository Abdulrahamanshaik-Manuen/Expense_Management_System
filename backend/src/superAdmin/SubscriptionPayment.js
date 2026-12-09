import mongoose from 'mongoose';

const subscriptionPaymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    adminUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubscriptionPlan',
      required: true,
    },
    planSnapshot: {
      name: { type: String, default: '' },
      code: { type: String, default: '' },
      billingCycle: { type: String, default: 'Monthly' },
      price: { type: Number, default: 0 },
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    periodStart: {
      type: Date,
    },
    periodEnd: {
      type: Date,
    },
    paymentMode: {
      type: String,
      enum: ['UPI', 'Bank Transfer', 'Card', 'Cash', 'Razorpay', 'Cheque', 'Other'],
      default: 'UPI',
    },
    referenceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Paid', 'Pending', 'Failed', 'Refunded'],
      default: 'Paid',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

const SubscriptionPayment = mongoose.model('SubscriptionPayment', subscriptionPaymentSchema);

export default SubscriptionPayment;
