import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { JwtPayload } from '../types';
import { HttpError, sendError } from '../utils/http_error';

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendError(res, new HttpError(401, 'unauthorized', 'Authentication is required'));
    return;
  }
  const token = authHeader.split(' ')[1];
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    sendError(res, new HttpError(401, 'invalid_token', 'The access token is invalid or expired'));
  }
};

export default authMiddleware;
