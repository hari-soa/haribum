import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const jwtSecret = required('JWT_TOKEN');
if (jwtSecret.length < 32) {
  throw new Error('JWT_TOKEN must contain at least 32 characters');
}

const dbPort = Number(process.env.DB_PORT || '5432');
if (!Number.isInteger(dbPort) || dbPort < 1) {
  throw new Error('DB_PORT must be a positive integer');
}

const maxFileSize = Number(process.env.MAX_MEDIA_SIZE_BYTES || '52428800');
if (!Number.isInteger(maxFileSize) || maxFileSize < 1) {
  throw new Error('MAX_MEDIA_SIZE_BYTES must be a positive integer');
}

const jwtExpiresIn = Number(process.env.JWT_EXPIRES_IN_SECONDS || '3600');
if (!Number.isInteger(jwtExpiresIn) || jwtExpiresIn < 1) {
  throw new Error('JWT_EXPIRES_IN_SECONDS must be a positive integer');
}

const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret,
  jwtExpiresIn,
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: dbPort,
    database: required('DB_NAME'),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
  },
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  appleClientId: process.env.APPLE_CLIENT_ID || '',
  keepAliveUrl: process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL || '',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  mediaStorage: process.env.MEDIA_STORAGE || 'local',
  uploadDir: path.resolve(process.env.MEDIA_LOCAL_PATH || './storage/media'),
  maxFileSize,
};

export default config;
