import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env, getJwtSecret } from '../config/env';
import { getDatabaseStatus } from '../config/database';
import { IUser, User } from '../models/User';
import { PasswordResetToken } from '../models/PasswordResetToken';
import { AppError } from '../middleware/errorHandler';

export interface SafeUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  preferredCurrency: string;
  themePreference: 'system' | 'light' | 'dark';
  createdAt: string;
}

export function assertDatabaseConnected(): void {
  const status = getDatabaseStatus();
  if (!status.connected) {
    throw new AppError(
      'Database unavailable: MongoDB is not configured or connected yet.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }
}

export function toSafeUser(user: IUser): SafeUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email ?? null,
    phone: user.phone ?? null,
    preferredCurrency: user.preferredCurrency,
    themePreference: user.themePreference,
    createdAt: user.createdAt.toISOString()
  };
}

function signAccessToken(user: IUser): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      phone: user.phone,
      name: user.name
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn']
    }
  );
}

export function issueSession(user: IUser): { user: SafeUser; token: string } {
  return { user: toSafeUser(user), token: signAccessToken(user) };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: SafeUser; token: string }> {
  assertDatabaseConnected();

  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);
  const created = await User.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash
  });

  return {
    user: toSafeUser(created),
    token: signAccessToken(created)
  };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: SafeUser; token: string }> {
  assertDatabaseConnected();

  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  return {
    user: toSafeUser(user),
    token: signAccessToken(user)
  };
}

export async function getUserProfile(userId: string): Promise<SafeUser> {
  assertDatabaseConnected();

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }
  return toSafeUser(user);
}

export async function updateUserPreferences(
  userId: string,
  updates: {
    name?: string;
    preferredCurrency?: string;
    themePreference?: 'system' | 'light' | 'dark';
  }
): Promise<SafeUser> {
  assertDatabaseConnected();

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  if (updates.name !== undefined) {
    user.name = updates.name.trim();
  }
  if (updates.preferredCurrency !== undefined) {
    user.preferredCurrency = updates.preferredCurrency.toUpperCase();
  }
  if (updates.themePreference !== undefined) {
    user.themePreference = updates.themePreference;
  }

  await user.save();
  return toSafeUser(user);
}

export async function requestPasswordReset(email: string): Promise<{
  accepted: true;
  emailDeliveryConfigured: false;
  message: string;
}> {
  assertDatabaseConnected();

  // Do not create a reset token until a real delivery adapter can send it to
  // the account owner. Creating an undisclosed token would leave an unusable,
  // misleading reset record in the database. Keep the response independent of
  // whether the submitted address belongs to an account.
  void email;

  return {
    accepted: true,
    emailDeliveryConfigured: false,
    message:
      'Reset request accepted, but password-reset email delivery is not implemented on this server yet. Contact the administrator to configure an email provider.'
  };
}

export async function resetPasswordWithToken(
  rawToken: string,
  newPassword: string
): Promise<void> {
  assertDatabaseConnected();

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const record = await PasswordResetToken.findOne({
    tokenHash,
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() }
  });

  if (!record) {
    throw new AppError(
      'Invalid or expired password reset token.',
      400,
      'RESET_TOKEN_INVALID'
    );
  }

  const user = await User.findById(record.userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);
  await user.save();

  record.usedAt = new Date();
  await record.save();
}
