import { Router } from 'express';
import * as authController from '../controllers/auth_controller';
import authMiddleware from '../middlewares/auth';

const router = Router();

router.post('/login', authController.login);
router.post('/username', authMiddleware, authController.setUsername);
router.get('/me', authMiddleware, authController.me);

export default router;
