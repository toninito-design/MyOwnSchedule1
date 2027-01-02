create table public.bitacora_diary (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null check (revision>0),
 entries jsonb not null check(jsonb_typeof(entries)='object')
);
alter table public.bitacora_diary enable row level security;
revoke all on public.bitacora_diary from public,anon,authenticated;
grant select,insert,update on public.bitacora_diary to authenticated;
create policy own_diary on public.bitacora_diary for all to authenticated
using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
