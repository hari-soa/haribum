import express, { ErrorRequestHandler } from 'express';
import cors from 'cors';
import authRoutes from './routes/auth_routes';
import albumRoutes from './routes/album_routes';
import invitationRoutes from './routes/invitation_routes';
import config from './config';
import { HttpError, sendError } from './utils/http_error';

const app = express();

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '32kb' }));

app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/auth', authRoutes);
app.use('/albums', albumRoutes);
app.use('/invitations', invitationRoutes);

app.use((_req, res) => {
  sendError(res, new HttpError(404, 'not_found', 'Route not found'));
});

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.parse.failed') {
    sendError(res, new HttpError(400, 'invalid_json', 'Request body must contain valid JSON'));
    return;
  }
  if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.too.large') {
    sendError(res, new HttpError(413, 'request_too_large', 'Request body exceeds the configured size limit'));
    return;
  }
  sendError(res, error);
};

app.use(errorHandler);

export default app;
