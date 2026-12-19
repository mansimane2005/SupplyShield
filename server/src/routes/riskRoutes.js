import { Router } from 'express';
import {
  getRisks,
  getRiskSummary,
  getProductRisk,
} from '../controllers/riskController.js';

const router = Router();

// Note: /summary MUST be declared before /:productId
router.get('/summary', getRiskSummary);
router.get('/', getRisks);
router.get('/:productId', getProductRisk);

export default router;
