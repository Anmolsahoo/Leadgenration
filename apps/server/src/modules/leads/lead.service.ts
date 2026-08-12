import {
  businessResultSchema,
  type SaveLeadRequest,
  type SavedLead,
  type UpdateLeadRequest,
} from '@leadsphere/contracts';
import mongoose, { Types } from 'mongoose';
import { AppError } from '../../shared/errors/app-error.js';
import { SearchModel } from '../searches/search.model.js';
import { LeadNoteModel } from './lead-note.model.js';
import { SavedLeadModel } from './saved-lead.model.js';
import { LeadTagModel } from './lead-tag.model.js';

export class LeadService {
  public async create(userId: string, input: SaveLeadRequest): Promise<SavedLead> {
    if (!Types.ObjectId.isValid(input.searchId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const ownsSearch = await SearchModel.exists({ _id: input.searchId, userId });
    if (!ownsSearch) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const document = await SavedLeadModel.findOneAndUpdate(
      { userId, provider: input.business.provider, providerPlaceId: input.business.providerId },
      {
        $set: { sourceSearchId: input.searchId, businessSnapshot: input.business },
        $setOnInsert: { status: 'NEW', priority: 'MEDIUM' },
      },
      { upsert: true, new: true },
    )
      .lean()
      .exec();
    return this.serialize(document, [], []);
  }

  public async list(userId: string): Promise<SavedLead[]> {
    const leads = await SavedLeadModel.find({ userId }).sort({ createdAt: -1 }).lean().exec();
    if (leads.length === 0) return [];
    const ids = leads.map((lead) => lead._id);
    const [notes, tags] = await Promise.all([
      LeadNoteModel.find({ savedLeadId: mongoose.trusted({ $in: ids }), userId })
        .sort({ createdAt: -1 })
        .lean()
        .exec(),
      LeadTagModel.find({ savedLeadId: mongoose.trusted({ $in: ids }), userId })
        .lean()
        .exec(),
    ]);
    return leads.map((lead) =>
      this.serialize(
        lead,
        notes.filter((note) => note.savedLeadId.toString() === lead._id.toString()),
        tags.filter((tag) => tag.savedLeadId.toString() === lead._id.toString()),
      ),
    );
  }

  public async get(userId: string, id: string): Promise<SavedLead> {
    this.assertValidId(id);
    const lead = await SavedLeadModel.findOne({ _id: id, userId }).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    const [notes, tags] = await Promise.all([
      LeadNoteModel.find({ savedLeadId: id, userId }).sort({ createdAt: -1 }).lean().exec(),
      LeadTagModel.find({ savedLeadId: id, userId }).lean().exec(),
    ]);
    return this.serialize(lead, notes, tags);
  }

  public async update(userId: string, id: string, input: UpdateLeadRequest): Promise<SavedLead> {
    this.assertValidId(id);
    const values: Record<string, unknown> = { ...input };
    if (input.followUpAt !== undefined)
      values.followUpAt = input.followUpAt === null ? null : new Date(input.followUpAt);
    const lead = await SavedLeadModel.findOneAndUpdate(
      { _id: id, userId },
      { $set: values },
      { new: true },
    )
      .lean()
      .exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    return this.serialize(lead, [], []);
  }

  public async addNote(userId: string, id: string, body: string): Promise<void> {
    await this.assertLead(userId, id);
    await LeadNoteModel.create({ savedLeadId: id, userId, body });
  }

  public async addTag(userId: string, id: string, name: string): Promise<void> {
    await this.assertLead(userId, id);
    await LeadTagModel.findOneAndUpdate(
      { savedLeadId: id, userId, normalizedName: name.toLowerCase() },
      { $setOnInsert: { name } },
      { upsert: true },
    ).exec();
  }

  public async delete(userId: string, id: string): Promise<void> {
    this.assertValidId(id);
    const lead = await SavedLeadModel.findOneAndDelete({ _id: id, userId }).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    await Promise.all([
      LeadNoteModel.deleteMany({ savedLeadId: id, userId }).exec(),
      LeadTagModel.deleteMany({ savedLeadId: id, userId }).exec(),
    ]);
  }

  private async assertLead(userId: string, id: string) {
    this.assertValidId(id);
    if (!(await SavedLeadModel.exists({ _id: id, userId })))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
  }

  private assertValidId(id: string): void {
    if (!Types.ObjectId.isValid(id))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
  }

  private serialize(
    lead: {
      _id: Types.ObjectId;
      businessSnapshot: unknown;
      status: string;
      priority: string;
      assignedPerson?: string | null;
      followUpAt?: Date | null;
      estimatedValue?: number | null;
    },
    notes: Array<{ _id: Types.ObjectId; body: string; createdAt: Date }>,
    tags: Array<{ _id: Types.ObjectId; name: string }>,
  ): SavedLead {
    return {
      id: lead._id.toString(),
      business: businessResultSchema.parse(lead.businessSnapshot),
      status: lead.status as SavedLead['status'],
      priority: lead.priority as SavedLead['priority'],
      assignedPerson: lead.assignedPerson ?? null,
      followUpAt: lead.followUpAt?.toISOString() ?? null,
      estimatedValue: lead.estimatedValue ?? null,
      notes: notes.map((note) => ({
        id: note._id.toString(),
        body: note.body,
        createdAt: note.createdAt.toISOString(),
      })),
      tags: tags.map((tag) => ({ id: tag._id.toString(), name: tag.name })),
    };
  }
}
