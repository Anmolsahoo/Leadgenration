import {
  businessResultSchema,
  type BusinessResult,
  type ExportHistoryItem,
  type ExportRequest,
} from '@leadsphere/contracts';
import ExcelJS from 'exceljs';
import mongoose, { Types } from 'mongoose';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/app-error.js';
import { LeadNoteModel } from '../leads/lead-note.model.js';
import { LeadTagModel } from '../leads/lead-tag.model.js';
import { SavedLeadModel } from '../leads/saved-lead.model.js';
import { buildSearchPlaceQuery } from '../searches/search-result-query.js';
import { SearchPlaceModel } from '../searches/search-place.model.js';
import { SearchModel } from '../searches/search.model.js';
import { ExportJobModel } from './export-job.model.js';
import { ExportPolicyService } from './export-policy.service.js';
import { getLeadSphereCategory } from '../providers/osm/osm-category-mapping.js';
import { calculateDataQuality } from '../providers/osm/overpass-normalizer.js';

const xlsxMimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'location'
  );
}

export interface ExportWorkbookRow {
  business: BusinessResult;
  crmStatus: string;
  notes: string;
  tags: string;
}

export async function buildLeadWorkbook(
  rows: ExportWorkbookRow[],
  locationName: string,
  searchDate: string,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'LeadSphere';
  workbook.created = new Date();
  workbook.subject = 'OpenStreetMap business leads';
  const sheet = workbook.addWorksheet('Leads', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = [
    { header: 'Category', key: 'Category', width: 20 },
    { header: 'Type', key: 'Type', width: 20 },
    { header: 'Scale', key: 'Scale', width: 14 },
    { header: 'Business Name', key: 'Business Name', width: 30 },
    { header: 'Phone', key: 'Phone', width: 18 },
    { header: 'Mobile', key: 'Mobile', width: 18 },
    { header: 'Email', key: 'Email', width: 28 },
    { header: 'Website', key: 'Website', width: 32 },
    { header: 'Full Address', key: 'Full Address', width: 40 },
    { header: 'Locality', key: 'Locality', width: 22 },
    { header: 'City', key: 'City', width: 20 },
    { header: 'District', key: 'District', width: 20 },
    { header: 'State', key: 'State', width: 20 },
    { header: 'Pincode', key: 'Pincode', width: 12 },
    { header: 'Country', key: 'Country', width: 18 },
    { header: 'Opening Hours', key: 'Opening Hours', width: 24 },
    { header: 'Latitude', key: 'Latitude', width: 13 },
    { header: 'Longitude', key: 'Longitude', width: 13 },
    { header: 'Distance KM', key: 'Distance KM', width: 14 },
    { header: 'Lead Score', key: 'Lead Score', width: 12 },
    { header: 'Data Quality', key: 'Data Quality', width: 14 },
    { header: 'CRM Status', key: 'CRM Status', width: 14 },
    { header: 'Notes', key: 'Notes', width: 32 },
    { header: 'Tags', key: 'Tags', width: 24 },
    { header: 'Source', key: 'Source', width: 18 },
    { header: 'Provider ID', key: 'Provider ID', width: 22 },
    { header: 'Search Location', key: 'Search Location', width: 35 },
    { header: 'Search Radius KM', key: 'Search Radius KM', width: 17 },
    { header: 'Search Date', key: 'Search Date', width: 14 },
  ];
  for (const { business, crmStatus, notes, tags } of rows) {
    sheet.addRow({
      Category: business.category,
      Type: business.type,
      Scale: business.scale,
      'Business Name': business.name,
      Phone: business.phone ?? 'Not listed',
      Mobile: business.mobile ?? 'Not listed',
      Email: business.email ?? 'Not listed',
      Website: business.website ?? 'No website listed',
      'Full Address': business.address.fullAddress ?? 'Partial address',
      Locality: business.address.locality ?? 'Not listed',
      City: business.address.city ?? 'Not listed',
      District: business.address.district ?? 'Not listed',
      State: business.address.state ?? 'Not listed',
      Pincode: business.address.pincode ?? 'Not listed',
      Country: business.address.country ?? 'Not listed',
      'Opening Hours': business.openingHours ?? 'Not listed',
      Latitude: business.latitude,
      Longitude: business.longitude,
      'Distance KM': business.distanceMeters / 1_000,
      'Lead Score': business.leadScore,
      'Data Quality': business.dataQuality,
      'CRM Status': crmStatus,
      Notes: notes,
      Tags: tags,
      Source: business.source,
      'Provider ID': business.providerId,
      'Search Location': locationName,
      'Search Radius KM': business.searchRadiusMeters / 1_000,
      'Search Date': searchDate,
    });
  }
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F172A' },
  };
  sheet.autoFilter = { from: 'A1', to: 'AC1' };
  sheet.getColumn('Distance KM').numFmt = '0.00';
  sheet.getColumn('Latitude').numFmt = '0.000000';
  sheet.getColumn('Longitude').numFmt = '0.000000';

  const licence = workbook.addWorksheet('Data licence');
  licence.getColumn(1).width = 100;
  licence.addRow(['Data © OpenStreetMap contributors, available under the ODbL.']);
  licence.addRow(['https://www.openstreetmap.org/copyright']);
  licence.getCell('A1').font = { bold: true };
  licence.getCell('A2').value = {
    text: 'OpenStreetMap copyright and licence',
    hyperlink: 'https://www.openstreetmap.org/copyright',
  };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export interface ExportDownload {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}

export class ExportService {
  public constructor(private readonly policy = new ExportPolicyService()) {}

  public async createXlsx(
    userId: string,
    input: ExportRequest,
  ): Promise<ExportDownload & { id: string }> {
    if (!Types.ObjectId.isValid(input.searchId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const search = await SearchModel.findOne({ _id: input.searchId, userId }).lean().exec();
    if (!search) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const query = buildSearchPlaceQuery(input.searchId, {
      page: 1,
      limit: 100,
      ...input.filters,
    });
    const inferredCategory = getLeadSphereCategory(search.businessType ?? '');
    const resolvedCategory =
      !search.category || (search.category === 'Other' && inferredCategory !== 'Other')
        ? inferredCategory
        : search.category;
    const resolvedType = (search.businessType ?? 'Business')
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
    const resolvedScale = search.scale ?? 'Unknown';
    if (input.filters?.category === resolvedCategory)
      delete query.filter['providerSnapshot.category'];
    if (input.filters?.type === resolvedType) delete query.filter['providerSnapshot.type'];
    if (input.filters?.scale === resolvedScale) delete query.filter['providerSnapshot.scale'];
    if (input.providerIds?.length)
      query.filter.providerPlaceId = mongoose.trusted({ $in: input.providerIds });
    const documents = await SearchPlaceModel.find(query.filter)
      .sort(query.sort)
      .limit(100)
      .lean()
      .exec();
    const businesses = documents.map((document) => {
      const business = businessResultSchema.parse({
        ...(document.providerSnapshot as Record<string, unknown>),
        distanceMeters: document.distanceMeters,
        leadScore: document.leadScore,
      });
      return businessResultSchema.parse({
        ...business,
        category: resolvedCategory,
        type:
          business.type === 'Business'
            ? resolvedType
            : business.type,
        scale: resolvedScale ?? business.scale,
        searchLocation: search.locationName,
        searchRadiusMeters: search.radiusMeters,
        searchDate: search.createdAt.toISOString(),
        dataQuality: calculateDataQuality(business),
      });
    });
    if (businesses.length === 0)
      throw new AppError(400, 'NO_EXPORT_RESULTS', 'No businesses match this export.');

    const filename = `leads-${slug(resolvedCategory)}-${slug(resolvedType)}-${slug(resolvedScale)}-${slug(search.locationName.split(',')[0] ?? search.locationName)}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    const expiresAt = new Date(Date.now() + env.EXPORT_FILE_TTL_HOURS * 60 * 60 * 1_000);
    const exportId = new Types.ObjectId();
    await ExportJobModel.create({
      _id: exportId,
      userId,
      searchId: input.searchId,
      status: 'PROCESSING',
      selectionMode: input.providerIds?.length ? 'SELECTED' : 'FILTERED',
      allowedColumns: [],
      fileName: filename,
      mimeType: xlsxMimeType,
      expiresAt,
    });
    try {
      const allowedColumns = this.policy.allowedColumnsFor(businesses);
      const rows = await this.withCrmData(userId, businesses);
      const buffer = await buildLeadWorkbook(
        rows,
        search.locationName,
        search.createdAt.toISOString().slice(0, 10),
      );
      await ExportJobModel.findByIdAndUpdate(exportId, {
        status: 'COMPLETED',
        allowedColumns,
        recordCount: businesses.length,
        fileData: buffer,
        completedAt: new Date(),
      }).exec();
      return { id: exportId.toString(), buffer, filename, mimeType: xlsxMimeType };
    } catch (error: unknown) {
      const errorCode = error instanceof AppError ? error.code : 'XLSX_GENERATION_FAILED';
      await ExportJobModel.findByIdAndUpdate(exportId, {
        status: 'FAILED',
        errorCode,
      }).exec();
      if (error instanceof AppError) throw error;
      throw new AppError(500, 'XLSX_GENERATION_FAILED', 'The Excel file could not be generated.', {
        cause: error instanceof Error ? error.message : 'unknown',
      });
    }
  }

  public async list(userId: string): Promise<ExportHistoryItem[]> {
    const jobs = await ExportJobModel.find({ userId }).sort({ createdAt: -1 }).limit(100).lean().exec();
    return jobs.map((job) => this.serialize(job));
  }

  public async get(userId: string, id: string): Promise<ExportHistoryItem> {
    this.assertValidId(id);
    const job = await ExportJobModel.findOne({ _id: id, userId }).lean().exec();
    if (!job) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Export not found.');
    return this.serialize(job);
  }

  public async download(userId: string, id: string): Promise<ExportDownload> {
    this.assertValidId(id);
    const job = await ExportJobModel.findOne({ _id: id, userId }).select('+fileData').lean().exec();
    if (!job) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Export not found.');
    if (job.expiresAt && job.expiresAt.getTime() <= Date.now()) {
      await ExportJobModel.updateOne({ _id: id, userId }, { status: 'EXPIRED' }).exec();
      throw new AppError(410, 'EXPORT_EXPIRED', 'This export has expired. Generate a new file.');
    }
    if (job.status !== 'COMPLETED' || !job.fileData || !job.fileName)
      throw new AppError(409, 'EXPORT_NOT_READY', 'This export is not available for download.');
    return {
      buffer: Buffer.from(job.fileData.buffer),
      filename: job.fileName,
      mimeType: job.mimeType ?? xlsxMimeType,
    };
  }

  private async withCrmData(
    userId: string,
    businesses: BusinessResult[],
  ): Promise<ExportWorkbookRow[]> {
    const identities = businesses.map((business) => ({
      provider: business.provider,
      providerPlaceId: business.providerId,
    }));
    const leads = await SavedLeadModel.find({ userId, $or: identities }).lean().exec();
    const [notes, tags] = leads.length
      ? await Promise.all([LeadNoteModel.find({
          userId,
          $or: leads.map((lead) => ({ savedLeadId: lead._id })),
        })
          .sort({ createdAt: -1 })
          .lean()
          .exec(), LeadTagModel.find({ userId, $or: leads.map((lead) => ({ savedLeadId: lead._id })) }).lean().exec()])
      : [[], []];
    const leadsByIdentity = new Map(
      leads.map((lead) => [`${lead.provider}:${lead.providerPlaceId}`, lead]),
    );
    return businesses.map((business) => {
      const lead = leadsByIdentity.get(`${business.provider}:${business.providerId}`);
      return {
        business,
        crmStatus: lead?.status ?? 'NEW',
        notes: lead
          ? notes
              .filter((note) => note.savedLeadId.toString() === lead._id.toString())
              .map((note) => note.body)
              .join('\n')
          : '',
        tags: lead
          ? tags
              .filter((tag) => tag.savedLeadId.toString() === lead._id.toString())
              .map((tag) => tag.name)
              .join(', ')
          : '',
      };
    });
  }

  private assertValidId(id: string): void {
    if (!Types.ObjectId.isValid(id))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Export not found.');
  }

  private serialize(job: {
    _id: Types.ObjectId;
    searchId?: Types.ObjectId | null;
    status: string;
    selectionMode: string;
    recordCount: number;
    fileName?: string | null;
    createdAt: Date;
    completedAt?: Date | null;
    expiresAt?: Date | null;
    errorCode?: string | null;
  }): ExportHistoryItem {
    const expiresAt = job.expiresAt ?? null;
    return {
      id: job._id.toString(),
      searchId: job.searchId?.toString() ?? null,
      status: job.status as ExportHistoryItem['status'],
      selectionMode: job.selectionMode as ExportHistoryItem['selectionMode'],
      recordCount: job.recordCount,
      fileName: job.fileName ?? null,
      createdAt: job.createdAt.toISOString(),
      completedAt: job.completedAt?.toISOString() ?? null,
      expiresAt: expiresAt?.toISOString() ?? null,
      errorCode: job.errorCode ?? null,
      downloadable:
        job.status === 'COMPLETED' && Boolean(job.fileName) && (!expiresAt || expiresAt > new Date()),
    };
  }
}
