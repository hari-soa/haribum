import { Router } from 'express';
import * as invitationController from '../controllers/invitations_controller';
import authMiddleware from '../middlewares/auth';
import validateUuidParams from '../middlewares/validate_uuid_params';

const router = Router();

router.use(authMiddleware);
router.get('/', invitationController.list);
router.post('/:invitation_id/accept', validateUuidParams('invitation_id'), invitationController.respond(true));
router.post('/:invitation_id/decline', validateUuidParams('invitation_id'), invitationController.respond(false));

export default router;
