import jwt from 'jsonwebtoken';
import config from '../config';
import { JwtPayload } from '../types';

const signToken = (payload: JwtPayload): string => {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
};

const verifyToken = (token: string): JwtPayload => {
  const payload = jwt.verify(token, config.jwtSecret);
  if (
    typeof payload === 'string'
    || typeof payload.userId !== 'string'
    || (payload.email !== undefined && payload.email !== null && typeof payload.email !== 'string')
  ) {
    throw new Error('Invalid JWT payload');
  }
  return {
    userId: payload.userId,
    email: typeof payload.email === 'string' ? payload.email : null,
  };
};

export { signToken, verifyToken };
