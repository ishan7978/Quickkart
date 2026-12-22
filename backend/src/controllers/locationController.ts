import { NextFunction, Request, Response } from 'express';
import { reverseGeocode, searchLocations } from '../services/geocodingService';
import { getDatabaseStatus } from '../config/database';
import { SavedLocation } from '../models/SavedLocation';
import { AppError } from '../middleware/errorHandler';

export async function handleSearchLocations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = String(req.query.q ?? '').trim();
    const result = await searchLocations(query);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function handleReverseGeocode(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const result = await reverseGeocode(lat, lng);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function handleListSavedLocations(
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

    const items = await SavedLocation.find({ userId: req.user.sub })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: {
        locations: items.map((item) => ({
          id: item._id.toString(),
          label: item.label,
          address: item.address,
          latitude: item.latitude,
          longitude: item.longitude,
          source: item.source,
          createdAt: item.createdAt
        }))
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function handleCreateSavedLocation(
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

    const created = await SavedLocation.create({
      userId: req.user.sub,
      ...req.body
    });

    res.status(201).json({
      success: true,
      data: {
        location: {
          id: created._id.toString(),
          label: created.label,
          address: created.address,
          latitude: created.latitude,
          longitude: created.longitude,
          source: created.source,
          createdAt: created.createdAt
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function handleDeleteSavedLocation(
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

    const deleted = await SavedLocation.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.sub
    });

    if (!deleted) {
      throw new AppError('Saved location not found.', 404, 'LOCATION_NOT_FOUND');
    }

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}
