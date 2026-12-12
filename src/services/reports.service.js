import { supabase } from './supabase';
import { profileService } from './profile.service';
import { hasInventoryReportFilters, normalizeReportName, readReportConfiguration } from '../helpers/reports.helpers.js';

const SELECT = 'id, user_id, name, report_type, configuration, created_at, updated_at';

export async function requireReportOwner() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('AUTH_REQUIRED');
  const profile = await profileService.getProfile(user.id);
  if (profile.status !== 'active' || !profile.roles.includes('owner')) throw new Error('REPORT_OWNER_REQUIRED');
  return user.id;
}

export const reportsService = {
  async list(page = 1, pageSize = 12) {
    const userId = await requireReportOwner();
    const { data, error, count } = await supabase.from('saved_reports').select(SELECT, { count: 'exact' })
      .eq('user_id', userId).eq('report_type', 'inventory')
      .order('updated_at', { ascending: false }).order('id', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (error) throw error;
    return { reports: data ?? [], total: count ?? 0 };
  },
  async get(id) {
    const userId = await requireReportOwner();
    const { data, error } = await supabase.from('saved_reports').select(SELECT)
      .eq('id', id).eq('user_id', userId).eq('report_type', 'inventory').maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('REPORT_NOT_FOUND');
    readReportConfiguration(data.configuration);
    return data;
  },
  async save({ id, name, configuration, updatedAt }) {
    const userId = await requireReportOwner();
    const values = { name: normalizeReportName(name), configuration: readReportConfiguration(configuration) };
    if (!id && !hasInventoryReportFilters(values.configuration.filters)) throw new Error('REPORT_FILTERS_REQUIRED');
    let query = supabase.from('saved_reports');
    if (id) {
      query = query.update(values).eq('id', id).eq('user_id', userId).eq('updated_at', updatedAt);
    } else {
      query = query.insert({ ...values, user_id: userId, report_type: 'inventory' });
    }
    const { data, error } = await query.select(SELECT).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('REPORT_CONFLICT');
    return data;
  },
  async remove(report) {
    const userId = await requireReportOwner();
    const { data, error } = await supabase.from('saved_reports').delete()
      .eq('id', report.id).eq('user_id', userId).eq('updated_at', report.updated_at).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('REPORT_CONFLICT');
  }
};
