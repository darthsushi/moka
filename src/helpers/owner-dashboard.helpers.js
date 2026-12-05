export const OWNER_REVIEW_STATUSES = ['pending', 'in_review', 'approved', 'suspended', 'rejected'];
export const OWNER_PLACEMENT_TYPES = ['UNIPOLE_BILLBOARD', 'HAND_PAINTED_MURAL', 'BARRICADE', 'BUILDING_WRAP'];
const LINK_FILTERS = {
  review_status: OWNER_REVIEW_STATUSES,
  type: OWNER_PLACEMENT_TYPES,
  visibility: ['public', 'private', 'unlisted'],
  owner_status: ['active', 'paused']
};

export function ownerInventoryPath(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, values] of Object.entries(filters)) {
    if (!LINK_FILTERS[key] || !Array.isArray(values) || !values.length || values.some(value => !LINK_FILTERS[key].includes(value))) {
      throw new Error('INVALID_OWNER_INVENTORY_LINK');
    }
    [...new Set(values)].forEach(value => params.append(key, value));
  }
  return `/inventory${params.size ? `?${params}` : ''}#all`;
}

export function readOwnerInventoryFilters(search, tabStatuses = null) {
  const params = new URLSearchParams(search);
  const filters = {};
  for (const [key, allowed] of Object.entries(LINK_FILTERS)) {
    const values = [...new Set(params.getAll(key))];
    if (!values.length) continue;
    if (values.length > allowed.length || values.some(value => !allowed.includes(value)) ||
        (key === 'review_status' && tabStatuses && values.some(value => !tabStatuses.includes(value)))) {
      throw new Error('INVALID_OWNER_INVENTORY_LINK');
    }
    filters[key] = values;
  }
  return filters;
}

function emptySummary() {
  return {
    total: 0, faces: 0, published: 0, withdrawn: 0,
    review: Object.fromEntries(OWNER_REVIEW_STATUSES.map(key => [key, 0])),
    types: Object.fromEntries(OWNER_PLACEMENT_TYPES.map(key => [key, 0])),
    availability: { active: 0, paused: 0 }, visibility: { public: 0, private: 0, unlisted: 0 }
  };
}

// Read the full owner inventory with a stable cursor, even if the API caps each batch.
// Accumulate counters rather than retaining all placement records in the browser.
export async function collectOwnerInventorySummary(fetchPage, signal) {
  const summary = emptySummary();
  let cursor = null;
  while (true) {
    if (signal?.aborted) throw new Error('OWNER_DASHBOARD_CANCELLED');
    const rows = await fetchPage(cursor);
    if (!rows.length) return {
      ...summary, approved: summary.review.approved,
      reviewing: summary.review.pending + summary.review.in_review,
      attention: summary.review.rejected + summary.review.suspended
    };
    for (const row of rows) {
      if (typeof row.id !== 'string' || (cursor && row.id <= cursor)) throw new Error('OWNER_DASHBOARD_CHANGED');
      cursor = row.id;
      if (row.owner_status === 'withdrawn') { summary.withdrawn += 1; continue; }
      if (!Object.hasOwn(summary.review, row.review_status) || !Object.hasOwn(summary.types, row.type) ||
          !Object.hasOwn(summary.visibility, row.visibility) || !Object.hasOwn(summary.availability, row.owner_status) ||
          !Number.isInteger(row.face_count) || row.face_count < 0) throw new Error('INVALID_OWNER_DASHBOARD_DATA');
      summary.total += 1;
      summary.faces += row.face_count;
      summary.review[row.review_status] += 1;
      summary.types[row.type] += 1;
      summary.visibility[row.visibility] += 1;
      summary.availability[row.owner_status] += 1;
      if (row.visibility === 'public' && row.owner_status === 'active' && row.review_status === 'approved') summary.published += 1;
    }
  }
}
