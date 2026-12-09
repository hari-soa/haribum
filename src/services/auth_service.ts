import { OAuth2Client } from 'google-auth-library';
import config from '../config';
import * as userModel from '../models/user_model';
import { signToken } from '../utils/jwt';
import { AuthResponse, AuthProvider } from '../types';

const googleClient = new OAuth2Client(config.google.clientId);

const verifyGoogleToken = async (idToken: string) => {
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: config.google.clientId,
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.email || !payload.sub) {
    throw new Error('Invalid Google token');
  }
  return {
    email: payload.email,
    providerId: payload.sub,
    displayName: payload.name,
    avatarUrl: payload.picture,
  };
};

const verifyAppleToken = async (idToken: string) => {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Apple token');
  }
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
  if (!payload.sub || !payload.email) {
    throw new Error('Invalid Apple token payload');
  }
  return {
    email: payload.email as string,
    providerId: payload.sub as string,
    displayName: payload.name || undefined,
    avatarUrl: undefined,
  };
};

const loginWithProvider = async (
  provider: AuthProvider,
  idToken: string
): Promise<AuthResponse> => {
  let identity;
  if (provider === 'google') {
    identity = await verifyGoogleToken(idToken);
  } else {
    identity = await verifyAppleToken(idToken);
  }

  let user = await userModel.findByProvider(provider, identity.providerId);
  if (!user) {
    user = await userModel.findByEmail(identity.email);
    if (!user) {
      user = await userModel.create({
        email: identity.email,
        auth_provider: provider,
        provider_id: identity.providerId,
        display_name: identity.displayName,
        avatar_url: identity.avatarUrl,
      });
    }
  }

  const token = signToken({ userId: user.id, email: user.email });
  return {
    token,
    user,
    needs_username: !user.username,
  };
};

const setUsername = async (userId: string, username: string) => {
  const existing = await userModel.findByUsername(username);
  if (existing) {
    throw new Error('Username already taken');
  }
  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
    throw new Error('Username must be 3-30 characters, alphanumeric or underscore');
  }
  const user = await userModel.setUsername(userId, username);
  if (!user) {
    throw new Error('User not found');
  }
  return user;
};

export { loginWithProvider, setUsername };
