-- Additive migration. The repository's historical migrations are incomplete.
create table public.production_service_rates (
  id uuid primary key default gen_random_uuid(),
  service text not null check (service in ('installation', 'printing')),
  min_area_m2 numeric not null check (min_area_m2 >= 0 and min_area_m2 < 'Infinity'::numeric),
  max_area_m2 numeric check (max_area_m2 > min_area_m2 and max_area_m2 < 'Infinity'::numeric),
  price_mxn_per_m2 numeric not null check (
    price_mxn_per_m2 >= 0 and price_mxn_per_m2 < 'Infinity'::numeric
    and price_mxn_per_m2 = round(price_mxn_per_m2, 2)
  ),
  area_range numrange generated always as (numrange(min_area_m2, max_area_m2, '[)')) stored,
  revision integer not null default 0,
  constraint production_service_rates_installation_no_overlap
    exclude using gist (area_range with &&) where (service = 'installation'),
  constraint production_service_rates_printing_no_overlap
    exclude using gist (area_range with &&) where (service = 'printing')
);

comment on column public.production_service_rates.area_range is
  'Billable area in square meters. Lower bound inclusive, upper bound exclusive. A null upper limit is unbounded.';
comment on table public.production_service_rates is
  'Current installation and printing rates per square meter in MXN. A future quote finds the service and range containing the face area, and records the applied price.';

alter table public.production_service_rates enable row level security;
revoke all on table public.production_service_rates from public, anon, authenticated;
grant select, delete on table public.production_service_rates to authenticated;
grant insert(service, min_area_m2, max_area_m2, price_mxn_per_m2)
  on table public.production_service_rates to authenticated;
grant update(min_area_m2, max_area_m2, price_mxn_per_m2)
  on table public.production_service_rates to authenticated;

create policy production_service_rates_admin on public.production_service_rates
  for all to authenticated
  using (
    (select private.user_has_any_role(array['admin']::public.app_role[]))
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'active')
  )
  with check (
    (select private.user_has_any_role(array['admin']::public.app_role[]))
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'active')
  );

create function private.increment_production_service_rate_revision()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke all on function private.increment_production_service_rate_revision() from public, anon, authenticated;

create trigger production_service_rates_revision
  before update on public.production_service_rates
  for each row execute function private.increment_production_service_rate_revision();

insert into public.production_service_rates (service, min_area_m2, max_area_m2, price_mxn_per_m2)
values
  ('installation', 0, 5, 45),
  ('installation', 5, 10, 75),
  ('installation', 10, 20, 120),
  ('printing', 0, null, 90);
