import { NextFunction, Request, Response } from 'express';
import { compareRides } from '../services/comparisonService';
import { getProviderStatusSnapshot } from '../providers';
import { getDatabaseStatus } from '../config/database';
import { ComparisonHistory } from '../models/ComparisonHistory';
import { AppError } from '../middleware/errorHandler';

export async function handleCompareRides(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await compareRides(req.body, req.user?.sub);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export function handleGetProviders(_req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: {
      providers: getProviderStatusSnapshot()
    }
  });
}

export async function handleGetHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    if (!getDatabaseStatus().connected) {
      throw new AppError(
        'Database unavailable: MongoDB is not configured or connected.',
        503,
        'DATABASE_UNAVAILABLE'
      );
    }

    const limit = Math.min(Number(req.query.limit) || 20, 50);
    const items = await ComparisonHistory.find({ userId: req.user.sub })
      .sort({ requestedAt: -1 })
      .limit(limit)
      .lean();

    res.status(200).json({
      success: true,
      data: {
        items: items.map((item) => ({
          id: item._id.toString(),
          pickup: item.pickup,
          destination: item.destination,
          status: item.status,
          currency: item.currency,
          providers: item.providers,
          summary: item.summary,
          requestedAt: item.requestedAt
        }))
      }
    });
  } catch (err) {
    next(err);
  }
}
