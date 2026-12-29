import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: false,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      index: true,
    },
    action: {
      type: String,
      required: true,
      index: true,
      enum: [
        'POSTED',
        'REVERSED',
        'ADJUSTED',
        'TRANSFERRED',
        'RECONCILED',
        'LOGIN_SUCCESS',
        'LOGIN_FAILED',
        'STAFF_CREATED',
        'STAFF_UPDATED',
        'STAFF_DEACTIVATED',
        'STAFF_STATUS_CHANGED',
        'BUSINESS_STATUS_CHANGED',
        'CATEGORY_CREATED',
        'ACCOUNT_CREATED',
      ],
    },
    entityType: {
      type: String,
      required: true,
      trim: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    before: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    after: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    ipAddress: {
      type: String,
      default: '',
    },
    at: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
  }
);

auditEventSchema.index({ businessId: 1, at: -1 });

export const AuditEvent = mongoose.model('AuditEvent', auditEventSchema);
export default AuditEvent;
