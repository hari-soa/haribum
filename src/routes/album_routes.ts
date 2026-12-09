import { Router } from 'express';
import * as albumController from '../controllers/album_controller';
import authMiddleware from '../middlewares/auth';

const router = Router();

router.use(authMiddleware);

router.post('/', albumController.create);
router.get('/', albumController.list);
router.get('/:id', albumController.get);
router.patch('/:id', albumController.update);
router.post('/:id/invite', albumController.invite);
router.post('/:id/respond', albumController.respondInvite);

export default router;
