import { Router } from 'express';
import { z } from 'zod';
import {
  handleCompareRides,
  handleGetHistory,
  handleGetProviders
} from '../controllers/comparisonController';
import { getFareQuote } from '../services/quoteService';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

const pointSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  address: z.string().trim().max(300).optional()
});

const compareSchema = z.object({
  pickup: pointSchema,
  destination: pointSchema,
  currency: z.string().trim().length(3).optional()
});

router.get('/providers', handleGetProviders);

router.post(
  '/compare',
  optionalAuth,
  validateRequest({ body: compareSchema }),
  handleCompareRides
);

router.post(
  '/quote',
  validateRequest({ body: z.object({ pickup: pointSchema, destination: pointSchema }) }),
  async (req, res, next) => {
    try {
      const data = await getFareQuote(req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/history', requireAuth, handleGetHistory);

export default router;
