import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    productName: {
      type: String,
      required: [true, 'Product name is required.'],
      trim: true,
      maxlength: [150, 'Product name cannot exceed 150 characters.'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required.'],
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: [64, 'SKU cannot exceed 64 characters.'],
    },
    category: {
      type: String,
      required: [true, 'Category is required.'],
      trim: true,
      maxlength: [80, 'Category cannot exceed 80 characters.'],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters.'],
      default: '',
    },
    currentStock: {
      type: Number,
      required: [true, 'Current stock is required.'],
      default: 0,
      min: [0, 'Current stock cannot be negative.'],
    },
    minimumStock: {
      type: Number,
      required: [true, 'Minimum stock is required.'],
      default: 0,
      min: [0, 'Minimum stock cannot be negative.'],
    },
    averageDailyDemand: {
      type: Number,
      required: [true, 'Average daily demand is required.'],
      default: 0,
      min: [0, 'Average daily demand cannot be negative.'],
    },
    unitPrice: {
      type: Number,
      required: [true, 'Unit price is required.'],
      default: 0,
      min: [0, 'Unit price cannot be negative.'],
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ productName: 1 });
productSchema.index({ createdAt: -1 });

const Product = mongoose.model('Product', productSchema);

export default Product;
