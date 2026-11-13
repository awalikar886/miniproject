import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: 80,
    },
    flow: {
      type: String,
      enum: ['INCOME', 'EXPENSE', 'NEUTRAL'],
      required: true,
      default: 'INCOME',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index: { businessId: 1, name: 1 }
categorySchema.index({ businessId: 1, name: 1 }, { unique: true });

export const Category = mongoose.model('Category', categorySchema);
export default Category;
