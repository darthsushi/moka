export const REPORT_VERSION = 1;
export const INVENTORY_SORT = Object.freeze({ field: 'created_at', direction: 'desc' });
export const REPORT_FILTERS = Object.freeze({
  search: '', faceCount: null, country: null, state: null, city: null,
  type: null, visibility: null, owner_status: null, review_status: null
});
const ENUM_FILTERS = {
  type: ['UNIPOLE_BILLBOARD', 'HAND_PAINTED_MURAL', 'BARRICADE', 'BUILDING_WRAP'],
  visibility: ['public', 'private', 'unlisted'],
  owner_status: ['active', 'paused'],
  review_status: ['pending', 'in_review', 'approved', 'suspended', 'rejected']
};

// Persist identifiers and values, never translated labels, SQL or pagination.
export function normalizeReportFilters(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !Object.hasOwn(REPORT_FILTERS, key))) {
    throw new Error('INVALID_REPORT_FILTERS');
  }
  return Object.fromEntries(Object.keys(REPORT_FILTERS).map(key => {
    const value = input[key] ?? REPORT_FILTERS[key];
    if (key === 'search') {
      if (typeof value !== 'string' || value.length > 200) throw new Error('INVALID_REPORT_FILTERS');
      return [key, value.trim()];
    }
    if (value === null) return [key, null];
    const list = value instanceof Set ? [...value] : Array.isArray(value) ? value : [value];
    if (list.length > 100 || list.some(item => key === 'faceCount'
      ? !Number.isInteger(item) || item < 0 || item > 32767
      : typeof item !== 'string' || !item.trim() || item.length > 160 ||
        (ENUM_FILTERS[key] && !ENUM_FILTERS[key].includes(item)))) {
      throw new Error('INVALID_REPORT_FILTERS');
    }
    // Empty selections follow the existing inventory query's no-filter semantics.
    return [key, list.length ? [...new Set(list)] : null];
  }));
}

export function reportConfiguration(filters) {
  return { version: REPORT_VERSION, filters: normalizeReportFilters(filters), sort: { ...INVENTORY_SORT } };
}

export function readReportConfiguration(configuration) {
  if (configuration?.version !== REPORT_VERSION ||
      configuration?.sort?.field !== INVENTORY_SORT.field ||
      configuration?.sort?.direction !== INVENTORY_SORT.direction) {
    throw new Error('UNSUPPORTED_REPORT_VERSION');
  }
  return reportConfiguration(configuration.filters);
}

export function hasInventoryReportFilters(filters) {
  return Object.entries(normalizeReportFilters(filters)).some(([key, value]) => {
    if (key === 'search') return Boolean(value);
    if (value === null) return false;
    const defaults = ENUM_FILTERS[key];
    return !defaults || defaults.some(item => !value.includes(item));
  });
}

export function reportConfigurationsEqual(left, right) {
  const canonical = configuration => {
    const normalized = readReportConfiguration(configuration);
    for (const [key, value] of Object.entries(normalized.filters)) {
      if (Array.isArray(value)) {
        normalized.filters[key] = ENUM_FILTERS[key]?.every(item => value.includes(item)) ? null : [...value].sort();
      }
    }
    return JSON.stringify(normalized);
  };
  return canonical(left) === canonical(right);
}

export function normalizeReportName(name) {
  if (typeof name !== 'string' || !name.trim() || [...name.trim()].length > 120) {
    throw new Error('INVALID_REPORT_NAME');
  }
  return name.trim();
}

export function reportFilterSummary(filters, t) {
  return Object.entries(normalizeReportFilters(filters)).filter(([key, value]) =>
    key === 'search' ? Boolean(value) : value !== null
  ).map(([key, value]) => {
    const label = t(`reports:filters.${key}`);
    const namespace = { type: 'types', visibility: 'visibility', owner_status: 'ownerStatuses', review_status: 'reviewStatuses' }[key];
    const values = Array.isArray(value) ? value : [value];
    return [label, values.map(item => namespace ? t(`placements:${namespace}.${item}`) : String(item)).join(', ')];
  });
}

export function reportFilename(name, date = new Date()) {
  // Strip control characters as well as filesystem-reserved characters.
  // eslint-disable-next-line no-control-regex
  const safeName = name.normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/g, '').slice(0, 90) || 'inventory';
  return `${safeName}-${date.toISOString().slice(0, 10)}.xlsx`;
}

// Read until exhausted even when the API returns fewer rows than requested.
export async function collectInventoryExport(fetchPage, { maxRows = 10000, onProgress = () => {} } = {}) {
  const rows = [];
  let cursor = null;
  const ids = new Set();
  while (true) {
    const batch = await fetchPage(cursor);
    if (!batch.length) return rows;
    for (const row of batch) {
      if (ids.has(row.id)) throw new Error('REPORT_EXPORT_CHANGED');
      ids.add(row.id);
      rows.push(row);
    }
    if (rows.length > maxRows) throw new Error('REPORT_EXPORT_TOO_LARGE');
    const last = batch.at(-1);
    const next = { createdAt: last.created_at, id: last.id };
    if (cursor?.id === next.id) throw new Error('REPORT_EXPORT_CHANGED');
    cursor = next;
    onProgress(rows.length);
  }
}
