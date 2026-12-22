import { Router } from 'express';
import healthRoutes from './healthRoutes';
import authRoutes from './authRoutes';
import comparisonRoutes from './comparisonRoutes';
import locationRoutes from './locationRoutes';
import assistantRoutes from './assistantRoutes';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/rides', comparisonRoutes);
apiRouter.use('/locations', locationRoutes);
apiRouter.use('/assistant', assistantRoutes);

export default apiRouter;
