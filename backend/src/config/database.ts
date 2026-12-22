import mongoose from 'mongoose';
import { env } from './env';
import { logger } from './logger';

let isConnected = false;

export async function connectDatabase(): Promise<boolean> {
  if (!env.MONGODB_URI) {
    logger.warn(
      'MONGODB_URI is not configured. Database-backed features (auth persistence, saved locations, history) will be unavailable until connected.'
    );
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      dbName: env.MONGODB_DB_NAME,
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 20000
    });

    // email is now optional (phone-only accounts): rebuild User indexes so email/phone are unique + sparse
    try {
      const { User } = await import('../models/User');
      await User.syncIndexes();
    } catch (err) {
      logger.warn({ err }, 'Could not sync User indexes');
    }

    isConnected = true;
    logger.info({ dbName: env.MONGODB_DB_NAME }, 'Connected to MongoDB');

    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      logger.warn('MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      isConnected = true;
      logger.info('MongoDB reconnected');
    });

    return true;
  } catch (err) {
    isConnected = false;
    logger.error({ err }, 'Failed to connect to MongoDB');
    return false;
  }
}

export function getDatabaseStatus(): {
  configured: boolean;
  connected: boolean;
  readyState: number;
} {
  return {
    configured: Boolean(env.MONGODB_URI),
    connected: isConnected && mongoose.connection.readyState === 1,
    readyState: mongoose.connection.readyState
  };
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}
