import { Router } from 'express';
import {
  getHealth,
  getIntegrationsStatus,
  getReadiness
} from '../controllers/healthController';

const router = Router();

router.get('/', getHealth);
router.get('/ready', getReadiness);
router.get('/integrations', getIntegrationsStatus);

export default router;
