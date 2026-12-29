import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    role: {
      type: String,
      enum: ['OWNER', 'STAFF', 'ADMIN'],
      default: 'OWNER',
      required: true,
      index: true,
    },
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      default: null,
      index: true,
    },
    designation: {
      type: String,
      trim: true,
      default: 'Cashier',
      maxlength: 60,
    },
    monthlySalaryMinor: {
      type: Number, // Stored as integer paise (minor units)
      default: 0,
      min: 0,
      validate: {
        validator: function (val) {
          return Number.isInteger(val) && val >= 0 && val <= 1000000000;
        },
        message: 'monthlySalaryMinor must be a non-negative integer in paise (up to ₹1,00,00,000).',
      },
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
    },
  },
  {
    timestamps: true,
  }
);

export const User = mongoose.model('User', userSchema);
export default User;
