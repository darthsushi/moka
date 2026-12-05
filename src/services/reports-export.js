import { reportFilterSummary } from '../helpers/reports.helpers.js';

// ExcelJS is loaded only when exporting. Strings are written as text, never formulas.
export async function createInventoryWorkbook({ name, filters, placements, t, generatedAt = new Date() }) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MOKA';
  workbook.created = generatedAt;
  const summary = workbook.addWorksheet(t('reports:excel.summary'));
  const spaces = workbook.addWorksheet(t('reports:excel.placements'));
  const faces = workbook.addWorksheet(t('reports:excel.faces'));
  const faceCount = placements.reduce((count, placement) => count + (placement.faces?.length ?? 0), 0);
  if (faceCount > 100000) throw new Error('REPORT_EXPORT_TOO_LARGE');

  summary.addRows([
    [t('reports:name'), name],
    [t('reports:excel.generatedAt'), generatedAt.toISOString()],
    [t('reports:excel.currency'), 'MXN'],
    [t('reports:excel.placements'), placements.length],
    [t('reports:excel.faces'), faceCount],
    [t('reports:excel.notes'), t('reports:excel.liveData')],
    ...reportFilterSummary(filters, t)
  ]);
  const spaceKeys = ['code', 'type', 'country', 'state', 'city', 'display_name', 'face_count', 'structure_height',
    'visibility', 'owner_status', 'review_status', 'latitude', 'longitude', 'description'];
  spaces.addRow(spaceKeys.map(key => t(`reports:excel.columns.${key}`)));
  faces.addRow(['code', 'face', 'display_width', 'display_height', 'period_price', 'dayFrom', 'dayTo']
    .map(key => t(`reports:excel.columns.${key}`)));
  const translateValue = (key, value) => {
    const namespace = { type: 'types', visibility: 'visibility', owner_status: 'ownerStatuses', review_status: 'reviewStatuses' }[key];
    return namespace && value ? t(`placements:${namespace}.${value}`) : value ?? '';
  };
  for (const placement of placements) {
    if ((placement.faces?.length ?? 0) !== placement.face_count) throw new Error('REPORT_EXPORT_CHANGED');
    spaces.addRow(spaceKeys.map(key => translateValue(key, placement[key])));
    for (const [index, face] of (placement.faces ?? []).toSorted((a, b) => a.id.localeCompare(b.id)).entries()) {
      const range = face.day_range?.match(/^\[(\d+),(\d+)\)$/);
      faces.addRow([placement.code, index + 1, Number(face.display_width), Number(face.display_height),
        Number(face.period_price), range ? Number(range[1]) : '', range ? Number(range[2]) - 1 : '']);
    }
  }
  for (const sheet of [summary, spaces, faces]) {
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach((column, index) => { column.width = sheet === summary && index === 1 ? 75 : 24; });
    sheet.eachRow(row => { row.alignment = { vertical: 'top', wrapText: true }; });
    if (sheet !== summary) sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columnCount } };
  }
  faces.getColumn(5).numFmt = '#,##0.00 "MXN"';
  return workbook;
}

