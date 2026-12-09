import jwt from 'jsonwebtoken';
import config from '../config';
import { JwtPayload } from '../types';

const signToken = (payload: JwtPayload): string => {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
};

const verifyToken = (token: string): JwtPayload => {
  const payload = jwt.verify(token, config.jwtSecret);
  if (typeof payload === 'string' || typeof payload.userId !== 'string') {
    throw new Error('Invalid JWT payload');
  }
  return payload as JwtPayload;
};

export { signToken, verifyToken };
