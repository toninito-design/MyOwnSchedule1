create schema if not exists bitacora_private;
revoke all on schema bitacora_private from public, anon, authenticated;
grant usage on schema bitacora_private to authenticated;

-- Check the current account, including sessions issued before TOTP enrolment.
create function bitacora_private.session_allowed()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.sessions s
    where s.user_id = auth.uid() and s.id::text = auth.jwt()->>'session_id'
  ) and (
    coalesce(auth.jwt()->>'aal','') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors f
      where f.user_id = auth.uid() and f.status = 'verified'
    )
  );
$$;
revoke all on function bitacora_private.session_allowed() from public, anon;
grant execute on function bitacora_private.session_allowed() to authenticated;

create policy secure_session on public.bitacora_documents as restrictive
for all to authenticated
using ((select bitacora_private.session_allowed()))
with check ((select bitacora_private.session_allowed()));
create policy secure_session on public.bitacora_diary as restrictive
for all to authenticated
using ((select bitacora_private.session_allowed()))
with check ((select bitacora_private.session_allowed()));
