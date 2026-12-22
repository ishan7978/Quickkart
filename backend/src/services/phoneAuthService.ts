import crypto from 'crypto';
import { env, getJwtSecret } from '../config/env';
import { PhoneOtp } from '../models/PhoneOtp';
import { User } from '../models/User';
import { AppError } from '../middleware/errorHandler';
import { assertDatabaseConnected, issueSession, SafeUser } from './authService';
import { getSmsMode, sendOtpSms } from './smsService';

const MAX_ATTEMPTS = 5;

/** "98765 43210", "09876543210", "+91 98765-43210" -> "+919876543210". Other countries: pass full +E.164. */
export function normalizePhone(input: string): string | null {
  const raw = input.replace(/[\s\-().]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(raw)) return raw;
  const m = raw.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  return m ? `+91${m[1]}` : null;
}

function hashCode(phone: string, code: string): string {
  return crypto.createHmac('sha256', getJwtSecret()).update(`${phone}:${code}`).digest('hex');
}

export interface OtpRequestResult {
  phone: string;
  isNewUser: boolean;
  expiresInSeconds: number;
  resendInSeconds: number;
  /** only present in demo mode, where no SMS is actually sent */
  demoCode?: string;
}

export async function requestPhoneOtp(rawPhone: string): Promise<OtpRequestResult> {
  assertDatabaseConnected();
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new AppError('Enter a valid mobile number.', 400, 'INVALID_PHONE');
  if (getSmsMode() === 'disabled') await sendOtpSms(phone, ''); // throws SMS_NOT_CONFIGURED

  const existing = await PhoneOtp.findOne({ phone });
  if (existing) {
    const waitMs = existing.createdAt.getTime() + env.OTP_RESEND_SECONDS * 1000 - Date.now();
    if (waitMs > 0) {
      throw new AppError(`Please wait ${Math.ceil(waitMs / 1000)}s before asking for a new code.`, 429, 'OTP_COOLDOWN');
    }
  }

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await PhoneOtp.findOneAndDelete({ phone });
  await PhoneOtp.create({
    phone,
    codeHash: hashCode(phone, code),
    expiresAt: new Date(Date.now() + env.OTP_TTL_MINUTES * 60_000)
  });

  try {
    const sent = await sendOtpSms(phone, code);
    const isNewUser = !(await User.exists({ phone }));
    return {
      phone,
      isNewUser,
      expiresInSeconds: env.OTP_TTL_MINUTES * 60,
      resendInSeconds: env.OTP_RESEND_SECONDS,
      demoCode: sent ? undefined : code
    };
  } catch (err) {
    await PhoneOtp.findOneAndDelete({ phone }); // do not leave a code nobody received
    throw err;
  }
}

export async function verifyPhoneOtp(input: {
  phone: string;
  code: string;
  name?: string;
}): Promise<{ user: SafeUser; token: string; isNewUser: boolean }> {
  assertDatabaseConnected();
  const phone = normalizePhone(input.phone);
  if (!phone) throw new AppError('Enter a valid mobile number.', 400, 'INVALID_PHONE');

  const bad = () => new AppError('That code is incorrect or has expired.', 401, 'OTP_INVALID');
  const record = await PhoneOtp.findOne({ phone });
  if (!record || record.expiresAt.getTime() < Date.now()) throw bad();
  if (record.attempts >= MAX_ATTEMPTS) {
    await record.deleteOne();
    throw new AppError('Too many wrong codes. Request a new code.', 429, 'OTP_TOO_MANY_ATTEMPTS');
  }

  const expected = Buffer.from(record.codeHash);
  const given = Buffer.from(hashCode(phone, input.code));
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    record.attempts += 1;
    await record.save();
    throw bad();
  }

  let user = await User.findOne({ phone });
  const isNewUser = !user;
  if (!user) {
    const name = input.name?.trim();
    // keep the code valid so the user can add their name and retry
    if (!name || name.length < 2) throw new AppError('Please enter your name to finish signing up.', 400, 'NAME_REQUIRED');
    user = await User.create({ name, phone });
  }
  await record.deleteOne(); // a code works once
  return { ...issueSession(user), isNewUser };
}
