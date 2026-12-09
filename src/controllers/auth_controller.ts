import { Request, Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import * as userModel from '../models/user_model';
import * as authService from '../services/auth_service';
import {
  InvalidUsernameError,
  ProviderTokenError,
  UsernameTakenError,
  UserNotFoundError,
} from '../services/auth_service';
import { User } from '../types';

const publicUser = (user: User): Omit<User, 'provider_id'> => {
  const { provider_id: _providerId, ...profile } = user;
  return profile;
};

const login = async (req: Request, res: Response): Promise<void> => {
  const { provider, id_token: idToken } = req.body ?? {};
  if (provider !== 'google' && provider !== 'apple') {
    res.status(400).json({ error: 'provider must be google or apple' });
    return;
  }
  if (typeof idToken !== 'string' || !idToken) {
    res.status(400).json({ error: 'id_token is required' });
    return;
  }

  try {
    const result = await authService.loginWithProvider(provider, idToken);
    res.status(200).json({
      ...result,
      user: publicUser(result.user),
    });
  } catch (error) {
    if (error instanceof ProviderTokenError) {
      res.status(401).json({ error: 'Provider ID token is invalid' });
      return;
    }
    console.error('Authentication login failed', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const setUsername = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const user = await authService.setUsername(req.user.userId, req.body?.username);
    res.status(200).json({ user: publicUser(user) });
  } catch (error) {
    if (error instanceof InvalidUsernameError) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (error instanceof UsernameTakenError) {
      res.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof UserNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    console.error('Username update failed', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const me = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const user = await userModel.findById(req.user.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.status(200).json({ user: publicUser(user) });
  } catch (error) {
    console.error('User profile lookup failed', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export { login, setUsername, me };
