import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildLeadWorkbook } from '../src/modules/exports/export.service.js';

describe('OSM XLSX export', () => {
  it('creates an Excel-readable workbook with formatting and OSM fields', async () => {
    const bytes = await buildLeadWorkbook(
      [
        {
          business: {
            id: 'openstreetmap:node:1',
            provider: 'OPENSTREETMAP',
            providerId: 'node/1',
            osmType: 'node',
            osmId: 1,
            name: 'Test Restaurant',
            category: 'Restaurant',
            type: 'Restaurant',
            scale: 'Small',
            phone: null,
            mobile: null,
            email: 'hello@example.test',
            website: null,
            openingHours: null,
            address: {
              fullAddress: 'Bhubaneswar, Odisha',
              locality: null,
              city: 'Bhubaneswar',
              district: null,
              state: 'Odisha',
              pincode: null,
              country: 'India',
            },
            latitude: 20.2961,
            longitude: 85.8245,
            distanceMeters: 1240,
            leadScore: 65,
            dataQuality: 70,
            crmStatus: 'FOLLOW_UP',
            notes: 'Call tomorrow',
            tags: ['priority'],
            source: 'OpenStreetMap',
            searchLocation: 'Bhubaneswar, Odisha, India',
            searchRadiusMeters: 5000,
            searchDate: '2026-08-11T00:00:00.000Z',
          },
          crmStatus: 'FOLLOW_UP',
          notes: 'Call tomorrow',
          tags: 'priority',
        },
      ],
      'Bhubaneswar, Odisha, India',
      '2026-08-11',
    );
    const workbook = new ExcelJS.Workbook();
    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    await workbook.xlsx.load(arrayBuffer);
    const sheet = workbook.getWorksheet('Leads');
    expect(sheet?.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
    expect(sheet?.autoFilter).toBe('A1:AC1');
    expect(sheet?.getCell('D2').value).toBe('Test Restaurant');
    expect(sheet?.getCell('G2').value).toBe('hello@example.test');
    expect(sheet?.getCell('Y2').value).toBe('OpenStreetMap');
    expect(sheet?.getCell('V2').value).toBe('FOLLOW_UP');
    expect(sheet?.getCell('W2').value).toBe('Call tomorrow');
    expect(workbook.getWorksheet('Data licence')?.getCell('A1').value).toContain(
      'OpenStreetMap contributors',
    );
  }, 15000);
});
