import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: [true, 'businessId is required'],
      index: true,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: [true, 'accountId is required'],
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'OPENING',
        'SALE',
        'EXPENSE',
        'REFUND',
        'PAYMENT_IN',
        'PAYMENT_OUT',
        'TRANSFER',
        'ADJUSTMENT',
        'REVERSAL',
      ],
      required: [true, 'Transaction type is required'],
      index: true,
    },
    direction: {
      type: String,
      enum: ['IN', 'OUT'],
      required: [true, 'Direction (IN/OUT) is required'],
      index: true,
    },
    amountMinor: {
      type: Number, // Stored as integer paise (minor units)
      required: [true, 'amountMinor is required'],
      validate: {
        validator: function (val) {
          return Number.isInteger(val) && val > 0 && val <= 1000000000; // <= 1 Crore (1,00,00,000 * 100)
        },
        message: 'amountMinor must be a positive integer in paise (up to 1,00,00,000 INR).',
      },
    },
    occurredOn: {
      type: Date,
      required: [true, 'occurredOn date is required'],
      index: true,
    },
    settlement: {
      type: String,
      enum: ['SETTLED', 'PENDING'],
      default: 'SETTLED',
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'description is required'],
      trim: true,
      minlength: [1, 'Description must be at least 1 character'],
      maxlength: [200, 'Description cannot exceed 200 characters'],
    },
    reference: {
      type: String,
      trim: true,
      default: '',
      maxlength: [50, 'Reference cannot exceed 50 characters'],
    },
    paymentMethod: {
      type: String,
      default: 'CASH',
      trim: true,
    },
    partyName: {
      type: String,
      trim: true,
      default: '',
      maxlength: 100,
    },
    partyPhone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 20,
    },
    reversesEntryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
    },
    adjustedEntryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
    },
    transferGroupId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    settlesEntryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes specified in Gate 2 Section 6.3 & Section 2
// Supporting fast balance derivation & statement running balance queries:
transactionSchema.index(
  { businessId: 1, accountId: 1, occurredOn: 1, direction: 1, amountMinor: 1 }
);

// Idempotency: prevent double posting within the same business
transactionSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

// Reversal guard: an entry can be reversed at most once (ONLY for type='REVERSAL'; multiple partial REFUNDs allowed!)
transactionSchema.index(
  { reversesEntryId: 1 },
  {
    unique: true,
    name: 'unique_reversal_per_entry',
    partialFilterExpression: {
      reversesEntryId: { $type: 'objectId' },
      type: 'REVERSAL',
    },
  }
);

// Composite index for period reporting and settlement filtering
transactionSchema.index({ businessId: 1, settlement: 1, occurredOn: 1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
export default Transaction;
