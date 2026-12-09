import mongoose from 'mongoose';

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
    gstNumber: {
      type: String,
      trime: true,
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
