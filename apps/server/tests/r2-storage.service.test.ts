import { describe, expect, it } from 'vitest';
import { R2StorageService } from '../src/modules/storage/r2-storage.service.js';

describe('R2StorageService', () => {
  it('identifies unconfigured state and falls back to LOCAL storage provider', () => {
    const service = new R2StorageService({
      apiUrl: 'http://localhost:4100',
    });

    expect(service.isConfigured()).toBe(false);
    expect(service.getStorageProvider()).toBe('LOCAL');
  });

  it('generates structured, sanitized storage keys', () => {
    const service = new R2StorageService({ apiUrl: 'http://localhost:4100' });
    const key = service.generateStorageKey('6a8eb211dd1863b728cd3cbd', 'PHOTO', 'Client Store Front & Signboard #1.JPG');

    expect(key).toMatch(/^visits\/6a8eb211dd1863b728cd3cbd\/photo\/\d+-[a-z0-9]+-client_store_front_signboard_1.jpg$/);
  });

  it('generates presigned upload URL for local fallback', async () => {
    const service = new R2StorageService({ apiUrl: 'http://localhost:4100' });
    const key = service.generateStorageKey('visit123', 'AUDIT', 'audit-report.pdf');
    const result = await service.generatePresignedUploadUrl(key, 'application/pdf');

    expect(result.storageKey).toBe(key);
    expect(result.storageProvider).toBe('LOCAL');
    expect(result.uploadUrl).toContain('/api/v1/field-ops/storage/upload?key=');
    expect(result.publicUrl).toContain('/api/v1/field-ops/storage/file/');
  });

  it('identifies configured Cloudflare R2 credentials', () => {
    const service = new R2StorageService({
      accountId: 'test-account-id',
      accessKeyId: 'test-access-key',
      secretAccessKey: 'test-secret-key',
      bucketName: 'leadsphere-bucket',
      publicUrl: 'https://media.leadsphere.com',
      apiUrl: 'http://localhost:4100',
    });

    expect(service.isConfigured()).toBe(true);
    expect(service.getStorageProvider()).toBe('CLOUDFLARE_R2');
  });
});
