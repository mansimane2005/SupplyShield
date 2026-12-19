import { Router } from 'express';
import {
  getPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePurchaseOrderStatus,
} from '../controllers/purchaseOrderController.js';

const router = Router();

router.route('/').get(getPurchaseOrders).post(createPurchaseOrder);
router.route('/:id').get(getPurchaseOrder);
router.patch('/:id/status', updatePurchaseOrderStatus);

export default router;
