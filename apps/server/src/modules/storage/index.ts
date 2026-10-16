export * from './r2-storage.service.js';
export * from './cloudinary-storage.service.js';

import type { PresignAttachmentUploadResponse, VisitAttachmentStorageProvider } from '@leadsphere/contracts';
import { CloudinaryStorageService } from './cloudinary-storage.service.js';
import { R2StorageService } from './r2-storage.service.js';

export interface AttachmentStorageService {
  isConfigured(): boolean;
  getStorageProvider(): VisitAttachmentStorageProvider;
  generateStorageKey(visitId: string, category: string, filename: string): string;
  generatePresignedUploadUrl(
    storageKey: string,
    contentType: string,
    expiresInSeconds?: number,
  ): Promise<PresignAttachmentUploadResponse>;
  uploadBuffer(
    storageKey: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<{ storageKey: string; url: string; storageProvider: VisitAttachmentStorageProvider }>;
  deleteObject(storageKey: string): Promise<void>;
  resolveAttachmentUrl(storageKey?: string, storedUrl?: string): Promise<string>;
  getLocalFile(storageKey: string): Promise<Buffer | null>;
}

export function createStorageService(envConfig: {
  CLOUDINARY_CLOUD_NAME?: string | undefined;
  CLOUDINARY_API_KEY?: string | undefined;
  CLOUDINARY_API_SECRET?: string | undefined;
  CLOUDINARY_UPLOAD_PRESET?: string | undefined;
  CLOUDFLARE_R2_ACCOUNT_ID?: string | undefined;
  CLOUDFLARE_R2_ACCESS_KEY_ID?: string | undefined;
  CLOUDFLARE_R2_SECRET_ACCESS_KEY?: string | undefined;
  CLOUDFLARE_R2_BUCKET_NAME?: string | undefined;
  CLOUDFLARE_R2_PUBLIC_URL?: string | undefined;
  API_URL?: string | undefined;
}): AttachmentStorageService {
  if (
    envConfig.CLOUDINARY_CLOUD_NAME &&
    envConfig.CLOUDINARY_API_KEY &&
    envConfig.CLOUDINARY_API_SECRET
  ) {
    return new CloudinaryStorageService({
      cloudName: envConfig.CLOUDINARY_CLOUD_NAME,
      apiKey: envConfig.CLOUDINARY_API_KEY,
      apiSecret: envConfig.CLOUDINARY_API_SECRET,
      uploadPreset: envConfig.CLOUDINARY_UPLOAD_PRESET,
      apiUrl: envConfig.API_URL,
    });
  }

  if (
    envConfig.CLOUDFLARE_R2_ACCOUNT_ID &&
    envConfig.CLOUDFLARE_R2_ACCESS_KEY_ID &&
    envConfig.CLOUDFLARE_R2_SECRET_ACCESS_KEY &&
    envConfig.CLOUDFLARE_R2_BUCKET_NAME
  ) {
    return new R2StorageService({
      accountId: envConfig.CLOUDFLARE_R2_ACCOUNT_ID,
      accessKeyId: envConfig.CLOUDFLARE_R2_ACCESS_KEY_ID,
      secretAccessKey: envConfig.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
      bucketName: envConfig.CLOUDFLARE_R2_BUCKET_NAME,
      publicUrl: envConfig.CLOUDFLARE_R2_PUBLIC_URL,
      apiUrl: envConfig.API_URL,
    });
  }

  // Default to CloudinaryStorageService in LOCAL mode
  return new CloudinaryStorageService({
    apiUrl: envConfig.API_URL,
  });
}
