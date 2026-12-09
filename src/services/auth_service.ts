import { OAuth2Client } from 'google-auth-library';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import config from '../config';
import * as userModel from '../models/user_model';
import { AuthProvider, AuthResponse, User } from '../types';
import { signToken } from '../utils/jwt';
import { usernameIsValid } from './username_rules';

interface ProviderIdentity {
  email: string | null;
  providerId: string;
  displayName?: string;
  avatarUrl?: string;
}

class ProviderTokenError extends Error {
  constructor() {
    super('Provider ID token verification failed');
  }
}

class InvalidUsernameError extends Error {
  constructor() {
    super('Username must be 3-30 letters, digits, or underscores');
  }
}

class UsernameTakenError extends Error {
  constructor() {
    super('Username already taken');
  }
}

class UserNotFoundError extends Error {
  constructor() {
    super('User not found');
  }
}

const googleClient = new OAuth2Client(config.google.clientId);
const appleJwks = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

const verifyGoogleToken = async (idToken: string): Promise<ProviderIdentity> => {
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: config.google.clientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub) {
      throw new ProviderTokenError();
    }
    return {
      email: payload.email_verified === true ? payload.email ?? null : null,
      providerId: payload.sub,
      displayName: payload.name,
      avatarUrl: payload.picture,
    };
  } catch {
    throw new ProviderTokenError();
  }
};

const verifyAppleToken = async (
  idToken: string,
  jwks: Parameters<typeof jwtVerify>[1] = appleJwks,
  audience = config.apple.clientId
): Promise<ProviderIdentity> => {
  try {
    const { payload } = await jwtVerify(idToken, jwks, {
      issuer: 'https://appleid.apple.com',
      audience,
      algorithms: ['RS256'],
    });
    if (typeof payload.sub !== 'string' || !payload.sub) {
      throw new ProviderTokenError();
    }
    return {
      email: typeof payload.email === 'string' ? payload.email : null,
      providerId: payload.sub,
    };
  } catch {
    throw new ProviderTokenError();
  }
};

const isUniqueViolation = (error: unknown): boolean => (
  typeof error === 'object'
  && error !== null
  && 'code' in error
  && error.code === '23505'
);

const loginWithProvider = async (
  provider: AuthProvider,
  idToken: string
): Promise<AuthResponse> => {
  const identity = provider === 'google'
    ? await verifyGoogleToken(idToken)
    : await verifyAppleToken(idToken);
  let user = await userModel.findByProvider(provider, identity.providerId);

  if (!user) {
    try {
      user = await userModel.create({
        email: identity.email,
        auth_provider: provider,
        provider_id: identity.providerId,
        display_name: identity.displayName,
        avatar_url: identity.avatarUrl,
      });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      user = await userModel.findByProvider(provider, identity.providerId);
      if (!user) {
        throw error;
      }
    }
  }

  const token = signToken({ userId: user.id, email: user.email });
  return {
    token,
    user,
    needs_username: !user.username,
  };
};

const setUsername = async (userId: string, username: unknown): Promise<User> => {
  if (typeof username !== 'string' || !usernameIsValid(username)) {
    throw new InvalidUsernameError();
  }

  const existing = await userModel.findByUsername(username);
  if (existing && existing.id !== userId) {
    throw new UsernameTakenError();
  }

  let user: User | null;
  try {
    user = await userModel.setUsername(userId, username);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new UsernameTakenError();
    }
    throw error;
  }
  if (!user) {
    throw new UserNotFoundError();
  }
  return user;
};

export {
  InvalidUsernameError,
  ProviderTokenError,
  UsernameTakenError,
  UserNotFoundError,
  loginWithProvider,
  setUsername,
  verifyAppleToken,
};
