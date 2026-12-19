import { supabase } from './supabase';

const TABLE = 'production_service_rates';
const COLUMNS = 'id, min_area_m2, max_area_m2, price_mxn_per_m2, revision';

export const productionServiceRates = {
  async list(service, signal) {
    const { data, error } = await supabase.from(TABLE).select(COLUMNS)
      .eq('service', service).order('min_area_m2').abortSignal(signal);
    if (error) throw error;
    return data;
  },

  async save(service, values, rate) {
    const table = supabase.from(TABLE);
    const query = rate
      ? table.update(values).eq('id', rate.id).eq('revision', rate.revision)
      : table.insert({ ...values, service });
    const { data, error } = await query.select(COLUMNS).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('RATE_CONFLICT');
    return data;
  },

  async remove(rate) {
    const { data, error } = await supabase.from(TABLE).delete()
      .eq('id', rate.id).eq('revision', rate.revision).select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('RATE_CONFLICT');
  }
};
