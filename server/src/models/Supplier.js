import mongoose from 'mongoose';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const calculateReliabilityScore = (onTimeDeliveryRate = 0, qualityRating = 0) => {
  const delivery = Math.min(100, Math.max(0, Number(onTimeDeliveryRate) || 0));
  const quality = Math.min(5, Math.max(0, Number(qualityRating) || 0));
  const deliveryComponent = delivery * 0.7;
  const qualityComponent = (quality / 5) * 100 * 0.3;
  const score = Math.round((deliveryComponent + qualityComponent) * 100) / 100;

  return {
    score,
    deliveryComponent: Math.round(deliveryComponent * 100) / 100,
    qualityComponent: Math.round(qualityComponent * 100) / 100,
  };
};

const supplierSchema = new mongoose.Schema(
  {
    supplierName: {
      type: String,
      required: [true, 'Supplier name is required.'],
      trim: true,
      maxlength: [150, 'Supplier name cannot exceed 150 characters.'],
    },
    supplierCode: {
      type: String,
      required: [true, 'Supplier code is required.'],
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: [64, 'Supplier code cannot exceed 64 characters.'],
    },
    contactPerson: {
      type: String,
      trim: true,
      maxlength: [120, 'Contact person cannot exceed 120 characters.'],
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [254, 'Email cannot exceed 254 characters.'],
      default: '',
      validate: {
        validator: (value) => !value || EMAIL_REGEX.test(value),
        message: 'Please provide a valid email address.',
      },
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [40, 'Phone number cannot exceed 40 characters.'],
      default: '',
    },
    address: {
      type: String,
      trim: true,
      maxlength: [500, 'Address cannot exceed 500 characters.'],
      default: '',
    },
    category: {
      type: String,
      trim: true,
      maxlength: [80, 'Category cannot exceed 80 characters.'],
      default: '',
      index: true,
    },
    averageLeadTimeDays: {
      type: Number,
      required: [true, 'Average lead time is required.'],
      default: 0,
      min: [0, 'Average lead time cannot be negative.'],
    },
    onTimeDeliveryRate: {
      type: Number,
      required: [true, 'On-time delivery rate is required.'],
      default: 0,
      min: [0, 'On-time delivery rate must be between 0 and 100.'],
      max: [100, 'On-time delivery rate must be between 0 and 100.'],
    },
    qualityRating: {
      type: Number,
      required: [true, 'Quality rating is required.'],
      default: 0,
      min: [0, 'Quality rating must be between 0 and 5.'],
      max: [5, 'Quality rating must be between 0 and 5.'],
    },
    reliabilityScore: {
      type: Number,
      default: 0,
      min: [0, 'Reliability score must be between 0 and 100.'],
      max: [100, 'Reliability score must be between 0 and 100.'],
    },
  },
  {
    timestamps: true,
  }
);

supplierSchema.pre('save', function updateReliabilityScore(next) {
  this.reliabilityScore = calculateReliabilityScore(
    this.onTimeDeliveryRate,
    this.qualityRating
  ).score;
  next();
});

supplierSchema.index({ supplierName: 1 });
supplierSchema.index({ reliabilityScore: -1 });
supplierSchema.index({ createdAt: -1 });

const Supplier = mongoose.model('Supplier', supplierSchema);

export default Supplier;
