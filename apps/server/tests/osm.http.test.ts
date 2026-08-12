import {
  csrfResponseSchema,
  locationSearchResponseSchema,
  type CreateSearchRequest,
} from '@leadsphere/contracts';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import type { LocationService } from '../src/modules/locations/location.service.js';
import type { SearchService } from '../src/modules/searches/search.service.js';
import type { PlaceEnrichmentService } from '../src/modules/places/place-enrichment.service.js';
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from './auth-fakes.js';

function authService() {
  return new AuthService(
    new InMemoryUserRepository(),
    new InMemoryRefreshSessionRepository(),
    new FastPasswordService(),
    new TokenService(),
    { refreshTtlDays: 30, metadataHashSecret: 'test-metadata-secret' },
  );
}
async function register(agent: ReturnType<typeof request.agent>) {
  const csrf = csrfResponseSchema.parse(
    (await agent.get('/api/v1/auth/csrf')).body as unknown,
  ).csrfToken;
  await agent
    .post('/api/v1/auth/register')
    .set('x-csrf-token', csrf)
    .send({ email: 'osm@example.com', displayName: 'OSM User', password: 'StrongPassword123' })
    .expect(201);
}

describe('OSM HTTP workflow', () => {
  it('serves normalized location results only to authenticated users', async () => {
    const locationService = {
      search: vi.fn().mockResolvedValue([
        {
          id: '42',
          displayName: 'Bhubaneswar, Odisha, India',
          latitude: 20.2961,
          longitude: 85.8245,
          type: 'city',
          address: { city: 'Bhubaneswar' },
        },
      ]),
    } as unknown as LocationService;
    const app = createApp({ authService: authService(), locationService });
    await request(app).get('/api/v1/locations/search?q=Bhubaneswar').expect(401);
    const agent = request.agent(app);
    await register(agent);
    const response = await agent.get('/api/v1/locations/search?q=Bhubaneswar').expect(200);
    expect(locationSearchResponseSchema.parse(response.body as unknown).results[0]).toMatchObject({
      id: '42',
      latitude: 20.2961,
    });
  });

  it('validates and queues an owned search request', async () => {
    const create = vi
      .fn<
        (userId: string, input: CreateSearchRequest) => Promise<{ id: string; status: 'QUEUED' }>
      >()
      .mockResolvedValue({ id: 'search-1', status: 'QUEUED' });
    const searchService = {
      create,
      list: vi.fn(),
      get: vi.fn(),
      cancel: vi.fn(),
    } as unknown as SearchService;
    const app = createApp({ authService: authService(), searchService });
    const agent = request.agent(app);
    await register(agent);
    const csrf = csrfResponseSchema.parse(
      (await agent.get('/api/v1/auth/csrf')).body as unknown,
    ).csrfToken;
    const body = {
      location: {
        placeId: '42',
        name: 'Bhubaneswar',
        formattedAddress: 'Bhubaneswar, Odisha, India',
        latitude: 20.2961,
        longitude: 85.8245,
      },
      businessType: 'restaurant',
      keyword: '',
      radiusMeters: 5000,
    };
    await agent
      .post('/api/v1/searches')
      .set('x-csrf-token', csrf)
      .send(body)
      .expect(202)
      .expect({ id: 'search-1', status: 'QUEUED' });
    expect(create).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ ...body, category: 'Other', scale: 'Any Scale' }),
    );
  });

  it('streams owned search progress as a terminal SSE event', async () => {
    const getProgress = vi.fn().mockResolvedValue({
      searchId: 'search-1',
      status: 'COMPLETED',
      progressPercent: 100,
      progressMessage: 'Found 12 businesses in OpenStreetMap',
      discovered: 13,
      duplicatesRemoved: 1,
      withinRadius: 12,
      requestCount: 1,
    });
    const searchService = {
      create: vi.fn(),
      list: vi.fn(),
      get: vi.fn(),
      cancel: vi.fn(),
      getProgress,
    } as unknown as SearchService;
    const app = createApp({ authService: authService(), searchService });
    const agent = request.agent(app);
    await register(agent);

    const response = await agent
      .get('/api/v1/searches/search-1/events')
      .expect('Content-Type', /text\/event-stream/)
      .expect(200);

    expect(response.text).toContain('event: progress');
    expect(response.text).toContain('"status":"COMPLETED"');
    expect(getProgress).toHaveBeenCalledWith(expect.any(String), 'search-1');
  });

  it('rejects result pages larger than 100 records', async () => {
    const get = vi.fn();
    const searchService = {
      create: vi.fn(),
      list: vi.fn(),
      get,
      cancel: vi.fn(),
      getProgress: vi.fn(),
    } as unknown as SearchService;
    const app = createApp({ authService: authService(), searchService });
    const agent = request.agent(app);
    await register(agent);

    await agent.get('/api/v1/searches/search-1?page=1&limit=101').expect(400);
    expect(get).not.toHaveBeenCalled();
  });

  it('loads individual and selected business details only for authenticated users', async () => {
    const business = {
      id: 'openstreetmap:node:1',
      provider: 'OPENSTREETMAP' as const,
      providerId: 'node/1',
      osmType: 'node' as const,
      osmId: 1,
      name: 'OSM Restaurant',
      category: 'Restaurant',
      phone: '+91 123',
      website: null,
      email: null,
      openingHours: 'Mo-Su 10:00-22:00',
      address: 'Bhubaneswar',
      latitude: 20.3,
      longitude: 85.82,
      distanceMeters: 700,
      leadScore: 65,
      source: 'OpenStreetMap',
    };
    const details = vi.fn().mockResolvedValue(business);
    const enrich = vi.fn().mockResolvedValue({
      businesses: [business],
      refreshed: 1,
      cached: 0,
      missing: 0,
    });
    const placeEnrichmentService = { details, enrich } as unknown as PlaceEnrichmentService;
    const app = createApp({ authService: authService(), placeEnrichmentService });
    await request(app).get('/api/v1/places/node%2F1/details?searchId=search-1').expect(401);
    const agent = request.agent(app);
    await register(agent);
    await agent
      .get('/api/v1/places/node%2F1/details?searchId=search-1')
      .expect(200)
      .expect({ business });
    expect(details).toHaveBeenCalledWith(expect.any(String), 'search-1', 'node/1');
    const csrf = csrfResponseSchema.parse(
      (await agent.get('/api/v1/auth/csrf')).body as unknown,
    ).csrfToken;
    await agent
      .post('/api/v1/places/enrich')
      .set('x-csrf-token', csrf)
      .send({ searchId: 'search-1', providerIds: ['node/1'] })
      .expect(200);
    expect(enrich).toHaveBeenCalledWith(expect.any(String), 'search-1', ['node/1']);
  });

  it('rejects bulk enrichment above the 100-business contract maximum', async () => {
    const enrich = vi.fn();
    const app = createApp({
      authService: authService(),
      placeEnrichmentService: { enrich } as unknown as PlaceEnrichmentService,
    });
    const agent = request.agent(app);
    await register(agent);
    const csrf = csrfResponseSchema.parse(
      (await agent.get('/api/v1/auth/csrf')).body as unknown,
    ).csrfToken;
    await agent
      .post('/api/v1/places/enrich')
      .set('x-csrf-token', csrf)
      .send({
        searchId: 'search-1',
        providerIds: Array.from({ length: 101 }, (_, index) => `node/${index + 1}`),
      })
      .expect(400);
    expect(enrich).not.toHaveBeenCalled();
  });
});
