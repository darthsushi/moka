export const STAFF_REVIEW_STATUSES = ['pending', 'in_review', 'approved', 'suspended', 'rejected'];
const TABS = ['unassigned', 'mine', 'reassign'];

export function reviewHubPath({ tab = 'mine', status = '', search = '', onlyOrphaned = true } = {}) {
  validateEntry({ tab, status, search, onlyOrphaned }, true);
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  if (tab === 'reassign' && !onlyOrphaned) params.set('only_orphaned', 'false');
  return `/review-hub${params.size ? `?${params}` : ''}#${tab}`;
}

function validateEntry({ tab, status, search, onlyOrphaned }, isAdmin) {
  if (!TABS.includes(tab) || (tab === 'reassign' && !isAdmin) ||
      (status && !STAFF_REVIEW_STATUSES.includes(status)) ||
      (tab === 'unassigned' && status && status !== 'pending') ||
      typeof search !== 'string' || search.length > 200 || typeof onlyOrphaned !== 'boolean' ||
      (tab !== 'reassign' && !onlyOrphaned)) throw new Error('INVALID_REVIEW_LINK');
}

export function readReviewHubEntry(search, tab, isAdmin) {
  const params = new URLSearchParams(search);
  if (['status', 'search', 'only_orphaned'].some(key => params.getAll(key).length > 1) ||
      (params.has('only_orphaned') && !['true', 'false'].includes(params.get('only_orphaned')))) throw new Error('INVALID_REVIEW_LINK');
  const entry = { status: params.get('status') ?? '', search: params.get('search') ?? '', onlyOrphaned: params.get('only_orphaned') !== 'false' };
  validateEntry({ ...entry, tab }, isAdmin);
  return entry;
}

function checkQueue(data, status) {
  if (!Number.isSafeInteger(data?.total) || data.total < 0 || !Array.isArray(data.rows) || data.rows.length > data.total ||
      data.rows.some(row => typeof row.id !== 'string' || row.owner_status === 'withdrawn' ||
        !STAFF_REVIEW_STATUSES.includes(row.review_status) || (status && row.review_status !== status))) throw new Error('INVALID_STAFF_DASHBOARD_DATA');
  return data;
}

// Use authoritative RPC totals, never counts derived from a five-row preview.
export async function loadStaffDashboard(list, role, { signal } = {}) {
  if (!['admin', 'moderator'].includes(role)) throw new Error('REVIEW_FORBIDDEN');
  const isAdmin = role === 'admin';
  const request = async (tab, status = '', onlyOrphaned = true, pageSize = 5) => {
    if (signal?.aborted) throw new Error('STAFF_DASHBOARD_CANCELLED');
    const data = await list({ tab, status, search: '', page: 1, pageSize, onlyOrphaned, signal });
    if (signal?.aborted) throw new Error('STAFF_DASHBOARD_CANCELLED');
    return checkQueue(data, status);
  };
  const core = async () => {
    const [unassigned, mine, reassign] = await Promise.all([
      request('unassigned', 'pending'),
      Promise.all(STAFF_REVIEW_STATUSES.map(status => request('mine', status))),
      isAdmin ? request('reassign') : Promise.resolve(null)
    ]);
    const mineReview = Object.fromEntries(STAFF_REVIEW_STATUSES.map((key, i) => [key, mine[i].total]));
    return {
      unassigned: unassigned.total, unassignedItems: unassigned.rows,
      mineReview, mineTotal: mine.reduce((sum, group) => sum + group.total, 0),
      minePending: mineReview.pending, mineReviewing: mineReview.in_review,
      mineItems: mine.slice(0, 2).flatMap(group => group.rows)
        .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)).slice(0, 5),
      ...(isAdmin ? { reassign: reassign.total, reassignItems: reassign.rows } : {})
    };
  };
  // Failure of the optional global chart must not hide the working personal queues.
  const global = isAdmin ? Promise.all(STAFF_REVIEW_STATUSES.map(status => request('reassign', status, false, 1))) : Promise.resolve(null);
  const [queues, distribution] = await Promise.allSettled([core(), global]);
  if (signal?.aborted) throw new Error('STAFF_DASHBOARD_CANCELLED');
  if (queues.status === 'rejected') throw queues.reason;
  const globalReview = isAdmin && distribution.status === 'fulfilled'
    ? Object.fromEntries(STAFF_REVIEW_STATUSES.map((key, i) => [key, distribution.value[i].total])) : null;
  return { ...queues.value, globalReview,
    globalTotal: globalReview ? Object.values(globalReview).reduce((sum, value) => sum + value, 0) : undefined,
    globalError: isAdmin && distribution.status === 'rejected' };
}
