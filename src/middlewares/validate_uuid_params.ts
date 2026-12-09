import { NextFunction, Request, Response } from 'express';
import { HttpError, sendError } from '../utils/http_error';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const validateUuidParams = (...parameterNames: string[]) => (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  for (const parameterName of parameterNames) {
    const value = req.params[parameterName];
    if (value !== undefined && !uuidPattern.test(value)) {
      sendError(res, new HttpError(400, 'invalid_identifier', `${parameterName} must be a UUID`));
      return;
    }
  }
  next();
};

export default validateUuidParams;
