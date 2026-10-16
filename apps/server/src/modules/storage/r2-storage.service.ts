import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { VisitAttachmentStorageProvider } from '@leadsphere/contracts';

export interface R2StorageConfig {
  accountId?: string | undefined;
  accessKeyId?: string | undefined;
  secretAccessKey?: string | undefined;
  bucketName?: string | undefined;
  publicUrl?: string | undefined;
  localUploadDir?: string | undefined;
  apiUrl?: string | undefined;
}

export interface PresignedUploadResult {
  uploadUrl: string;
  storageKey: string;
  publicUrl?: string | undefined;
  storageProvider: VisitAttachmentStorageProvider;
}

export class R2StorageService {
  private readonly s3Client: S3Client | null = null;
  private readonly isR2Configured: boolean = false;
  private readonly bucketName: string;
  private readonly publicUrl: string;
  private readonly localUploadDir: string;
  private readonly apiUrl: string;

  constructor(config: R2StorageConfig) {
    this.bucketName = config.bucketName || '';
    this.publicUrl = (config.publicUrl || '').replace(/\/+$/, '');
    this.localUploadDir = config.localUploadDir || path.resolve(process.cwd(), 'uploads');
    this.apiUrl = (config.apiUrl || 'http://localhost:4100').replace(/\/+$/, '');

    if (
      config.accountId &&
      config.accessKeyId &&
      config.secretAccessKey &&
      config.bucketName
    ) {
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      });
      this.isR2Configured = true;
    }
  }

  public isConfigured(): boolean {
    return this.isR2Configured;
  }

  public getStorageProvider(): VisitAttachmentStorageProvider {
    return this.isR2Configured ? 'CLOUDFLARE_R2' : 'LOCAL';
  }

  /**
   * Sanitizes filename and constructs standard storage path:
   * visits/{visitId}/{category}/{timestamp}-{random}-{filename}
   */
  public generateStorageKey(visitId: string, category: string, filename: string): string {
    const cleanFilename = filename
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_')
      .replace(/_{2,}/g, '_');
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    return `visits/${visitId}/${category.toLowerCase()}/${Date.now()}-${randomSuffix}-${cleanFilename}`;
  }

  /**
   * Generates a pre-signed PUT URL for direct browser-to-Cloudflare R2 upload (zero backend RAM).
   * Falls back to local upload endpoint when Cloudflare R2 is not configured.
   */
  public async generatePresignedUploadUrl(
    storageKey: string,
    contentType: string,
    expiresInSeconds = 900,
  ): Promise<PresignedUploadResult> {
    if (this.isR2Configured && this.s3Client) {
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: storageKey,
        ContentType: contentType,
      });

      const uploadUrl = await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });

      const publicUrl = this.publicUrl ? `${this.publicUrl}/${storageKey}` : undefined;

      return {
        uploadUrl,
        storageKey,
        publicUrl,
        storageProvider: 'CLOUDFLARE_R2',
      };
    }

    // Local fallback for development
    const uploadUrl = `${this.apiUrl}/api/v1/field-ops/storage/upload?key=${encodeURIComponent(storageKey)}`;
    const publicUrl = `${this.apiUrl}/api/v1/field-ops/storage/file/${encodeURIComponent(storageKey)}`;

    return {
      uploadUrl,
      storageKey,
      publicUrl,
      storageProvider: 'LOCAL',
    };
  }

  /**
   * Direct binary upload to Cloudflare R2 or local storage
   */
  public async uploadBuffer(
    storageKey: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<{ storageKey: string; url: string; storageProvider: VisitAttachmentStorageProvider }> {
    if (this.isR2Configured && this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: storageKey,
          Body: buffer,
          ContentType: contentType,
        }),
      );

      const url = this.publicUrl
        ? `${this.publicUrl}/${storageKey}`
        : await this.generatePresignedDownloadUrl(storageKey, 86400 * 7);

      return {
        storageKey,
        url,
        storageProvider: 'CLOUDFLARE_R2',
      };
    }

    // Local fallback
    const targetPath = path.resolve(this.localUploadDir, storageKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    const url = `${this.apiUrl}/api/v1/field-ops/storage/file/${encodeURIComponent(storageKey)}`;
    return {
      storageKey,
      url,
      storageProvider: 'LOCAL',
    };
  }

  /**
   * Generates a pre-signed GET URL for temporary private viewing/downloading from Cloudflare R2.
   */
  public async generatePresignedDownloadUrl(
    storageKey: string,
    expiresInSeconds = 3600,
  ): Promise<string> {
    if (this.publicUrl) {
      return `${this.publicUrl}/${storageKey}`;
    }

    if (this.isR2Configured && this.s3Client) {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: storageKey,
      });

      return getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });
    }

    return `${this.apiUrl}/api/v1/field-ops/storage/file/${encodeURIComponent(storageKey)}`;
  }

  /**
   * Deletes object from Cloudflare R2 bucket or local disk.
   */
  public async deleteObject(storageKey: string): Promise<void> {
    if (!storageKey) return;

    if (this.isR2Configured && this.s3Client) {
      try {
        await this.s3Client.send(
          new DeleteObjectCommand({
            Bucket: this.bucketName,
            Key: storageKey,
          }),
        );
      } catch (error) {
        // Log and swallow so DB record deletion proceeds gracefully
        console.warn(`[R2StorageService] Failed to delete object ${storageKey} from R2:`, error);
      }
      return;
    }

    // Local fallback
    try {
      const targetPath = path.resolve(this.localUploadDir, storageKey);
      await fs.unlink(targetPath);
    } catch {
      // Ignore if file already doesn't exist
    }
  }

  /**
   * Returns public URL or resolves read URL for a storage key.
   */
  public async resolveAttachmentUrl(
    storageKey?: string,
    storedUrl?: string,
  ): Promise<string> {
    if (!storageKey) {
      return storedUrl || '';
    }

    if (this.publicUrl) {
      return `${this.publicUrl}/${storageKey}`;
    }

    if (this.isR2Configured) {
      try {
        return await this.generatePresignedDownloadUrl(storageKey, 3600);
      } catch {
        return storedUrl || '';
      }
    }

    return storedUrl || `${this.apiUrl}/api/v1/field-ops/storage/file/${encodeURIComponent(storageKey)}`;
  }

  /**
   * Get file stream / buffer from local disk (for local fallback serving)
   */
  public async getLocalFile(storageKey: string): Promise<Buffer | null> {
    try {
      const targetPath = path.resolve(this.localUploadDir, storageKey);
      return await fs.readFile(targetPath);
    } catch {
      return null;
    }
  }
}
