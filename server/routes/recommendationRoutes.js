import {Router} from 'express';
import { list } from '../controllers/recommendationController.js';
import {authRequired} from '../middleware/authRequired.js';

const router=Router();

router.use(authRequired);
router.use((req,res,next) => {
    res.set('Cache-Control','private, no-store');
    next();
});

router.get('/',list);

export default router;