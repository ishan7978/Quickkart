import { Router } from 'express';
import { z } from 'zod';
import {
  handleCreateSavedLocation,
  handleDeleteSavedLocation,
  handleListSavedLocations,
  handleReverseGeocode,
  handleSearchLocations
} from '../controllers/locationController';
import { requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

const searchQuerySchema = z.object({
  q: z.string().trim().min(2, 'Search query must be at least 2 characters').max(200)
});

const reverseQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lng: z.coerce.number().finite().min(-180).max(180)
});

const savedLocationSchema = z.object({
  label: z.string().trim().min(1).max(40),
  address: z.string().trim().min(2).max(300),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  source: z.enum(['gps', 'manual', 'google_maps', 'openstreetmap']).optional()
});

const idParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid location ID')
});

router.get(
  '/search',
  validateRequest({ query: searchQuerySchema }),
  handleSearchLocations
);

router.get(
  '/reverse',
  validateRequest({ query: reverseQuerySchema }),
  handleReverseGeocode
);

router.get('/saved', requireAuth, handleListSavedLocations);

router.post(
  '/saved',
  requireAuth,
  validateRequest({ body: savedLocationSchema }),
  handleCreateSavedLocation
);

router.delete(
  '/saved/:id',
  requireAuth,
  validateRequest({ params: idParamSchema }),
  handleDeleteSavedLocation
);

export default router;
