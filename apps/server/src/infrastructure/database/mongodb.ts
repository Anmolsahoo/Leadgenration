import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { logger } from '../logging/logger.js';
import './models.js';

let connectPromise: Promise<void> | null = null;

export async function connectMongo(): Promise<void> {
  mongoose.set('strictQuery', true);
  mongoose.set('sanitizeFilter', true);

  if (env.MONGODB_URI.startsWith('mongodb+srv://')) {
    try {
      dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
    } catch (dnsErr) {
      logger.warn({ err: dnsErr }, 'Could not configure custom DNS servers for SRV resolution');
    }
  }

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
