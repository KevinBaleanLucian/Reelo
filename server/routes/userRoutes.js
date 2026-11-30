import { Router } from 'express';
import { friends,profile, reviews, updateMe } from '../controllers/userController.js';
import { authOptional } from '../middleware/authOptional.js';
import { authRequired } from '../middleware/authRequired.js';
import { validate, validateRequest } from '../middleware/validate.js';
import { userFriendsSchemas,updateProfileSchema, userReviewsSchemas, usernameSchemas } from '../validators/userValidators.js';

const router = Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

router.patch('/me', authRequired, validate(updateProfileSchema), updateMe);
router.get('/:username', authOptional, validateRequest(usernameSchemas), profile);
router.get('/:username/reviews', authOptional, validateRequest(userReviewsSchemas), reviews);
router.get('/:username/friends', authOptional, validateRequest(userFriendsSchemas), friends);

export default router;