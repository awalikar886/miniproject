import mongoose from 'mongoose';

const reconciliationSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true,
    },
    asOf: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    expectedMinor: {
      type: Number,
      required: true,
    },
    countedMinor: {
      type: Number,
      required: true,
    },
    differenceMinor: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['MATCHED', 'DISCREPANCY', 'ADJUSTED'],
      required: true,
      default: 'MATCHED',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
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

reconciliationSchema.index({ businessId: 1, accountId: 1, asOf: -1 });

export const Reconciliation = mongoose.model('Reconciliation', reconciliationSchema);
export default Reconciliation;
