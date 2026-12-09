import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import * as albumService from '../services/album_service';
import { publishAlbumEvent } from '../services/album_events';
import { HttpError, sendError } from '../utils/http_error';

const list = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const invitations = await albumService.getUserInvitations(req.user.userId);
    res.status(200).json({ invitations });
  } catch (error) {
    sendError(res, error);
  }
};

const respond = (accept: boolean) => async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const invitation = await albumService.respondToInvite(
      req.params.invitation_id,
      req.user.userId,
      accept
    );
    await publishAlbumEvent(
      invitation.album_id,
      accept ? 'invitation.accepted' : 'invitation.declined',
      { invitation_id: invitation.id }
    );
    res.status(200).json(invitation);
  } catch (error) {
    sendError(res, error);
  }
};

export { list, respond };
