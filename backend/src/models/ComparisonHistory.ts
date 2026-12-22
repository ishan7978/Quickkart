import mongoose, { Document, Schema } from 'mongoose';

export interface IComparisonHistory extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  pickup: {
    address: string;
    latitude: number;
    longitude: number;
  };
  destination: {
    address: string;
    latitude: number;
    longitude: number;
  };
  status: 'available' | 'partial' | 'unavailable';
  currency: string;
  providers: Array<{
    provider: 'ola' | 'uber';
    status: 'available' | 'unavailable' | 'error';
    reason?: string;
    fetchedAt: Date;
    estimateCount: number;
  }>;
  summary: {
    cheapestProvider?: 'ola' | 'uber';
    cheapestMidFare?: number;
    fastestProvider?: 'ola' | 'uber';
    fastestEtaSeconds?: number;
    maxSavingsAmount?: number;
    maxSavingsPercent?: number;
  };
  requestedAt: Date;
}

const pointSchema = new Schema(
  {
    address: { type: String, required: true, trim: true, maxlength: 300 },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 }
  },
  { _id: false }
);

const comparisonHistorySchema = new Schema<IComparisonHistory>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    pickup: { type: pointSchema, required: true },
    destination: { type: pointSchema, required: true },
    status: {
      type: String,
      enum: ['available', 'partial', 'unavailable'],
      required: true
    },
    currency: { type: String, default: 'INR', uppercase: true },
    providers: [
      {
        provider: { type: String, enum: ['ola', 'uber'], required: true },
        status: {
          type: String,
          enum: ['available', 'unavailable', 'error'],
          required: true
        },
        reason: { type: String },
        fetchedAt: { type: Date, required: true },
        estimateCount: { type: Number, required: true, min: 0 }
      }
    ],
    summary: {
      cheapestProvider: { type: String, enum: ['ola', 'uber'] },
      cheapestMidFare: { type: Number },
      fastestProvider: { type: String, enum: ['ola', 'uber'] },
      fastestEtaSeconds: { type: Number },
      maxSavingsAmount: { type: Number },
      maxSavingsPercent: { type: Number }
    },
    requestedAt: { type: Date, default: Date.now, index: true }
  },
  {
    timestamps: false,
    versionKey: false
  }
);

export const ComparisonHistory = mongoose.model<IComparisonHistory>(
  'ComparisonHistory',
  comparisonHistorySchema
);
