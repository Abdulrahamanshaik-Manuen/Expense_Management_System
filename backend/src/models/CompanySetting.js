import mongoose from 'mongoose';

const companySettingSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,

    },
    prefix: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    address: {
      type: String,
      required: true,

    },
    mobile: {
      type: String,
      required: true,

    },
    phone: {
      type: String,
      required: true,

    },
    gstNumber: {
      type: String,
      required: true,

    },
    accountHolderName: {
      type: String,
      required: true,

    },
    bankName: {
      type: String,
      required: true,

    },
    accountNumber: {
      type: String,
      required: true,

    },
    ifscCode: {
      type: String,
      required: true,

    },
    defaultHsnCode: {
      type: String,
      required: true,

    },
    logoUrl: {
      type: String,

    },
    logoSquareUrl: {
      type: String,

    },
    noteText: {
      type: String,
      required: true,
      default: 'Please send payment within 30 days of receiving this invoice. There will be 10% interest charge per month on late invoice.',
    },
    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
    },
  },
  {
    timestamps: true,
  }
);

companySettingSchema.statics.getRequiredPrefix = async function (companyId) {
  const company = companyId
    ? await this.findById(companyId).select('prefix companyName')
    : await this.findOne().select('prefix companyName');

  if (!company) {
    const err = new Error('No company profile found. Please register a company profile first.');
    err.statusCode = 400;
    throw err;
  }

  const trimmed = typeof company.prefix === 'string' ? company.prefix.trim().toUpperCase() : '';
  if (!trimmed) {
    const err = new Error(
      `Document prefix is not set for ${company.companyName || 'this company'}. Please set a prefix in Company settings.`
    );
    err.statusCode = 400;
    throw err;
  }

  return trimmed;
};

const CompanySetting = mongoose.model('CompanySetting', companySettingSchema);

export default CompanySetting;
