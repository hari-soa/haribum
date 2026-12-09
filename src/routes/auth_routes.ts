import { Router } from 'express';
import * as authController from '../controllers/auth_controller';
import authMiddleware from '../middlewares/auth';

const router = Router();

router.post('/google', authController.login('google'));
router.post('/apple', authController.login('apple'));
router.put('/username', authMiddleware, authController.setUsername);
router.get('/me', authMiddleware, authController.me);
router.put('/preferences', authMiddleware, authController.updatePreferences);

export default router;
