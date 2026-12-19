import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import productRoutes from './productRoutes.js';
import supplierRoutes from './supplierRoutes.js';
import riskRoutes from './riskRoutes.js';
import recommendationRoutes from './recommendationRoutes.js';
import purchaseOrderRoutes from './purchaseOrderRoutes.js';
import alertRoutes from './alertRoutes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/products', productRoutes);
apiRouter.use('/suppliers', supplierRoutes);
apiRouter.use('/risks', riskRoutes);
apiRouter.use('/recommendations', recommendationRoutes);
apiRouter.use('/purchase-orders', purchaseOrderRoutes);
apiRouter.use('/alerts', alertRoutes);

export default apiRouter;
