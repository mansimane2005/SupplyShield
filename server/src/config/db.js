import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_LABELS = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

let listenersRegistered = false;

const sanitizeMessage = (message = '') =>
  message.replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, '[REDACTED_MONGODB_URI]');

const classifyConnectionError = (error) => {
  const message = sanitizeMessage(error?.message || 'Unknown database error');
  const code = error?.code;

  if (code === 18 || code === 8000 || /authentication failed|bad auth/i.test(message)) {
    return `Authentication failed. Check your MongoDB Atlas username/password and URL-encode any special characters. (${message})`;
  }

  if (code === 'ENOTFOUND' || code === 'ECONNREFUSED' || /querySrv|ENOTFOUND/i.test(message)) {
    return `DNS/SRV lookup failed for the MongoDB host. Verify your Atlas cluster address and internet/DNS connectivity. (${message})`;
  }

  if (error?.name === 'MongooseServerSelectionError') {
    return `Could not reach the MongoDB cluster. Verify your MongoDB Atlas Network Access (IP allowlist) and cluster status. (${message})`;
  }

  return message;
};

const validateMongoUri = (uri) => {
  if (!uri) {
    throw new Error(
      'MONGODB_URI is missing. Configure it in server/.env before starting the server.'
    );
  }

  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    throw new Error(
      'MONGODB_URI has an invalid protocol. It must start with "mongodb://" or "mongodb+srv://".'
    );
  }

  if (/<[^>]+>/.test(uri)) {
    throw new Error(
      'MONGODB_URI still contains placeholder text (e.g. <password>). Replace it in server/.env with your actual credentials.'
    );
  }
};

const registerConnectionListeners = () => {
  if (listenersRegistered) {
    return;
  }
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log('[DB] MongoDB connected successfully.');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('[DB] MongoDB reconnected.');
  });

  mongoose.connection.on('error', (error) => {
    console.error(`[DB] MongoDB runtime error: ${classifyConnectionError(error)}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected.');
  });
};

export const getDatabaseStatus = () => {
  if (!env.mongodbUri) {
    return 'not_configured';
  }
  return READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown';
};

export const getDatabaseHealth = () => {
  const readyState = mongoose.connection.readyState;
  const status = getDatabaseStatus();
  const connected = readyState === 1;

  return {
    status,
    connected,
    readyState,
    ...(connected && mongoose.connection.name ? { name: mongoose.connection.name } : {}),
  };
};

export const connectDatabase = async () => {
  validateMongoUri(env.mongodbUri);

  mongoose.set('strictQuery', true);
  registerConnectionListeners();

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
    return mongoose.connection;
  } catch (error) {
    const diagnostic = classifyConnectionError(error);
    console.error(`[DB] MongoDB connection failed: ${diagnostic}`);
    throw new Error(`MongoDB connection failed: ${diagnostic}`);
  }
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};
