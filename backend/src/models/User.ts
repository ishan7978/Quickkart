import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  /** optional: phone-only accounts have no email */
  email?: string;
  /** E.164, e.g. +919876543210 */
  phone?: string;
  /** optional: OTP-only accounts have no password */
  passwordHash?: string;
  preferredCurrency: string;
  themePreference: 'system' | 'light' | 'dark';
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },
    passwordHash: {
      type: String,
      select: false
    },
    preferredCurrency: {
      type: String,
      default: 'INR',
      uppercase: true,
      minlength: 3,
      maxlength: 3
    },
    themePreference: {
      type: String,
      enum: ['system', 'light', 'dark'],
      default: 'system'
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

export const User = mongoose.model<IUser>('User', userSchema);
