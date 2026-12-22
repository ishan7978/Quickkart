import { Router } from 'express';
import { z } from 'zod';
import { handleAskAssistant } from '../controllers/assistantController';
import { optionalAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

const askSchema = z.object({
  question: z.string().trim().min(1, 'Question is required').max(600),
  comparison: z.record(z.unknown()).optional(),
  trip: z
    .object({
      pickup: z.string().max(200),
      destination: z.string().max(200),
      distanceKm: z.number().min(0).max(5000),
      durationMinutes: z.number().min(0).max(100000),
      options: z
        .array(
          z.object({
            name: z.string().max(80),
            fuelType: z.string().max(30),
            fare: z.number().min(0).max(1000000)
          })
        )
        .max(12),
      note: z.string().max(400).optional(),
      routeSource: z.string().max(20).optional()
    })
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000)
      })
    )
    .max(12)
    .optional()
});

router.post(
  '/ask',
  optionalAuth,
  validateRequest({ body: askSchema }),
  handleAskAssistant
);

export default router;
