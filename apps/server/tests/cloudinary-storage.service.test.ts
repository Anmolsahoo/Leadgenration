import { describe, expect, it } from 'vitest';
import { CloudinaryStorageService } from '../src/modules/storage/cloudinary-storage.service.js';
import { createStorageService } from '../src/modules/storage/index.js';

describe('CloudinaryStorageService', () => {
  it('identifies unconfigured state and falls back to LOCAL storage provider', () => {
    const service = new CloudinaryStorageService({
      apiUrl: 'http://localhost:4100',
    });

    expect(service.isConfigured()).toBe(false);
    expect(service.getStorageProvider()).toBe('LOCAL');
  });

  it('generates structured, sanitized storage keys for Cloudinary', () => {
    const service = new CloudinaryStorageService({ apiUrl: 'http://localhost:4100' });
    const key = service.generateStorageKey(
      '6a8eb211dd1863b728cd3cbd',
      'PHOTO',
      'Client Store Front & Signboard #1.JPG',
    );

    expect(key).toMatch(
      /^visits\/6a8eb211dd1863b728cd3cbd\/photo\/\d+-[a-z0-9]+-client_store_front_signboard_1$/,
    );
  });

  it('generates presigned upload URL for local fallback when unconfigured', async () => {
    const service = new CloudinaryStorageService({ apiUrl: 'http://localhost:4100' });
    const key = service.generateStorageKey('visit123', 'AUDIT', 'audit-report.pdf');
    const result = await service.generatePresignedUploadUrl(key, 'application/pdf');

    expect(result.storageKey).toBe(key);
    expect(result.storageProvider).toBe('LOCAL');
    expect(result.uploadUrl).toContain('/api/v1/field-ops/storage/upload?key=');
    expect(result.publicUrl).toContain('/api/v1/field-ops/storage/file/');
  });

  it('identifies configured Cloudinary credentials and generates signed upload payload', async () => {
    const service = new CloudinaryStorageService({
      cloudName: 'demo-cloud-name',
      apiKey: '123456789012345',
      apiSecret: 'abcdefghijklmnopqrstuvwxyz12345',
      uploadPreset: 'demo_preset',
      apiUrl: 'http://localhost:4100',
    });

    expect(service.isConfigured()).toBe(true);
    expect(service.getStorageProvider()).toBe('CLOUDINARY');

    const key = service.generateStorageKey('visit999', 'PHOTO', 'store-entrance.png');
    const result = await service.generatePresignedUploadUrl(key, 'image/png');

    expect(result.storageProvider).toBe('CLOUDINARY');
    expect(result.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-cloud-name/image/upload');
    expect(result.storageKey).toBe(key);
    expect(result.apiKey).toBe('123456789012345');
    expect(result.timestamp).toBeDefined();
    expect(result.signature).toBeDefined();
    expect(typeof result.signature).toBe('string');
    expect(result.signature!.length).toBeGreaterThan(10);
    expect(result.folder).toBe('leadsphere');
    expect(result.uploadPreset).toBe('demo_preset');
  });

  it('handles document/pdf MIME types by targeting raw upload endpoint', async () => {
    const service = new CloudinaryStorageService({
      cloudName: 'demo-cloud-name',
      apiKey: '123456789012345',
      apiSecret: 'abcdefghijklmnopqrstuvwxyz12345',
      apiUrl: 'http://localhost:4100',
    });

    const key = service.generateStorageKey('visit999', 'STRATEGY_PLAN', 'proposal.pdf');
    const result = await service.generatePresignedUploadUrl(key, 'application/pdf');

    expect(result.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-cloud-name/raw/upload');
  });

  it('createStorageService factory prioritizes Cloudinary over R2 and local', () => {
    const cloudinaryService = createStorageService({
      CLOUDINARY_CLOUD_NAME: 'my-cloud',
      CLOUDINARY_API_KEY: 'my-key',
      CLOUDINARY_API_SECRET: 'my-secret',
      CLOUDFLARE_R2_ACCOUNT_ID: 'r2-acc',
      CLOUDFLARE_R2_ACCESS_KEY_ID: 'r2-key',
      CLOUDFLARE_R2_SECRET_ACCESS_KEY: 'r2-sec',
      CLOUDFLARE_R2_BUCKET_NAME: 'r2-bucket',
    });
    expect(cloudinaryService.getStorageProvider()).toBe('CLOUDINARY');

    const r2Service = createStorageService({
      CLOUDFLARE_R2_ACCOUNT_ID: 'r2-acc',
      CLOUDFLARE_R2_ACCESS_KEY_ID: 'r2-key',
      CLOUDFLARE_R2_SECRET_ACCESS_KEY: 'r2-sec',
      CLOUDFLARE_R2_BUCKET_NAME: 'r2-bucket',
    });
    expect(r2Service.getStorageProvider()).toBe('CLOUDFLARE_R2');

    const localService = createStorageService({});
    expect(localService.getStorageProvider()).toBe('LOCAL');
  });
});
