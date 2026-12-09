import { Response } from 'express';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export const sendError = (response: Response, error: unknown): void => {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'LIMIT_FILE_SIZE') {
    response.status(413).json({ error: { code: 'file_too_large', message: 'Upload exceeds the configured file size limit' } });
    return;
  }
  if (typeof error === 'object' && error !== null && 'code' in error &&
      ['LIMIT_FILE_COUNT', 'LIMIT_FIELD_COUNT', 'LIMIT_FIELD_KEY', 'LIMIT_FIELD_VALUE', 'LIMIT_PART_COUNT', 'LIMIT_UNEXPECTED_FILE'].includes(String(error.code))) {
    response.status(400).json({ error: { code: 'invalid_upload', message: 'Upload must contain exactly one file field named file' } });
    return;
  }
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (isUniqueViolation(error)) {
    response.status(409).json({ error: { code: 'conflict', message: 'The requested value conflicts with existing data' } });
    return;
  }
  console.error('Unhandled request error', error);
  response.status(500).json({ error: { code: 'internal_error', message: 'An unexpected error occurred' } });
};

export const isUniqueViolation = (error: unknown): error is { code: string } =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
