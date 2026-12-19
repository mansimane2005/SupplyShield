import { Router } from 'express';
import {
  getRecommendations,
  getRecommendationByProductId,
} from '../controllers/recommendationController.js';

const router = Router();

router.get('/', getRecommendations);
router.get('/:productId', getRecommendationByProductId);

export default router;
