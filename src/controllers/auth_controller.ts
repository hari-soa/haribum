import { Request, Response } from 'express';
import { AuthProvider, User } from '../types';
import * as authService from '../services/auth_service';
import * as userModel from '../models/user_model';
import { AuthRequest } from '../middlewares/auth';
import { HttpError, isUniqueViolation, sendError } from '../utils/http_error';
import { ProviderNotConfiguredError, ProviderTokenError } from '../services/auth_service';

const publicUser = (user: User): Omit<User, 'provider_id'> => {
  const { provider_id: _providerId, ...profile } = user;
  return profile;
};

const login = (provider: AuthProvider) => async (
  req: Request,
  res: Response
): Promise<void> => {
  const { id_token: idToken } = req.body ?? {};
  if (typeof idToken !== 'string' || !idToken) {
    sendError(res, new HttpError(400, 'invalid_request', 'id_token is required'));
    return;
  }
  try {
    const result = await authService.loginWithProvider(provider, idToken);
    res.status(200).json({ ...result, user: publicUser(result.user) });
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError) {
      sendError(res, new HttpError(503, 'provider_not_configured', `${error.provider} sign-in is not configured on this server`));
      return;
    }
    if (error instanceof ProviderTokenError) {
      sendError(res, new HttpError(401, 'invalid_provider_token', 'The provider ID token is invalid'));
      return;
    }
    sendError(res, error);
  }
};

const setUsername = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const user = await authService.setUsername(req.user.userId, req.body?.username);
    res.status(200).json(publicUser(user));
  } catch (error) {
    if (isUniqueViolation(error)) {
      sendError(res, new HttpError(409, 'username_taken', 'That username is already in use'));
      return;
    }
    sendError(res, error);
  }
};

const me = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  try {
    const user = await userModel.findById(req.user.userId);
    if (!user) {
      sendError(res, new HttpError(404, 'user_not_found', 'User not found'));
      return;
    }
    res.status(200).json({ user: publicUser(user) });
  } catch (error) {
    sendError(res, error);
  }
};

const updatePreferences = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  const { theme_preference: theme, custom_theme: customTheme } = req.body ?? {};
  if (!['light', 'dark', 'system', 'custom'].includes(theme)) {
    sendError(res, new HttpError(400, 'invalid_theme', 'theme_preference must be light, dark, system, or custom'));
    return;
  }
  if (customTheme !== undefined &&
      (!customTheme || typeof customTheme !== 'object' || Array.isArray(customTheme))) {
    sendError(res, new HttpError(400, 'invalid_custom_theme', 'custom_theme must be an object'));
    return;
  }
  if (theme === 'custom' && (!customTheme || typeof customTheme !== 'object' || Array.isArray(customTheme))) {
    sendError(res, new HttpError(400, 'invalid_custom_theme', 'custom_theme must be an object when theme_preference is custom'));
    return;
  }
  try {
    const user = await userModel.updateTheme(req.user.userId, theme, customTheme);
    if (!user) {
      sendError(res, new HttpError(404, 'user_not_found', 'User not found'));
      return;
    }
    res.status(200).json(publicUser(user));
  } catch (error) {
    sendError(res, error);
  }
};

export { login, setUsername, me, updatePreferences };
