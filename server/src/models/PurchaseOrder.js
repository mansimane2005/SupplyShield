import mongoose from 'mongoose';

export const PO_STATUSES = ['PENDING', 'APPROVED', 'ORDERED', 'DELIVERED', 'CANCELLED'];
export const PO_SOURCES = ['MANUAL', 'RECOMMENDATION'];

const purchaseOrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product is required.'],
      index: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: [true, 'Supplier is required.'],
      index: true,
    },
    quantity: {
      type: Number,
      required: [true, 'Order quantity is required.'],
      min: [1, 'Order quantity must be at least 1 unit.'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Order quantity must be a whole number.',
      },
    },
    unitPrice: {
      type: Number,
      required: [true, 'Unit price is required.'],
      min: [0, 'Unit price cannot be negative.'],
    },
    subtotal: {
      type: Number,
      required: true,
      min: [0, 'Subtotal cannot be negative.'],
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, 'Total amount cannot be negative.'],
    },
    status: {
      type: String,
      enum: PO_STATUSES,
      default: 'PENDING',
      index: true,
    },
    source: {
      type: String,
      enum: PO_SOURCES,
      default: 'MANUAL',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters.'],
      default: '',
    },
    stockApplied: {
      type: Boolean,
      default: false,
    },
    expectedDeliveryDate: {
      type: Date,
      default: null,
      index: true,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

purchaseOrderSchema.index({ createdAt: -1 });

const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);

export default PurchaseOrder;
