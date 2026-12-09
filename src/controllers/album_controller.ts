import { randomUUID } from 'crypto';
import { Response } from 'express';
import multer from 'multer';
import { AuthRequest } from '../middlewares/auth';
import * as albumService from '../services/album_service';
import * as mediaModel from '../models/media_model';
import { Media } from '../types';
import config from '../config';
import { mediaTypeForContentType, contentMatchesType, createMediaStorage, originalNameForStorage } from '../services/media_storage';
import { publishAlbumEvent, subscribeToAlbumEvents } from '../services/album_events';
import { HttpError, sendError } from '../utils/http_error';

const storage = createMediaStorage(config.mediaStorage, config.uploadDir);
const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileSize, files: 1, fields: 0, parts: 1 },
});

const publicMedia = (albumId: string, media: Media) => {
  const { storage_key: _storageKey, ...publicItem } = media;
  return {
    ...publicItem,
    url: media.storage_key
      ? `/albums/${albumId}/media/${media.id}/content`
      : media.url,
  };
};

const create = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const result = await albumService.createAlbum(
      req.user.userId,
      req.body?.name,
      req.body?.member_usernames
    );
    await publishAlbumEvent(result.album.id, 'invitation.created', {
      count: result.invitations.length,
    });
    res.status(201).json(result);
  } catch (error) {
    sendError(res, error);
  }
};

const list = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const albums = await albumService.getUserAlbums(req.user.userId);
    res.status(200).json({ albums });
  } catch (error) {
    sendError(res, error);
  }
};

const get = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const album = await albumService.getAlbum(req.params.album_id, req.user.userId);
    res.status(200).json({ album });
  } catch (error) {
    sendError(res, error);
  }
};

const update = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const album = await albumService.updateAlbum(
      req.params.album_id,
      req.user.userId,
      { name: req.body?.name }
    );
    await publishAlbumEvent(album.id, 'album.renamed', { name: album.name });
    res.status(200).json(album);
  } catch (error) {
    sendError(res, error);
  }
};

const invite = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const invitation = await albumService.inviteByUsername(
      req.params.album_id,
      req.user.userId,
      req.body?.username
    );
    await publishAlbumEvent(req.params.album_id, 'invitation.created', {
      invitation_id: invitation.id,
    });
    res.status(201).json(invitation);
  } catch (error) {
    sendError(res, error);
  }
};

const listMedia = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    await albumService.getAlbum(req.params.album_id, req.user.userId);
    const media = await mediaModel.findByAlbum(req.params.album_id);
    res.status(200).json({ media: media.map((item: Media) => publicMedia(req.params.album_id, item)) });
  } catch (error) {
    sendError(res, error);
  }
};

const uploadMedia = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    await albumService.getAlbum(req.params.album_id, req.user.userId);
    uploader.single('file')(req, res, async (uploadError: unknown) => {
      if (uploadError) {
        sendError(res, uploadError);
        return;
      }
      const file = req.file;
      if (!file || file.size === 0) {
        sendError(res, new HttpError(400, 'file_required', 'A non-empty multipart file field named file is required'));
        return;
      }
      const type = mediaTypeForContentType(file.mimetype);
      if (!type || !contentMatchesType(file.buffer, file.mimetype)) {
        sendError(res, new HttpError(415, 'unsupported_media_type', 'Only JPEG, PNG, GIF, WebP, MP4, QuickTime, and WebM files are supported'));
        return;
      }
      try {
        const mediaId = randomUUID();
        const filename = originalNameForStorage(file.originalname);
        const storageKey = await storage.save(file.buffer, filename);
        let media: Media;
        try {
          media = await mediaModel.create({
            id: mediaId,
            album_id: req.params.album_id,
            uploader_id: req.user!.userId,
            type: type === 'video' ? 'video' : 'photo',
            url: `/albums/${req.params.album_id}/media/${mediaId}/content`,
            storage_key: storageKey,
            filename,
            mime_type: file.mimetype,
            size_bytes: file.size,
          });
        } catch (error) {
          await storage.remove(storageKey);
          throw error;
        }
        const item = publicMedia(req.params.album_id, media);
        await publishAlbumEvent(req.params.album_id, 'media.created', { media: item });
        res.status(201).json(item);
      } catch (error) {
        sendError(res, error);
      }
    });
  } catch (error) {
    sendError(res, error);
  }
};

const deleteMedia = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    await albumService.getAlbum(req.params.album_id, req.user.userId);
    const media = await mediaModel.findById(req.params.media_id);
    if (!media || media.album_id !== req.params.album_id) {
      throw new HttpError(404, 'media_not_found', 'Media item not found');
    }
    if (media.uploader_id !== req.user.userId) {
      throw new HttpError(403, 'forbidden', 'Only the uploader can delete this media item');
    }
    await mediaModel.remove(media.id);
    if (media.storage_key) {
      await storage.remove(media.storage_key);
    }
    await publishAlbumEvent(req.params.album_id, 'media.deleted', { media_id: media.id });
    res.status(204).send();
  } catch (error) {
    sendError(res, error);
  }
};

const downloadMedia = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    await albumService.getAlbum(req.params.album_id, req.user.userId);
    const media = await mediaModel.findById(req.params.media_id);
    if (!media || media.album_id !== req.params.album_id || !media.storage_key) {
      throw new HttpError(404, 'media_not_found', 'Media item not found');
    }
    const file = await storage.read(media.storage_key);
    res.status(200)
      .type(media.mime_type)
      .setHeader('X-Content-Type-Options', 'nosniff')
      .setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(media.filename)}"`)
      .send(file);
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      sendError(res, new HttpError(404, 'media_file_not_found', 'Media file is unavailable'));
      return;
    }
    sendError(res, error);
  }
};

const events = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    await albumService.getAlbum(req.params.album_id, req.user.userId);
    let disconnected = false;
    let unsubscribe: (() => Promise<void>) | undefined;
    let heartbeat: NodeJS.Timeout | undefined;
    const cleanup = (): void => {
      disconnected = true;
      if (heartbeat) {
        clearInterval(heartbeat);
      }
      if (unsubscribe) {
        const close = unsubscribe;
        unsubscribe = undefined;
        void close().catch((error: unknown) => console.error('Failed to close album event stream', error));
      }
    };
    res.once('close', cleanup);
    const closeSubscription = await subscribeToAlbumEvents(
      req.params.album_id,
      (event) => res.write(`id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`),
      (error) => res.destroy(error)
    );
    if (disconnected) {
      await closeSubscription();
      return;
    }
    unsubscribe = closeSubscription;
    res.status(200).set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 3000\n\n');
    heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 25000);
  } catch (error) {
    sendError(res, error);
  }
};

export { create, list, get, update, invite, listMedia, uploadMedia, deleteMedia, downloadMedia, events };
