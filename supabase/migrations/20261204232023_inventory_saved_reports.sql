-- Additive migration: do not replay the repository's incomplete historical migrations.
create function private.valid_inventory_report_configuration(config jsonb)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare
  key text;
  value jsonb;
  item jsonb;
  allowed text[];
begin
  if config is null or jsonb_typeof(config) <> 'object'
    or not (config ?& array['version', 'filters', 'sort'])
    or (config - array['version', 'filters', 'sort']) <> '{}'::jsonb
    or config->'version' <> '1'::jsonb
    or config->'sort' <> '{"field":"created_at","direction":"desc"}'::jsonb
    or jsonb_typeof(config->'filters') <> 'object'
    or not ((config->'filters') ?& array['search','faceCount','country','state','city','type','visibility','owner_status','review_status'])
    or ((config->'filters') - array['search','faceCount','country','state','city','type','visibility','owner_status','review_status']) <> '{}'::jsonb
  then return false; end if;
  for key, value in select * from jsonb_each(config->'filters') loop
    if key = 'search' then
      if jsonb_typeof(value) <> 'string' or char_length(value #>> '{}') > 200 then return false; end if;
      continue;
    end if;
    if value = 'null'::jsonb then continue; end if;
    if jsonb_typeof(value) <> 'array' then return false; end if;
    if jsonb_array_length(value) > 100 then return false; end if;
    allowed := case key
      when 'type' then array['UNIPOLE_BILLBOARD','HAND_PAINTED_MURAL','BARRICADE','BUILDING_WRAP']
      when 'visibility' then array['public','private','unlisted']
      when 'owner_status' then array['active','paused']
      when 'review_status' then array['pending','in_review','approved','suspended','rejected']
      else null end;
    for item in select * from jsonb_array_elements(value) loop
      if key = 'faceCount' then
        if jsonb_typeof(item) <> 'number' then return false; end if;
        if (item #>> '{}')::numeric < 0 or (item #>> '{}')::numeric > 32767
          or trunc((item #>> '{}')::numeric) <> (item #>> '{}')::numeric then return false; end if;
      else
        if jsonb_typeof(item) <> 'string' or char_length(btrim(item #>> '{}')) = 0
          or char_length(item #>> '{}') > 160 then return false; end if;
        if allowed is not null and not ((item #>> '{}') = any(allowed)) then return false; end if;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;
revoke all on function private.valid_inventory_report_configuration(jsonb) from public, anon;
grant execute on function private.valid_inventory_report_configuration(jsonb) to authenticated, service_role;

create table public.saved_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120 and name = btrim(name)),
  report_type text not null default 'inventory' check (report_type = 'inventory'),
  configuration jsonb not null check (private.valid_inventory_report_configuration(configuration)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index saved_reports_user_updated_idx on public.saved_reports(user_id, updated_at desc, id desc);
alter table public.saved_reports enable row level security;
revoke all on table public.saved_reports from public, anon, authenticated;
grant select, delete on table public.saved_reports to authenticated;
grant insert(user_id, name, report_type, configuration) on table public.saved_reports to authenticated;
grant update(name, configuration) on table public.saved_reports to authenticated;

create policy saved_reports_select on public.saved_reports for select to authenticated using (
  user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid())
      and p.status = 'active' and 'owner'::public.app_role = any(p.roles)
  )
);
create policy saved_reports_insert on public.saved_reports for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid())
      and p.status = 'active' and 'owner'::public.app_role = any(p.roles)
  )
);
create policy saved_reports_update on public.saved_reports for update to authenticated using (
  user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid())
      and p.status = 'active' and 'owner'::public.app_role = any(p.roles)
  )
) with check (
  user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid())
      and p.status = 'active' and 'owner'::public.app_role = any(p.roles)
  )
);
create policy saved_reports_delete on public.saved_reports for delete to authenticated using (
  user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid())
      and p.status = 'active' and 'owner'::public.app_role = any(p.roles)
  )
);

create function private.touch_saved_report() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function private.touch_saved_report() from public, anon, authenticated;
create trigger saved_reports_updated_at before update on public.saved_reports
for each row execute function private.touch_saved_report();
comment on table public.saved_reports is 'Private, live inventory filter presets. No cached results or generated files.';

