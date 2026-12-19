import { Router } from 'express';
import {
  getAlerts,
  getAlertSummary,
  evaluateAlerts,
  getAlert,
  markAlertRead,
  dismissAlert,
  markAllRead,
} from '../controllers/alertController.js';

const router = Router();

// Static routes MUST be declared before /:id
router.get('/summary', getAlertSummary);
router.post('/evaluate', evaluateAlerts);
router.patch('/read-all', markAllRead);

router.get('/', getAlerts);
router.get('/:id', getAlert);
router.patch('/:id/read', markAlertRead);
router.patch('/:id/dismiss', dismissAlert);

export default router;
