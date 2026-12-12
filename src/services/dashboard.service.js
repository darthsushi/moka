import { supabase } from './supabase';
import { reviewHubService } from './review-hub.service';
import { requireReportOwner } from './reports.service';
import { loadStaffDashboard } from '../helpers/staff-dashboard.helpers.js';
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

  staff: (role, options) => loadStaffDashboard(reviewHubService.list, role, options)
};
