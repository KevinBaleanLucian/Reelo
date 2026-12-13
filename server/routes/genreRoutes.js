import {Router} from 'express';
import { listGenres } from '../controllers/genreController.js';
import { cachePublic } from '../middleware/cacheControl.js';

const router=Router();

router.use(cachePublic(86400));
router.get('/',listGenres);

export default router;