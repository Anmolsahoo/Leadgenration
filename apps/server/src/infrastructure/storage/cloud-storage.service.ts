import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../config/env.js';
import { logger } from '../logging/logger.js';

export class CloudStorageService {
  private s3Client: S3Client | null = null;
  private bucket: string;
  private publicDomain?: string | undefined;
  private configured: boolean = false;

  constructor() {
    this.bucket = env.CLOUDFLARE_R2_BUCKET_NAME || 'leadsphere-attachments';
    this.publicDomain = env.CLOUDFLARE_R2_PUBLIC_URL;

    const accountId = env.CLOUDFLARE_R2_ACCOUNT_ID;
    const accessKeyId = env.CLOUDFLARE_R2_ACCESS_KEY_ID;
    const secretAccessKey = env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;

    if (accountId && accessKeyId && secretAccessKey) {
      try {
        this.s3Client = new S3Client({
          region: 'auto',
          endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
          credentials: {
            accessKeyId,
            secretAccessKey,
          },
        });
        this.configured = true;
        logger.info({ bucket: this.bucket }, 'Cloudflare R2 storage client initialized successfully');
      } catch (err) {
        logger.warn({ err }, 'Failed to initialize Cloudflare R2 client');
      }
    } else {
      logger.info('Cloud storage credentials not provided. Attachments will run in local/Base64 fallback mode.');
    }
  }

  public isConfigured(): boolean {
    return this.configured && this.s3Client !== null;
  }

  public getStorageProvider(): 'R2' | 'BASE64' {
    return this.isConfigured() ? 'R2' : 'BASE64';
  }

  public async generatePresignedUploadUrl(options: {
    key: string;
    mimeType: string;
    expiresInSeconds?: number;
  }): Promise<{ uploadUrl: string; publicUrl: string; storageKey: string }> {
    if (!this.s3Client || !this.configured) {
      throw new Error('Cloud storage is not configured.');
    }

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: options.key,
      ContentType: options.mimeType,
    });

    const expiresIn = options.expiresInSeconds ?? 900; // 15 minutes default
    const uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn });

    let publicUrl: string;
    if (this.publicDomain) {
      const base = this.publicDomain.replace(/\/+$/, '');
      publicUrl = `${base}/${options.key}`;
    } else {
      // If public domain is not set, generate a read signed URL with 7 days expiration
      const getCommand = new GetObjectCommand({
        Bucket: this.bucket,
        Key: options.key,
      });
      publicUrl = await getSignedUrl(this.s3Client, getCommand, { expiresIn: 60 * 60 * 24 * 7 });
    }

    return {
      uploadUrl,
      publicUrl,
      storageKey: options.key,
    };
  }

  public async deleteFile(key: string): Promise<boolean> {
    if (!this.s3Client || !this.configured) return false;
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      await this.s3Client.send(command);
      logger.info({ key }, 'Deleted object from Cloudflare R2 bucket');
      return true;
    } catch (err) {
      logger.warn({ err, key }, 'Failed to delete object from Cloudflare R2');
      return false;
    }
  }
}

export const cloudStorageService = new CloudStorageService();
