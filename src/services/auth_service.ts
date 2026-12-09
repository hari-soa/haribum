import { randomBytes } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import config from '../config';
import * as userModel from '../models/user_model';
import { AuthProvider, AuthResponse } from '../types';
import { HttpError, isUniqueViolation } from '../utils/http_error';
import { signToken } from '../utils/jwt';
import { usernameIsValid } from './username_rules';

interface ProviderIdentity {
  email: string | null;
  providerId: string;
  displayName?: string;
  avatarUrl?: string;
}

const googleClient = new OAuth2Client(config.googleClientId);
const appleJwks = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

const verifyGoogleToken = async (idToken: string): Promise<ProviderIdentity> => {
  if (!config.googleClientId) {
    throw new ProviderNotConfiguredError('google');
  }
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: config.googleClientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || payload.email_verified === false) {
      throw new Error('Unverified Google identity');
    }
    return {
      email: payload.email ?? null,
      providerId: payload.sub,
      displayName: payload.name,
      avatarUrl: payload.picture,
    };
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError) {
      throw error;
    }
    throw new ProviderTokenError();
  }
};

const verifyAppleToken = async (idToken: string): Promise<ProviderIdentity> => {
  if (!config.appleClientId) {
    throw new ProviderNotConfiguredError('apple');
  }
  try {
    const { payload } = await jwtVerify(idToken, appleJwks, {
      issuer: 'https://appleid.apple.com',
      audience: config.appleClientId,
      algorithms: ['RS256'],
    });
    if (typeof payload.sub !== 'string' || !payload.sub) {
      throw new Error('Apple identity subject is missing');
    }
    return {
      email: typeof payload.email === 'string' ? payload.email : null,
      providerId: payload.sub,
    };
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError) {
      throw error;
    }
    throw new ProviderTokenError();
  }
};

const loginWithProvider = async (
  provider: AuthProvider,
  idToken: string
): Promise<AuthResponse> => {
  const identity = provider === 'google'
    ? await verifyGoogleToken(idToken)
    : await verifyAppleToken(idToken);
  let user = await userModel.findByProvider(provider, identity.providerId);

  for (let attempt = 0; !user && attempt < 3; attempt += 1) {
    try {
      user = await userModel.create({
        email: identity.email,
        username: `user_${randomBytes(8).toString('hex')}`,
        auth_provider: provider,
        provider_id: identity.providerId,
        display_name: identity.displayName,
        avatar_url: identity.avatarUrl,
      });
    } catch (error) {
      user = await userModel.findByProvider(provider, identity.providerId);
      if (!user && !isUniqueViolation(error)) {
        throw error;
      }
    }
  }

  if (!user) {
    throw new Error('Unable to allocate a unique username after retries');
  }
  return {
    access_token: signToken({ userId: user.id, email: user.email }),
    token_type: 'Bearer',
    expires_in: config.jwtExpiresIn,
    user,
  };
};

const setUsername = async (userId: string, username: unknown) => {
  if (typeof username !== 'string' || !usernameIsValid(username)) {
    throw new HttpError(400, 'invalid_username', 'Username must be 3-30 letters, digits, or underscores');
  }
  const existing = await userModel.findByUsername(username);
  if (existing && existing.id !== userId) {
    throw new HttpError(409, 'username_taken', 'That username is already in use');
  }
  const user = await userModel.setUsername(userId, username);
  if (!user) {
    throw new HttpError(404, 'user_not_found', 'User not found');
  }
  return user;
};

export class ProviderTokenError extends Error {
  constructor() {
    super('Provider ID token verification failed');
  }
}

export class ProviderNotConfiguredError extends Error {
  constructor(public readonly provider: AuthProvider) {
    super(`${provider} sign-in is not configured`);
  }
}

export { loginWithProvider, setUsername };
