import type {
  AddSupportingExecutiveRequest,
  AssignLeadRequest,
  CheckLeadDuplicateRequest,
  CheckLeadDuplicateResponse,
  CreateLeadActivityRequest,
  CreateLeadFollowUpRequest,
  CreateManualLeadRequest,
  LeadActivity,
  LeadAssignment,
  LeadFollowUp,
  LeadOverviewStats,
  LeadPerformanceStats,
  LeadVisit,
  RecordLeadVisitRequest,
  SaveLeadRequest,
  SavedLead,
  UpdateLeadFollowUpRequest,
  UpdateLeadRequest,
} from '@leadsphere/contracts';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import type { LeadOperations } from '../src/modules/leads/lead.routes.js';
import { AppError } from '../src/shared/errors/app-error.js';
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from './auth-fakes.js';

class InMemoryLeadService implements LeadOperations {
  private readonly leads = new Map<string, { ownerId: string; lead: SavedLead }>();
  private nextId = 1;

  public list(
    userId: string,
    _role?: string,
    _filters?: {
      executiveId?: string | undefined;
      status?: string | undefined;
      stage?: string | undefined;
      priority?: string | undefined;
      search?: string | undefined;
      scope?: 'all' | 'assigned' | 'unassigned' | 'mine' | undefined;
    },
  ): Promise<SavedLead[]> {
    return Promise.resolve(
      Array.from(this.leads.values())
        .filter((entry) => entry.ownerId === userId)
        .map((entry) => entry.lead),
    );
  }

  public get(userId: string, _role: string, id: string): Promise<SavedLead> {
    return Promise.resolve(this.owned(userId, id).lead);
  }

  public checkDuplicates(input: CheckLeadDuplicateRequest): Promise<CheckLeadDuplicateResponse> {
    const rawName = input.businessName.toLowerCase().trim();
    const matches = Array.from(this.leads.values())
      .filter((entry) => entry.lead.business.name.toLowerCase().includes(rawName))
      .map((entry) => ({
        id: entry.lead.id,
        businessName: entry.lead.business.name,
        phone: entry.lead.business.phone,
        address: entry.lead.business.address.fullAddress,
        city: entry.lead.business.address.city,
        distanceMeters: 0,
        matchReason: 'Identical business name',
        similarityScore: 90,
        status: entry.lead.status,
        assignedToName: entry.lead.assignedToName,
        createdAt: new Date().toISOString(),
      }));

    return Promise.resolve({
      hasDuplicate: matches.length > 0,
      matches,
    });
  }

  public createManual(
    userId: string,
    _role: string,
    input: CreateManualLeadRequest,
  ): Promise<SavedLead> {
    const id = `lead-${this.nextId++}`;
    const lead: SavedLead = {
      id,
      business: {
        id: `place_manual_${id}`,
        provider: 'MANUAL',
        providerId: `manual_${id}`,
        name: input.businessName,
        category: input.category || 'Other',
        type: input.type || 'Business',
        scale: 'Unknown',
        phone: input.phoneNumber || input.mobile || null,
        mobile: input.mobile || null,
        website: input.website || null,
        email: input.email || null,
        openingHours: null,
        address: {
          fullAddress: input.fullAddress || null,
          locality: input.locality || null,
          city: input.city,
          district: input.district || null,
          state: input.state || null,
          pincode: input.pincode || null,
          country: input.country || 'India',
        },
        latitude: input.latitude,
        longitude: input.longitude,
        distanceMeters: 0,
        leadScore: 60,
        dataQuality: 85,
        crmStatus: input.status || 'NEW',
        notes: input.notes || '',
        tags: [],
        source: input.source || 'manual',
        searchLocation: input.city,
        searchRadiusMeters: 0,
        searchDate: new Date().toISOString(),
      },
      status: input.status || 'NEW',
      stage: input.stage || 'NEW',
      priority: input.priority || 'MEDIUM',
      source: input.source || 'manual',
      locationSource: input.locationSource || 'manual_pin',
      assignedPerson: null,
      assignedToUserId: null,
      assignedToName: null,
      assignedToEmail: null,
      assignedManagerId: null,
      assignedManagerName: null,
      approvalStatus: 'NONE',
      approvedAt: null,
      approvedByUserId: null,
      approvedByName: null,
      managerReviewNotes: null,
      assignedByUserId: null,
      assignedByName: null,
      assignedAt: null,
      createdByUserId: userId,
      createdByName: null,
      followUpAt: null,
      nextFollowUpAt: null,
      lastActivityAt: new Date().toISOString(),
      lastContactedAt: null,
      estimatedValue: input.estimatedValue ?? null,
      teamId: null,
      teamName: null,
      supportingExecutives: [],
      notes: input.notes
        ? [{ id: 'note-1', body: input.notes, createdAt: new Date().toISOString() }]
        : [],
      tags: [],
    };
    this.leads.set(id, { ownerId: userId, lead });
    return Promise.resolve(lead);
  }

  public create(userId: string, input: SaveLeadRequest): Promise<SavedLead> {
    const id = `lead-${this.nextId++}`;
    const lead: SavedLead = {
      id,
      business: input.business,
      status: 'NEW',
      stage: 'NEW',
      priority: 'MEDIUM',
      source: 'google_maps',
      locationSource: 'google_places',
      assignedPerson: null,
      assignedToUserId: null,
      assignedToName: null,
      assignedToEmail: null,
      assignedManagerId: null,
      assignedManagerName: null,
      approvalStatus: 'NONE',
      approvedAt: null,
      approvedByUserId: null,
      approvedByName: null,
      managerReviewNotes: null,
      assignedByUserId: null,
      assignedByName: null,
      assignedAt: null,
      createdByUserId: userId,
      createdByName: null,
      followUpAt: null,
      nextFollowUpAt: null,
      lastActivityAt: new Date().toISOString(),
      lastContactedAt: null,
      estimatedValue: null,
      teamId: null,
      teamName: null,
      supportingExecutives: [],
      notes: [],
      tags: [],
    };
    this.leads.set(id, { ownerId: userId, lead });
    return Promise.resolve(lead);
  }

  public update(
    userId: string,
    _role: string,
    id: string,
    input: UpdateLeadRequest,
  ): Promise<SavedLead> {
    const record = this.owned(userId, id);
    record.lead = {
      ...record.lead,
      status: input.status ?? record.lead.status,
      stage: input.stage ?? record.lead.stage,
      priority: input.priority ?? record.lead.priority,
      assignedPerson:
        input.assignedPerson === undefined ? record.lead.assignedPerson : input.assignedPerson,
      followUpAt: input.followUpAt === undefined ? record.lead.followUpAt : input.followUpAt,
      estimatedValue:
        input.estimatedValue === undefined ? record.lead.estimatedValue : input.estimatedValue,
    };
    return Promise.resolve(record.lead);
  }

  public assign(adminUserId: string, leadId: string, input: AssignLeadRequest): Promise<SavedLead> {
    const record = this.leads.get(leadId);
    if (!record) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    record.lead.assignedToUserId = input.executiveUserId;
    record.lead.assignedByUserId = adminUserId;
    if (input.teamId) record.lead.teamId = input.teamId;
    return Promise.resolve(record.lead);
  }

  public addSupportingExecutive(
    _userId: string,
    _role: string,
    leadId: string,
    input: AddSupportingExecutiveRequest,
  ): Promise<SavedLead> {
    const record = this.leads.get(leadId);
    if (!record) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    record.lead.supportingExecutives = [
      ...(record.lead.supportingExecutives || []),
      {
        userId: input.userId,
        role: 'MEMBER',
        addedAt: new Date().toISOString(),
      },
    ];
    return Promise.resolve(record.lead);
  }

  public approveWork(
    managerUserId: string,
    _role: string,
    leadId: string,
    note?: string,
  ): Promise<SavedLead> {
    const record = this.leads.get(leadId);
    if (!record) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    record.lead.approvalStatus = 'APPROVED';
    record.lead.status = 'WON';
    record.lead.stage = 'WON';
    record.lead.approvedAt = new Date().toISOString();
    record.lead.approvedByUserId = managerUserId;
    record.lead.managerReviewNotes = note ?? null;
    return Promise.resolve(record.lead);
  }

  public rejectWork(
    _managerUserId: string,
    _role: string,
    leadId: string,
    reason: string,
  ): Promise<SavedLead> {
    const record = this.leads.get(leadId);
    if (!record) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    record.lead.approvalStatus = 'REJECTED';
    record.lead.managerReviewNotes = reason;
    return Promise.resolve(record.lead);
  }

  public recordActivity(
    userId: string,
    _role: string,
    leadId: string,
    input: CreateLeadActivityRequest,
  ): Promise<LeadActivity> {
    return Promise.resolve({
      id: 'act-1',
      leadId,
      userId,
      userName: 'Test User',
      activityType: input.activityType,
      title: input.title,
      description: input.description ?? '',
      outcome: input.outcome ?? null,
      oldValue: null,
      newValue: null,
      location: input.location ?? null,
      occurredAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
  }

  public recordVisit(
    userId: string,
    _role: string,
    leadId: string,
    input: RecordLeadVisitRequest,
  ): Promise<LeadVisit> {
    return Promise.resolve({
      id: 'visit-1',
      leadId,
      executiveUserId: userId,
      executiveName: 'Test User',
      visitDate: input.visitDate,
      visitType: input.visitType,
      address: input.address ?? null,
      latitude: null,
      longitude: null,
      contactPerson: input.contactPerson ?? null,
      purpose: input.purpose ?? 'Client Visit',
      outcome: input.outcome ?? 'FOLLOW_UP_REQUIRED',
      notes: input.notes ?? '',
      nextAction: input.nextAction ?? null,
      checkInAt: input.checkInAt ?? null,
      checkOutAt: input.checkOutAt ?? null,
      nextFollowUpAt: input.nextFollowUpAt ?? null,
      createdAt: new Date().toISOString(),
    });
  }

  public getActivities(): Promise<LeadActivity[]> {
    return Promise.resolve([]);
  }

  public getVisits(): Promise<LeadVisit[]> {
    return Promise.resolve([]);
  }

  public getAssignments(): Promise<LeadAssignment[]> {
    return Promise.resolve([]);
  }

  public getFollowUps(): Promise<LeadFollowUp[]> {
    return Promise.resolve([]);
  }

  public createFollowUp(
    userId: string,
    _role: string,
    input: CreateLeadFollowUpRequest,
  ): Promise<LeadFollowUp> {
    return Promise.resolve({
      id: 'fu-1',
      leadId: input.leadId,
      leadName: 'Test Business',
      companyName: 'Test Business',
      assignedToUserId: input.assignedToUserId ?? userId,
      assignedToName: 'Test Exec',
      dueAt: input.dueAt,
      priority: input.priority ?? 'MEDIUM',
      reason: input.reason ?? 'Initial follow-up',
      sourceActivityId: null,
      status: 'PENDING',
      completedAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  public updateFollowUp(
    _userId: string,
    _role: string,
    followUpId: string,
    input: UpdateLeadFollowUpRequest,
  ): Promise<LeadFollowUp> {
    return Promise.resolve({
      id: followUpId,
      leadId: 'lead-1',
      leadName: 'Test Business',
      companyName: 'Test Business',
      assignedToUserId: input.assignedToUserId ?? 'user-1',
      assignedToName: 'Test Exec',
      dueAt: input.dueAt ?? new Date().toISOString(),
      priority: input.priority ?? 'MEDIUM',
      reason: input.reason ?? 'FOLLOW_UP',
      sourceActivityId: null,
      status: input.status ?? 'PENDING',
      completedAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  public cancelFollowUp(): Promise<void> {
    return Promise.resolve();
  }

  public completeFollowUp(): Promise<void> {
    return Promise.resolve();
  }

  public getOverviewStats(): Promise<LeadOverviewStats> {
    return Promise.resolve({
      totalLeads: this.leads.size,
      unassignedLeads: 0,
      assignedLeads: this.leads.size,
      activeLeads: this.leads.size,
      followUpsDueToday: 0,
      overdueFollowUps: 0,
      wonLeads: 0,
      lostLeads: 0,
      leadsByStage: {},
      leadsByPriority: {},
    });
  }

  public getPerformance(): Promise<LeadPerformanceStats[]> {
    return Promise.resolve([]);
  }

  public getExecutives(): Promise<
    Array<{ id: string; displayName: string; email: string; role: string; activeLeads: number }>
  > {
    return Promise.resolve([]);
  }

  public addNote(userId: string, id: string, body: string): Promise<void> {
    const lead = this.owned(userId, id).lead;
    lead.notes.unshift({
      id: `note-${lead.notes.length + 1}`,
      body,
      createdAt: new Date().toISOString(),
    });
    return Promise.resolve();
  }

  public addTag(userId: string, id: string, name: string): Promise<void> {
    const lead = this.owned(userId, id).lead;
    lead.tags.push({ id: `tag-${lead.tags.length + 1}`, name });
    return Promise.resolve();
  }

  public delete(userId: string, id: string): Promise<void> {
    this.owned(userId, id);
    this.leads.delete(id);
    return Promise.resolve();
  }

  private owned(userId: string, id: string): { ownerId: string; lead: SavedLead } {
    const record = this.leads.get(id);
    if (!record || record.ownerId !== userId)
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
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
  return createApp({ authService, leadService: new InMemoryLeadService() });
}

async function csrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const response = await agent.get('/api/v1/auth/csrf').expect(200);
  return (response.body as { csrfToken: string }).csrfToken;
}

async function register(agent: ReturnType<typeof request.agent>, email: string): Promise<string> {
  const token = await csrf(agent);
  await agent
    .post('/api/v1/auth/register')
    .set('x-csrf-token', token)
    .send({ email, displayName: email.split('@')[0], password: 'StrongPassword123' })
    .expect(201);
  return csrf(agent);
}

const business: SaveLeadRequest['business'] = {
  id: 'openstreetmap:node:1',
  provider: 'OPENSTREETMAP',
  providerId: 'node/1',
  osmType: 'node',
  osmId: 1,
  name: 'Bhubaneswar Restaurant',
  category: 'Restaurant',
  type: 'Restaurant',
  scale: 'Small',
  phone: null,
  mobile: null,
  email: null,
  website: null,
  openingHours: null,
  address: {
    fullAddress: 'Bhubaneswar',
    locality: null,
    city: 'Bhubaneswar',
    district: null,
    state: null,
    pincode: null,
    country: null,
  },
  latitude: 20.2961,
  longitude: 85.8245,
  distanceMeters: 500,
  leadScore: 55,
  dataQuality: 50,
  crmStatus: 'NEW',
  notes: '',
  tags: [],
  source: 'OpenStreetMap',
  searchLocation: 'Bhubaneswar',
  searchRadiusMeters: 5000,
  searchDate: '2026-08-12T00:00:00.000Z',
};

describe('saved-lead HTTP ownership and persistence', () => {
  it('persists CRM data across sessions and hides every nested resource from another user', async () => {
    const app = createTestApp();
    const owner = request.agent(app);
    const stranger = request.agent(app);
    let ownerCsrf = await register(owner, 'owner@example.com');
    const strangerCsrf = await register(stranger, 'stranger@example.com');

    const created = await owner
      .post('/api/v1/leads')
      .set('x-csrf-token', ownerCsrf)
      .send({ searchId: 'search-1', business })
      .expect(201);
    const leadId = (created.body as { lead: SavedLead }).lead.id;

    await owner
      .patch(`/api/v1/leads/${leadId}`)
      .set('x-csrf-token', ownerCsrf)
      .send({ status: 'FOLLOW_UP', assignedPerson: 'Preeti', estimatedValue: 50000 })
      .expect(200);
    await owner
      .post(`/api/v1/leads/${leadId}/notes`)
      .set('x-csrf-token', ownerCsrf)
      .send({ body: 'Call tomorrow' })
      .expect(201);
    await owner
      .post(`/api/v1/leads/${leadId}/tags`)
      .set('x-csrf-token', ownerCsrf)
      .send({ name: 'priority' })
      .expect(201);

    await stranger.get(`/api/v1/leads/${leadId}`).expect(404);
    await stranger
      .patch(`/api/v1/leads/${leadId}`)
      .set('x-csrf-token', strangerCsrf)
      .send({ status: 'WON' })
      .expect(404);
    await stranger
      .post(`/api/v1/leads/${leadId}/notes`)
      .set('x-csrf-token', strangerCsrf)
      .send({ body: 'Unauthorized note' })
      .expect(404);
    await stranger
      .post(`/api/v1/leads/${leadId}/tags`)
      .set('x-csrf-token', strangerCsrf)
      .send({ name: 'unauthorized' })
      .expect(404);
    await stranger.delete(`/api/v1/leads/${leadId}`).set('x-csrf-token', strangerCsrf).expect(404);

    await owner.post('/api/v1/auth/logout').set('x-csrf-token', ownerCsrf).expect(204);
    ownerCsrf = await csrf(owner);
    await owner
      .post('/api/v1/auth/login')
      .set('x-csrf-token', ownerCsrf)
      .send({ email: 'owner@example.com', password: 'StrongPassword123' })
      .expect(200);

    ownerCsrf = await csrf(owner);

    const restored = await owner.get(`/api/v1/leads/${leadId}`).expect(200);
    expect((restored.body as { lead: SavedLead }).lead).toMatchObject({
      status: 'FOLLOW_UP',
      assignedPerson: 'Preeti',
      estimatedValue: 50000,
      notes: [{ body: 'Call tomorrow' }],
      tags: [{ name: 'priority' }],
    });

    // Test Manual Lead Capture
    const manualRes = await owner
      .post('/api/v1/leads/manual')
      .set('x-csrf-token', ownerCsrf)
      .send({
        businessName: 'Oditech Technologies',
        category: 'Software & IT',
        city: 'Bhubaneswar',
        latitude: 20.2961,
        longitude: 85.8245,
        phoneNumber: '+919876543210',
        email: 'info@oditech.com',
        source: 'manual',
        locationSource: 'manual_pin',
      })
      .expect(201);

    expect((manualRes.body as { lead: SavedLead }).lead).toMatchObject({
      business: {
        name: 'Oditech Technologies',
        category: 'Software & IT',
        phone: '+919876543210',
        email: 'info@oditech.com',
        latitude: 20.2961,
        longitude: 85.8245,
      },
      source: 'manual',
      locationSource: 'manual_pin',
    });

    // Test Duplicate Detection endpoint
    const dupRes = await owner
      .post('/api/v1/leads/check-duplicate')
      .set('x-csrf-token', ownerCsrf)
      .send({
        businessName: 'Oditech Technologies',
        city: 'Bhubaneswar',
      })
      .expect(200);

    expect((dupRes.body as { hasDuplicate: boolean; matches: unknown[] }).hasDuplicate).toBe(true);
    expect(
      (dupRes.body as { hasDuplicate: boolean; matches: unknown[] }).matches.length,
    ).toBeGreaterThan(0);
  });
});
