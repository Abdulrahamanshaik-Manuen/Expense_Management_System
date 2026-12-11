import mongoose from 'mongoose';

const vendorAddressSchema = new mongoose.Schema(
  {
    attention: { type: String, trim: true, default: '' },
    addressLine1: { type: String, trim: true, default: '' },
    addressLine2: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const vendorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
    },
    category: {
      type: String,
      trim: true,
    },
    contactPerson: {
      type: String,
    },
    email: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
    },
    address: {
      type: String,
    },
    country: {
      type: String,
      trim: true,
    },
    state: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    pincode: {
      type: String,
      trim: true,
    },
    billingAddress: {
      type: vendorAddressSchema,
      default: () => ({}),
    },
    shippingSameAsBilling: {
      type: Boolean,
      default: false,
    },
    shippingAddress: {
      type: vendorAddressSchema,
      default: () => ({}),
    },
    gstNumber: {
      type: String,
      trim: true,
    },
    panNumner: {
      type: String,
      trim: true

    },
    gstCertificateUrl: {
      type: String,
    },
    panCardUrl: {
      type: String,
    },
    incorporationProofUrl: {
      type: String,
    },
    msmeCertificateUrl: {
      type: String,
    },
    paymentTerms: {
      type: String,
      default: '',
    },
    bankName: {
      type: String,
    },
    accountNumber: {
      type: String,
    },
    ifscCode: {
      type: String,
    },
    accountHolderName: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

const Vendor = mongoose.model('Vendor', vendorSchema);

export default Vendor;
