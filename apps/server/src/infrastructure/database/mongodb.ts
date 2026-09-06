import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { logger } from '../logging/logger.js';
import './models.js';

let connectPromise: Promise<void> | null = null;

export async function connectMongo(): Promise<void> {
  mongoose.set('strictQuery', true);
  mongoose.set('sanitizeFilter', true);

  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: env.NODE_ENV !== 'production',
    serverSelectionTimeoutMS: 10_000,
  });

  logger.info('MongoDB connected');
}

export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}

export async function ensureMongoConnected(): Promise<void> {
  if (isMongoConnected()) {
    return;
  }

  if (!connectPromise) {
    connectPromise = connectMongo().catch((error) => {
      connectPromise = null;
      throw error;
    });
  }

  await connectPromise;
}
