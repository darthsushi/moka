import test from 'node:test';
import assert from 'node:assert/strict';
import { createInstance } from 'i18next';
import resources from '../src/i18n/resources.js';
import { hasInventoryReportFilters, reportConfigurationsEqual, reportConfiguration, readReportConfiguration, normalizeReportName, reportFilename, collectInventoryExport } from '../src/helpers/reports.helpers.js';
import { createInventoryWorkbook } from '../src/services/reports-export.js';

test('saved filters round-trip review tab, search, geography and enum values without labels or pagination', () => {
  const config = reportConfiguration({ search: '  YUC-1 ', country: new Set(['México']), review_status: ['pending', 'in_review'] });
  assert.deepEqual(readReportConfiguration(JSON.parse(JSON.stringify(config))), config);
  const jsonbOrder = { sort: config.sort, version: config.version, filters: Object.fromEntries(Object.entries(config.filters).reverse()) };
  assert.deepEqual(readReportConfiguration(jsonbOrder), config);
  assert.equal(config.filters.search, 'YUC-1');
  assert.deepEqual(config.filters.review_status, ['pending', 'in_review']);
  assert.deepEqual(reportConfiguration({ city: [] }).filters.city, null);
  assert.throws(() => reportConfiguration({ user_id: 'another-owner' }), /INVALID_REPORT_FILTERS/);
  assert.throws(() => reportConfiguration({ review_status: ['draft'] }), /INVALID_REPORT_FILTERS/);
  assert.throws(() => reportConfiguration({ country: ['x'.repeat(161)] }), /INVALID_REPORT_FILTERS/);
  assert.throws(() => reportConfiguration({ faceCount: ['2'] }), /INVALID_REPORT_FILTERS/);
  assert.throws(() => readReportConfiguration({ ...config, version: 2 }), /UNSUPPORTED_REPORT_VERSION/);
  assert.throws(() => readReportConfiguration({ ...config, sort: { field: 'user_id', direction: 'asc' } }), /UNSUPPORTED_REPORT_VERSION/);
  assert.equal(normalizeReportName('  Poniente  '), 'Poniente');
  assert.throws(() => normalizeReportName('   '), /INVALID_REPORT_NAME/);
  assert.throws(() => normalizeReportName('a'.repeat(121)), /INVALID_REPORT_NAME/);
  assert.equal(reportFilename('Mérida/privados:', new Date('2026-12-04Z')), 'Mérida-privados--2026-12-04.xlsx');
});

test('export follows cursors past API row limits and fails rather than returning partial results', async () => {
  const records = Array.from({ length: 1205 }, (_, i) => ({ id: String(i), created_at: '2026-01-01T00:00:00Z' }));
  const cursors = [];
  const fetchPage = async cursor => {
    cursors.push(cursor);
    const start = cursor ? Number(cursor.id) + 1 : 0;
    return records.slice(start, start + 137);
  };
  assert.equal((await collectInventoryExport(fetchPage)).length, 1205);
  assert.equal(cursors[1].id, '136');
  await assert.rejects(collectInventoryExport(fetchPage, { maxRows: 1000 }), /REPORT_EXPORT_TOO_LARGE/);
  await assert.rejects(collectInventoryExport(async () => records.slice(0, 1)), /REPORT_EXPORT_CHANGED/);
  let request = 0;
  await assert.rejects(collectInventoryExport(async () => { if (request++) throw Error('network'); return records.slice(0, 5); }), /network/);
});

test('save visibility recognizes effective inventory filters rather than defaults or selection order', () => {
  const defaults = {
    search: '   ', country: [], owner_status: ['active', 'paused'],
    visibility: ['public', 'private', 'unlisted'],
    type: ['UNIPOLE_BILLBOARD', 'HAND_PAINTED_MURAL', 'BARRICADE', 'BUILDING_WRAP'],
    review_status: ['pending', 'in_review', 'approved', 'suspended', 'rejected']
  };
  assert.equal(hasInventoryReportFilters({}), false);
  assert.equal(hasInventoryReportFilters(defaults), false);
  for (const filters of [{ search: 'YUC-1' }, { city: ['Mérida'] }, { faceCount: [1] },
    { visibility: ['private'] }, { owner_status: ['active'] }, { review_status: ['pending', 'in_review'] }]) {
    assert.equal(hasInventoryReportFilters(filters), true);
  }
  assert.equal(reportConfigurationsEqual(reportConfiguration(defaults), reportConfiguration({})), true);
  assert.equal(reportConfigurationsEqual(reportConfiguration({ review_status: ['in_review', 'pending'] }),
    reportConfiguration({ review_status: ['pending', 'in_review'] })), true);
  assert.equal(reportConfigurationsEqual(reportConfiguration({ visibility: ['private'] }), reportConfiguration({})), false);
});

test('Excel round-trip preserves numeric prices, half-open day ranges, language and safe text without share tokens', async () => {
  const i18n = createInstance();
  await i18n.init({ resources, lng: 'es', fallbackLng: 'es' });
  const placements = [{ id: 'private-id', code: 'MX-YUC-1', type: 'UNIPOLE_BILLBOARD',
    country: 'México', face_count: 1, visibility: 'private', owner_status: 'active', review_status: 'approved',
    description: '=HYPERLINK("https://example.com")', share_token: 'MUST-NOT-EXPORT',
    faces: [{ id: 'face-1', display_width: '12.50', display_height: '6', period_price: '1234.50', day_range: '[15,31)' }] }];
  const workbook = await createInventoryWorkbook({ name: 'Poniente', filters: reportConfiguration({}).filters, placements, t: i18n.t.bind(i18n) });
  const bytes = await workbook.xlsx.writeBuffer();
  const { default: ExcelJS } = await import('exceljs');
  const loaded = await new ExcelJS.Workbook().xlsx.load(bytes);
  assert.deepEqual(loaded.worksheets.map(sheet => sheet.name), ['Resumen', 'Espacios', 'Caras']);
  const faces = loaded.getWorksheet('Caras');
  assert.equal(faces.getCell('E2').value, 1234.5);
  assert.equal(faces.getCell('F2').value, 15);
  assert.equal(faces.getCell('G2').value, 30);
  assert.equal(loaded.getWorksheet('Espacios').getCell('N2').value, placements[0].description);
  assert.equal(loaded.getWorksheet('Espacios').getCell('I2').value, 'Privado');
  assert.ok(!JSON.stringify(loaded.model).includes('MUST-NOT-EXPORT'));
  await i18n.changeLanguage('en');
  const english = await createInventoryWorkbook({ name: 'West', filters: {}, placements, t: i18n.t.bind(i18n) });
  assert.equal(english.getWorksheet('Faces').getCell('E2').value, 1234.5);
  await assert.rejects(createInventoryWorkbook({ name: 'X', filters: {}, placements: [{ ...placements[0], face_count: 2 }], t: i18n.t.bind(i18n) }), /REPORT_EXPORT_CHANGED/);
});
