import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import * as authService from '../services/auth_service';
import { AuthProvider } from '../types';

const login = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { provider, id_token } = req.body;
    if (!provider || !id_token) {
      res.status(400).json({ error: 'provider and id_token are required' });
      return;
    }
    if (provider !== 'google' && provider !== 'apple') {
      res.status(400).json({ error: 'provider must be google or apple' });
      return;
    }
    const result = await authService.loginWithProvider(provider as AuthProvider, id_token);
    res.status(200).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Authentication failed';
    res.status(401).json({ error: message });
  }
};

const setUsername = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { username } = req.body;
    if (!username) {
      res.status(400).json({ error: 'username is required' });
      return;
    }
    const user = await authService.setUsername(req.user.userId, username);
    res.status(200).json({ user });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to set username';
    const status = message.includes('taken') ? 409 : 400;
    res.status(status).json({ error: message });
  }
};

const me = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const userModel = await import('../models/user_model');
    const user = await userModel.findById(req.user.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.status(200).json({ user });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
};

export { login, setUsername, me };
