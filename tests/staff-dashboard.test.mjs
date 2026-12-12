import test from 'node:test';
import assert from 'node:assert/strict';
import { STAFF_REVIEW_STATUSES, loadStaffDashboard, reviewHubPath, readReviewHubEntry } from '../src/helpers/staff-dashboard.helpers.js';

const row = (id, status = 'pending', date = '2026-12-01T12:00:00Z') => ({ id, review_status: status,
  owner_status: 'active', created_at: date });
function fixture({ requests = [], globalError = false } = {}) {
  return async options => {
    requests.push(options);
    if (options.tab === 'unassigned') return { total: 1205, rows: [row('unassigned')] };
    if (options.tab === 'reassign' && options.onlyOrphaned) return { total: 2, rows: [row('orphan')] };
    if (options.tab === 'reassign') {
      if (globalError) throw Error('global unavailable');
      return { total: 100 + STAFF_REVIEW_STATUSES.indexOf(options.status), rows: [] };
    }
    const index = STAFF_REVIEW_STATUSES.indexOf(options.status);
    return { total: index + 1, rows: [row(`mine-${index}`, options.status, index === 1 ? '2026-11-01T12:00:00Z' : undefined)] };
  };
}

test('moderator summary uses server totals beyond preview limits, includes completed assignments and never requests admin data', async () => {
  const requests = [];
  const summary = await loadStaffDashboard(fixture({ requests }), 'moderator');
  assert.equal(summary.unassigned, 1205);
  assert.equal(summary.unassignedItems.length, 1);
  assert.equal(summary.mineTotal, 15);
  assert.equal(summary.minePending, 1);
  assert.equal(summary.mineReviewing, 2);
  assert.deepEqual(summary.mineItems.map(item => item.id), ['mine-1', 'mine-0']);
  assert.equal(requests.length, 6);
  assert.ok(requests.every(item => item.tab !== 'reassign' && item.page === 1 && item.search === ''));
  assert.equal(summary.reassign, undefined);
  assert.equal(summary.globalReview, null);
});

test('admin global distribution explicitly disables orphan filter while reassignment alerts keep it enabled', async () => {
  const requests = [];
  const summary = await loadStaffDashboard(fixture({ requests }), 'admin');
  assert.equal(summary.globalTotal, 510);
  assert.equal(summary.reassign, 2);
  assert.equal(summary.mineTotal, 15);
  assert.equal(summary.globalReview.approved, 102);
  assert.equal(requests.filter(item => item.tab === 'reassign' && !item.onlyOrphaned).length, 5);
  assert.equal(requests.filter(item => item.tab === 'reassign' && item.onlyOrphaned).length, 1);
  const partial = await loadStaffDashboard(fixture({ globalError: true }), 'admin');
  assert.equal(partial.globalError, true);
  assert.equal(partial.globalTotal, undefined);
  assert.equal(partial.unassigned, 1205);
});

test('empty queues are zeros; failures, invalid totals, withdrawn previews and cancellation never become fabricated counts', async () => {
  const empty = await loadStaffDashboard(async () => ({ total: 0, rows: [] }), 'admin');
  assert.equal(empty.mineTotal, 0);
  assert.equal(empty.globalTotal, 0);
  assert.equal(empty.unassigned, 0);
  await assert.rejects(loadStaffDashboard(async () => { throw Error('offline'); }, 'moderator'), /offline/);
  await assert.rejects(loadStaffDashboard(async () => ({ total: null, rows: [] }), 'moderator'), /INVALID_STAFF_DASHBOARD_DATA/);
  await assert.rejects(loadStaffDashboard(async () => ({ total: 1, rows: [{ ...row('one'), owner_status: 'withdrawn' }] }), 'moderator'), /INVALID_STAFF_DASHBOARD_DATA/);
  let calls = 0;
  await assert.rejects(loadStaffDashboard(async () => { calls++; }, 'owner'), /REVIEW_FORBIDDEN/);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(loadStaffDashboard(async () => { calls++; }, 'admin', { signal: controller.signal }), /STAFF_DASHBOARD_CANCELLED/);
  assert.equal(calls, 0);
});

test('dashboard links round-trip exact review filters without enabling privileged queues for moderators', () => {
  const url = new URL(reviewHubPath({ tab: 'reassign', status: 'approved', onlyOrphaned: false }), 'https://moka.invalid');
  assert.equal(url.hash, '#reassign');
  assert.deepEqual(readReviewHubEntry(url.search, 'reassign', true), { status: 'approved', search: '', onlyOrphaned: false });
  assert.throws(() => readReviewHubEntry(url.search, 'reassign', false), /INVALID_REVIEW_LINK/);
  const task = new URL(reviewHubPath({ tab: 'unassigned', search: 'MX & 12' }), 'https://moka.invalid');
  assert.equal(readReviewHubEntry(task.search, 'unassigned', false).search, 'MX & 12');
  for (const search of ['?status=draft', '?status=approved&status=pending', '?only_orphaned=0', '?only_orphaned=false']) {
    assert.throws(() => readReviewHubEntry(search, 'mine', false), /INVALID_REVIEW_LINK/);
  }
  assert.throws(() => reviewHubPath({ tab: 'unassigned', status: 'approved' }), /INVALID_REVIEW_LINK/);
  assert.throws(() => reviewHubPath({ search: 'a'.repeat(201) }), /INVALID_REVIEW_LINK/);
  assert.deepEqual(readReviewHubEntry('?reviewer_id=someone-else&role=admin&status=pending', 'mine', false),
    { status: 'pending', search: '', onlyOrphaned: true });
});
