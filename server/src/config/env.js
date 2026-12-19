import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: envPath });

const parsePort = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 65535) {
    return fallback;
  }
  return parsed;
};

const parseOrigins = (value) => {
  if (!value) {
    return ['http://localhost:5173'];
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV?.trim() || 'development',
  isProduction: process.env.NODE_ENV?.trim() === 'production',
  port: parsePort(process.env.PORT, 5000),
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
});
