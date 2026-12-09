import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import * as albumService from '../services/album_service';
import { AlbumCategory } from '../types';

const create = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { name, category } = req.body;
    const album = await albumService.createAlbum(
      req.user.userId,
      name,
      category as AlbumCategory
    );
    res.status(201).json({ album });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create album';
    res.status(400).json({ error: message });
  }
};

const list = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const albums = await albumService.getUserAlbums(req.user.userId);
    res.status(200).json({ albums });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
};

const get = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { id } = req.params;
    const album = await albumService.getAlbum(id, req.user.userId);
    res.status(200).json({ album });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get album';
    const status = message.includes('not found') ? 404 : 403;
    res.status(status).json({ error: message });
  }
};

const update = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { id } = req.params;
    const { name, cover_url } = req.body;
    const album = await albumService.updateAlbum(id, req.user.userId, { name, cover_url });
    res.status(200).json({ album });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update album';
    res.status(400).json({ error: message });
  }
};

const invite = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { id } = req.params;
    const { username } = req.body;
    if (!username) {
      res.status(400).json({ error: 'username is required' });
      return;
    }
    const member = await albumService.inviteByUsername(id, req.user.userId, username);
    res.status(201).json({ member });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to invite';
    const status = message.includes('not found') ? 404 : 400;
    res.status(status).json({ error: message });
  }
};

const respondInvite = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { id } = req.params;
    const { accept } = req.body;
    if (typeof accept !== 'boolean') {
      res.status(400).json({ error: 'accept must be a boolean' });
      return;
    }
    const member = await albumService.respondToInvite(id, req.user.userId, accept);
    res.status(200).json({ member });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to respond';
    res.status(400).json({ error: message });
  }
};

export { create, list, get, update, invite, respondInvite };
