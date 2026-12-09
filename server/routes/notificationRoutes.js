import { Router } from 'express';
import { authRequired } from '../middleware/authRequired.js';
import * as notifications from '../controllers/notificationController.js';

const router = Router();

router.use(authRequired, (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

router.get('/', notifications.list);
router.get('/unread', notifications.unread);
router.post('/read', notifications.read);

export default router;