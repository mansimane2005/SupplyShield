import mongoose from 'mongoose';

export const ALERT_TYPES = [
  'LOW_STOCK',
  'HIGH_STOCKOUT_RISK',
  'SUPPLIER_RISK',
  'PURCHASE_ORDER_DELAY',
  'REORDER_REQUIRED',
];

export const ALERT_SEVERITIES = ['HIGH', 'MEDIUM', 'LOW'];

const riskAlertSchema = new mongoose.Schema(
  {
    alertType: {
      type: String,
      enum: ALERT_TYPES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    severity: {
      type: String,
      enum: ALERT_SEVERITIES,
      required: true,
      index: true,
    },
    relatedProduct: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
      index: true,
    },
    relatedSupplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
      index: true,
    },
    relatedPurchaseOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
      default: null,
      index: true,
    },
    dedupeKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    isDismissed: {
      type: Boolean,
      default: false,
      index: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    lastEvaluatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

riskAlertSchema.index({ isActive: 1, isDismissed: 1, isRead: 1 });
riskAlertSchema.index({ createdAt: -1 });

const RiskAlert = mongoose.model('RiskAlert', riskAlertSchema);

export default RiskAlert;
