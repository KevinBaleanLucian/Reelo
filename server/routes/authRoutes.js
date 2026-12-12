import {Router} from 'express';
import { register,login,getMe } from '../controllers/authController.js';
import { validate } from '../middleware/validate.js';
import { registerSchema,loginSchema } from '../validators/authValidators.js';
import { authRequired } from '../middleware/authRequired.js';
import { loginAccountLimiter,loginIpLimiter,registerLimiter } from '../middleware/rateLimits.js';

const router=Router();

router.post('/register',registerLimiter,validate(registerSchema),register);
router.post('/login',loginIpLimiter,loginAccountLimiter,validate(loginSchema),login);
router.get('/me',authRequired,getMe);

export default router;