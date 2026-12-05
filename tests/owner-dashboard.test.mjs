import test from 'node:test';
import assert from 'node:assert/strict';
import { collectOwnerInventorySummary, ownerInventoryPath, readOwnerInventoryFilters } from '../src/helpers/owner-dashboard.helpers.js';

const placement = (id, changes = {}) => ({ id, type: 'UNIPOLE_BILLBOARD', face_count: 2,
  owner_status: 'active', review_status: 'approved', visibility: 'public', ...changes });

test('owner summary keeps visibility, availability and review separate and excludes withdrawn placements and faces', async () => {
  const rows = [placement('01'), placement('02', { visibility: 'private', type: 'HAND_PAINTED_MURAL' }),
    placement('03', { owner_status: 'paused', type: 'BARRICADE' }),
    placement('04', { review_status: 'pending', type: 'BUILDING_WRAP' }),
    placement('05', { review_status: 'in_review', visibility: 'unlisted' }),
    placement('06', { review_status: 'rejected' }), placement('07', { review_status: 'suspended' }),
    placement('08', { owner_status: 'withdrawn', face_count: 4 })];
  const result = await collectOwnerInventorySummary(async cursor => cursor ? [] : rows);
  assert.equal(result.total, 7);
  assert.equal(result.faces, 14);
  assert.equal(result.withdrawn, 1);
  assert.equal(result.published, 1);
  assert.equal(result.approved, 3);
  assert.equal(result.reviewing, 2);
  assert.equal(result.attention, 2);
  assert.deepEqual(result.availability, { active: 6, paused: 1 });
  assert.deepEqual(result.visibility, { public: 5, private: 1, unlisted: 1 });
  for (const group of [result.review, result.types, result.availability, result.visibility]) {
    assert.equal(Object.values(group).reduce((a, b) => a + b, 0), result.total);
  }
});

test('summary follows all batches past 1,000 rows even when the API clips each batch', async () => {
  const rows = Array.from({ length: 1205 }, (_, i) => placement(String(i).padStart(5, '0')));
  const result = await collectOwnerInventorySummary(async cursor => {
    const offset = cursor ? Number(cursor) + 1 : 0;
    return rows.slice(offset, offset + 137);
  });
  assert.equal(result.total, 1205);
  assert.equal(result.faces, 2410);
  assert.equal(result.published, 1205);
});

test('empty inventory produces real zeros and failed/cancelled reads do not return partial counts', async () => {
  const empty = await collectOwnerInventorySummary(async () => []);
  assert.equal(empty.total, 0);
  assert.equal(empty.published, 0);
  assert.equal(empty.faces, 0);
  await assert.rejects(collectOwnerInventorySummary(async () => [placement('01')]), /OWNER_DASHBOARD_CHANGED/);
  await assert.rejects(collectOwnerInventorySummary(async () => [placement('01', { review_status: 'draft' })]), /INVALID_OWNER_DASHBOARD_DATA/);
  let reads = 0;
  await assert.rejects(collectOwnerInventorySummary(async () => { if (reads++) throw Error('network'); return [placement('01')]; }), /network/);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(collectOwnerInventorySummary(async () => [], controller.signal), /OWNER_DASHBOARD_CANCELLED/);
});

test('dashboard links preserve exact AND filters, reject invalid scopes and never accept an owner override', () => {
  const published = { review_status: ['approved'], visibility: ['public'], owner_status: ['active'] };
  const url = new URL(ownerInventoryPath(published), 'https://moka.invalid');
  assert.equal(url.hash, '#all');
  assert.deepEqual(readOwnerInventoryFilters(url.search), published);
  const review = { review_status: ['pending', 'in_review'], type: ['BUILDING_WRAP'] };
  assert.deepEqual(readOwnerInventoryFilters(new URL(ownerInventoryPath(review), 'https://moka.invalid').search), review);
  assert.throws(() => ownerInventoryPath({ user_id: ['another-owner'] }), /INVALID_OWNER_INVENTORY_LINK/);
  assert.throws(() => readOwnerInventoryFilters('?review_status=draft'), /INVALID_OWNER_INVENTORY_LINK/);
  assert.throws(() => readOwnerInventoryFilters('?review_status=approved', ['pending', 'in_review']), /INVALID_OWNER_INVENTORY_LINK/);
  assert.deepEqual(readOwnerInventoryFilters('?user_id=another-owner&visibility=private'), { visibility: ['private'] });
  assert.deepEqual(readOwnerInventoryFilters('?review_status=approved&review_status=approved'), { review_status: ['approved'] });
});
