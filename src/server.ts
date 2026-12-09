import app from './app';
import config from './config';
import pool from './database/pool';
import { startKeepAlive } from './services/keep_alive';

const server = app.listen(config.port, () => {
  console.log(`Haribum API listening on port ${config.port}`);
});

const stopKeepAlive = config.keepAliveUrl ? startKeepAlive(config.keepAliveUrl) : undefined;

const shutdown = (): void => {
  stopKeepAlive?.();
  server.close(() => {
    void pool.end().catch((error: unknown) => {
      console.error('Failed to close PostgreSQL pool', error);
      process.exitCode = 1;
    });
  });
  server.closeAllConnections();
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
