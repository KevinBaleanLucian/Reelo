import { Router } from 'express';
import { accept, decline, remove, requests, send } from '../controllers/friendController.js';
import { authRequired } from '../middleware/authRequired.js';
import { validateRequest } from '../middleware/validate.js';
import { usernameSchemas } from '../validators/userValidators.js';
import { friendRequestLimiter } from '../middleware/rateLimits.js';

const router = Router();

router.use(authRequired);
router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

router.get('/requests', requests);
router.put('/:username',friendRequestLimiter, validateRequest(usernameSchemas), send);
router.post('/:username/accept', validateRequest(usernameSchemas), accept);
router.post('/:username/decline', validateRequest(usernameSchemas), decline);
router.delete('/:username', validateRequest(usernameSchemas), remove);

export default router;