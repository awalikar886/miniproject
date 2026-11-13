import mongoose from 'mongoose';

const accountSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Account name is required'],
      trim: true,
      maxlength: 80,
    },
    kind: {
      type: String,
      enum: ['CASH', 'BANK', 'WALLET'],
      required: true,
      default: 'CASH',
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index: { businessId: 1, name: 1 }
accountSchema.index({ businessId: 1, name: 1 }, { unique: true });

export const Account = mongoose.model('Account', accountSchema);
export default Account;
