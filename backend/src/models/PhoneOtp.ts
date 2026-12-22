import mongoose, { Document, Schema } from 'mongoose';

export interface IPhoneOtp extends Document {
  phone: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

const phoneOtpSchema = new Schema<IPhoneOtp>(
  {
    phone: { type: String, required: true, unique: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } }
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

export const PhoneOtp = mongoose.model<IPhoneOtp>('PhoneOtp', phoneOtpSchema);
