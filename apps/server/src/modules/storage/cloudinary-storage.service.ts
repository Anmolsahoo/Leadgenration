import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { PresignAttachmentUploadResponse, VisitAttachmentStorageProvider } from '@leadsphere/contracts';

export interface CloudinaryStorageConfig {
  cloudName?: string | undefined;
  apiKey?: string | undefined;
  apiSecret?: string | undefined;
  uploadPreset?: string | undefined;
  localUploadDir?: string | undefined;
  apiUrl?: string | undefined;
}

export class CloudinaryStorageService {
  private readonly isCloudinaryConfigured: boolean = false;
  private readonly cloudName: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly uploadPreset?: string | undefined;
  private readonly localUploadDir: string;
  private readonly apiUrl: string;

  constructor(config: CloudinaryStorageConfig) {
    this.cloudName = config.cloudName || '';
    this.apiKey = config.apiKey || '';
    this.apiSecret = config.apiSecret || '';
    this.uploadPreset = config.uploadPreset;
    this.localUploadDir = config.localUploadDir || path.resolve(process.cwd(), 'uploads');
    this.apiUrl = (config.apiUrl || 'http://localhost:4100').replace(/\/+$/, '');

    if (this.cloudName && this.apiKey && this.apiSecret) {
      cloudinary.config({
        cloud_name: this.cloudName,
        api_key: this.apiKey,
        api_secret: this.apiSecret,
        secure: true,
      });
      this.isCloudinaryConfigured = true;
    }
  }

  public isConfigured(): boolean {
    return this.isCloudinaryConfigured;
  }

  public getStorageProvider(): VisitAttachmentStorageProvider {
    return this.isCloudinaryConfigured ? 'CLOUDINARY' : 'LOCAL';
  }

  /**
   * Sanitizes filename and constructs standard storage path:
   * visits/{visitId}/{category}/{timestamp}-{random}-{filenameBase}
   */
  public generateStorageKey(visitId: string, category: string, filename: string): string {
    const parsed = path.parse(filename);
    const cleanBase = (parsed.name || filename)
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_')
      .replace(/_{2,}/g, '_');
    const ext = parsed.ext ? parsed.ext.toLowerCase() : '';
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const isImage = /\.(jpg|jpeg|png|webp|gif|svg|avif)$/i.test(filename);
    const finalName = isImage ? cleanBase : `${cleanBase}${ext}`;
    return `visits/${visitId}/${category.toLowerCase()}/${Date.now()}-${randomSuffix}-${finalName}`;
  }

  /**
   * Generates a signed upload URL and parameters for direct browser-to-Cloudinary upload.
   * Falls back to local upload endpoint when Cloudinary is not configured.
   */
  public async generatePresignedUploadUrl(
    storageKey: string,
    contentType: string,
    _expiresInSeconds = 900,
  ): Promise<PresignAttachmentUploadResponse> {
    if (this.isCloudinaryConfigured) {
      const timestamp = Math.round(Date.now() / 1000);
      const folder = 'leadsphere';
      const resourceType = contentType.startsWith('image/') ? 'image' : 'raw';

      const paramsToSign: Record<string, string | number> = {
        folder,
        public_id: storageKey,
        timestamp,
      };

      if (this.uploadPreset) {
        paramsToSign.upload_preset = this.uploadPreset;
      }

      const signature = cloudinary.utils.api_sign_request(paramsToSign, this.apiSecret);
      const uploadUrl = `https://api.cloudinary.com/v1_1/${this.cloudName}/${resourceType}/upload`;

      return {
        uploadUrl,
        storageKey,
        storageProvider: 'CLOUDINARY',
        apiKey: this.apiKey,
        timestamp,
        signature,
        folder,
        uploadPreset: this.uploadPreset,
      };
    }

    // Local fallback for development / offline use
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
   * Direct binary/buffer upload to Cloudinary (or local storage).
   * Used when browser streams base64 dataUrl or for server-side file processing.
   */
  public async uploadBuffer(
    storageKey: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<{ storageKey: string; url: string; storageProvider: VisitAttachmentStorageProvider }> {
    if (this.isCloudinaryConfigured) {
      const resourceType = contentType.startsWith('image/') ? 'image' : 'raw';

      return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            public_id: storageKey,
            folder: 'leadsphere',
            resource_type: resourceType,
            overwrite: true,
          },
          (error, result: UploadApiResponse | undefined) => {
            if (error || !result) {
              reject(error instanceof Error ? error : new Error(error?.message || 'Cloudinary upload stream failed'));
            } else {
              resolve({
                storageKey: result.public_id,
                url: result.secure_url,
                storageProvider: 'CLOUDINARY',
              });
            }
          },
        );

        uploadStream.end(buffer);
      });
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
   * Deletes object from Cloudinary or local disk.
   */
  public async deleteObject(storageKey: string, resourceType?: 'image' | 'raw' | 'video' | 'auto'): Promise<void> {
    if (!storageKey) return;

    if (this.isCloudinaryConfigured) {
      try {
        const type = resourceType || (storageKey.includes('/photo/') ? 'image' : 'raw');
        const res = await cloudinary.uploader.destroy(storageKey, {
          resource_type: type,
          invalidate: true,
        });
        if (res.result !== 'ok' && !resourceType) {
          const alternateType = type === 'image' ? 'raw' : 'image';
          await cloudinary.uploader.destroy(storageKey, {
            resource_type: alternateType,
            invalidate: true,
          });
        }
      } catch (error) {
        console.warn(`[CloudinaryStorageService] Failed to delete asset ${storageKey}:`, error);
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
   * Resolves public CDN URL or read URL for a storage key.
   */
  public async resolveAttachmentUrl(
    storageKey?: string,
    storedUrl?: string,
  ): Promise<string> {
    if (storedUrl) {
      return storedUrl;
    }

    if (!storageKey) {
      return '';
    }

    if (this.isCloudinaryConfigured) {
      return cloudinary.url(storageKey, {
        secure: true,
        resource_type: 'auto',
      });
    }

    return `${this.apiUrl}/api/v1/field-ops/storage/file/${encodeURIComponent(storageKey)}`;
  }

  /**
   * Get file buffer from local disk (for local fallback serving)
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
