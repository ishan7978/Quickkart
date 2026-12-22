import { NextFunction, Request, Response } from 'express';
import {
  getUserProfile,
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPasswordWithToken,
  updateUserPreferences
} from '../services/authService';
import { requestPhoneOtp, verifyPhoneOtp } from '../services/phoneAuthService';
import { AppError } from '../middleware/errorHandler';

export async function handleRegister(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await registerUser(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function handleLogin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await loginUser(req.body);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function handleMe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const user = await getUserProfile(req.user.sub);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function handleUpdatePreferences(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const user = await updateUserPreferences(req.user.sub, req.body);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function handleForgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await requestPasswordReset(req.body.email);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function handleResetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await resetPasswordWithToken(req.body.token, req.body.newPassword);
    res.status(200).json({
      success: true,
      data: { message: 'Password updated successfully.' }
    });
  } catch (err) {
    next(err);
  }
}

export async function handleRequestPhoneOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.status(200).json({ success: true, data: await requestPhoneOtp(req.body.phone) });
  } catch (err) {
    next(err);
  }
}

export async function handleVerifyPhoneOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await verifyPhoneOtp(req.body);
    res.status(result.isNewUser ? 201 : 200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
