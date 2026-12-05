import { supabase } from './supabase';
import { reviewHubService } from './review-hub.service';
import { requireReportOwner } from './reports.service';
import { collectOwnerInventorySummary } from '../helpers/owner-dashboard.helpers.js';

export const dashboardService = {
  async owner(userId, { signal } = {}) {
    const ownerId = await requireReportOwner();
    if (ownerId !== userId) throw new Error('AUTH_REQUIRED');
    const summaryRequest = collectOwnerInventorySummary(async cursor => {
      let query = supabase.from('placements')
        .select('id,type,face_count,owner_status,review_status,visibility')
        .eq('user_id', ownerId).order('id', { ascending: true }).limit(500);
      if (cursor) query = query.gt('id', cursor);
      if (signal) query = query.abortSignal(signal);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    }, signal);
    let itemsRequest = supabase.from('placements')
      .select('id,code,display_name,review_status,updated_at')
      .eq('user_id', ownerId).neq('owner_status', 'withdrawn')
      .in('review_status', ['rejected', 'suspended'])
      .order('updated_at', { ascending: false }).order('id', { ascending: false }).limit(5);
    if (signal) itemsRequest = itemsRequest.abortSignal(signal);
    const [summary, items] = await Promise.all([summaryRequest, itemsRequest]);
    if (items.error) throw items.error;
    return { ...summary, items: items.data ?? [] };
  },

  async review(isAdmin) {
    const request = (tab, status = '') => reviewHubService.list({
      tab, status, search: '', page: 1, pageSize: 5, onlyOrphaned: true
    });
    const [unassigned, minePending, mineReviewing, reassign] = await Promise.all([
      request('unassigned'),
      request('mine', 'pending'),
      request('mine', 'in_review'),
      isAdmin ? request('reassign') : Promise.resolve(null)
    ]);
    return {
      unassigned: unassigned.total,
      minePending: minePending.total,
      mineReviewing: mineReviewing.total,
      reassign: reassign?.total,
      items: [
        ...mineReviewing.rows.map(item => ({ ...item, queue: 'mine' })),
        ...minePending.rows.map(item => ({ ...item, queue: 'mine' })),
        ...unassigned.rows.map(item => ({ ...item, queue: 'unassigned' })),
        ...(reassign?.rows ?? []).map(item => ({ ...item, queue: 'reassign' }))
      ].filter((item, index, all) => all.findIndex(other => other.id === item.id) === index).slice(0, 5)
    };
  }
};
