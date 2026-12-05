import { collectInventoryExport, normalizeReportFilters, reportFilename } from '../helpers/reports.helpers.js';
import { placementsService } from './placements.service';
import { requireReportOwner } from './reports.service';
import { createInventoryWorkbook } from './reports-export';

export async function downloadInventoryReport({ name, filters, t, onProgress }) {
  const userId = await requireReportOwner();
  const generatedAt = new Date();
  const normalizedFilters = normalizeReportFilters(filters);
  const placements = await collectInventoryExport(cursor => placementsService.getInventoryExportPage({
    userId, filters: normalizedFilters, cursor
  }), { onProgress });
  const workbook = await createInventoryWorkbook({ name, filters: normalizedFilters, placements, t, generatedAt });
  const buffer = await workbook.xlsx.writeBuffer();
  // A sign-out/account switch during a long export must not download the previous account's data.
  if (await requireReportOwner() !== userId) throw new Error('AUTH_REQUIRED');
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = reportFilename(name, generatedAt);
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
