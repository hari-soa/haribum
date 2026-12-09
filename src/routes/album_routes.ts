import { Router } from 'express';
import * as albumController from '../controllers/album_controller';
import authMiddleware from '../middlewares/auth';
import validateUuidParams from '../middlewares/validate_uuid_params';

const router = Router();

router.use(authMiddleware);
router.get('/', albumController.list);
router.post('/', albumController.create);
router.patch('/:album_id', validateUuidParams('album_id'), albumController.update);
router.get('/:album_id', validateUuidParams('album_id'), albumController.get);
router.post('/:album_id/invitations', validateUuidParams('album_id'), albumController.invite);
router.get('/:album_id/media', validateUuidParams('album_id'), albumController.listMedia);
router.post('/:album_id/media', validateUuidParams('album_id'), albumController.uploadMedia);
router.delete(
  '/:album_id/media/:media_id',
  validateUuidParams('album_id', 'media_id'),
  albumController.deleteMedia
);
router.get(
  '/:album_id/media/:media_id/content',
  validateUuidParams('album_id', 'media_id'),
  albumController.downloadMedia
);
router.get('/:album_id/events', validateUuidParams('album_id'), albumController.events);

export default router;
