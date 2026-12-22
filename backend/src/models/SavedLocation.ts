import mongoose, { Document, Schema } from 'mongoose';

export interface ISavedLocation extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  source: 'gps' | 'manual' | 'google_maps' | 'openstreetmap';
  createdAt: Date;
  updatedAt: Date;
}

const savedLocationSchema = new Schema<ISavedLocation>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    label: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 40
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300
    },
    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90
    },
    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180
    },
    source: {
      type: String,
      enum: ['gps', 'manual', 'google_maps', 'openstreetmap'],
      default: 'manual'
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

export const SavedLocation = mongoose.model<ISavedLocation>(
  'SavedLocation',
  savedLocationSchema
);
