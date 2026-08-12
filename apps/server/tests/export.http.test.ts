import type { ExportHistoryItem, ExportRequest } from '@leadsphere/contracts';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import type { ExportOperations } from '../src/modules/exports/export.routes.js';
import type { ExportDownload } from '../src/modules/exports/export.service.js';
import { AppError } from '../src/shared/errors/app-error.js';
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from './auth-fakes.js';

const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

class InMemoryExportService implements ExportOperations {
  private readonly records = new Map<
    string,
    { ownerId: string; history: ExportHistoryItem; download: ExportDownload }
  >();
  private nextId = 1;

  public createXlsx(
    userId: string,
    input: ExportRequest,
  ): Promise<ExportDownload & { id: string }> {
    const id = `export-${this.nextId++}`;
    const download = {
      buffer: Buffer.from('test-xlsx'),
      filename: 'leads-test.xlsx',
      mimeType,
    };
    this.records.set(id, {
      ownerId: userId,
      history: {
        id,
        searchId: input.searchId,
        status: 'COMPLETED',
        selectionMode: input.providerIds?.length ? 'SELECTED' : 'FILTERED',
        recordCount: 1,
        fileName: download.filename,
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        errorCode: null,
        downloadable: true,
      },
      download,
    });
    return Promise.resolve({ id, ...download });
  }

  public list(userId: string): Promise<ExportHistoryItem[]> {
    return Promise.resolve(
      [...this.records.values()]
        .filter((record) => record.ownerId === userId)
        .map((record) => record.history),
    );
  }

  public get(userId: string, id: string): Promise<ExportHistoryItem> {
    return Promise.resolve(this.owned(userId, id).history);
  }

  public download(userId: string, id: string): Promise<ExportDownload> {
    return Promise.resolve(this.owned(userId, id).download);
  }

  private owned(
    userId: string,
    id: string,
  ): { ownerId: string; history: ExportHistoryItem; download: ExportDownload } {
    const record = this.records.get(id);
    if (!record || record.ownerId !== userId)
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Export not found.');
    return record;
  }
}

function createTestApp() {
  const authService = new AuthService(
    new InMemoryUserRepository(),
    new InMemoryRefreshSessionRepository(),
    new FastPasswordService(),
    new TokenService(),
    { refreshTtlDays: 30, metadataHashSecret: 'test-metadata-secret' },
  );
  return createApp({ authService, exportService: new InMemoryExportService() });
}

async function register(agent: ReturnType<typeof request.agent>, email: string): Promise<string> {
  const csrfResponse = await agent.get('/api/v1/auth/csrf').expect(200);
  const token = (csrfResponse.body as { csrfToken: string }).csrfToken;
  await agent
    .post('/api/v1/auth/register')
    .set('x-csrf-token', token)
    .send({ email, displayName: email.split('@')[0], password: 'StrongPassword123' })
    .expect(201);
  const refreshedCsrf = await agent.get('/api/v1/auth/csrf').expect(200);
  return (refreshedCsrf.body as { csrfToken: string }).csrfToken;
}

describe('export HTTP ownership', () => {
  it('allows only the export owner to list metadata and download the XLSX', async () => {
    const app = createTestApp();
    const owner = request.agent(app);
    const stranger = request.agent(app);
    const ownerCsrf = await register(owner, 'export-owner@example.com');
    await register(stranger, 'export-stranger@example.com');

    const generated = await owner
      .post('/api/v1/exports/xlsx')
      .set('x-csrf-token', ownerCsrf)
      .send({ searchId: 'search-1' })
      .expect(200)
      .expect('content-type', mimeType);
    const exportId = generated.headers['x-export-id'] as string;

    const history = await owner.get('/api/v1/exports').expect(200);
    expect((history.body as { exports: ExportHistoryItem[] }).exports[0]?.id).toBe(exportId);
    await owner.get(`/api/v1/exports/${exportId}`).expect(200);
    await owner.get(`/api/v1/exports/${exportId}/download`).expect(200);

    await stranger.get(`/api/v1/exports/${exportId}`).expect(404);
    await stranger.get(`/api/v1/exports/${exportId}/download`).expect(404);
    expect((await stranger.get('/api/v1/exports').expect(200)).body).toEqual({ exports: [] });
  });
});
