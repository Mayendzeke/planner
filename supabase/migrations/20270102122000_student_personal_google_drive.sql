-- Per-learner Google Drive connections.
-- Every learner owns a separate Drive folder and a separate Vault credential.
-- The Founder-only Monitor Drive vault remains independent.

create table if not exists public.student_google_drive_connections (
  learner_id uuid primary key references public.profiles(id) on delete cascade,
  account_email text not null,
  provider_subject text not null,
  drive_folder_id text not null,
  granted_scopes text[] not null default '{}'::text[],
  connection_status text not null default 'connected'
    check (connection_status in ('connected', 'reauthorization_required', 'error')),
  connected_at timestamptz not null default now(),
  last_verified_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now()
);

alter table public.student_google_drive_connections enable row level security;
revoke all on table public.student_google_drive_connections from public, anon, authenticated;
grant all on table public.student_google_drive_connections to service_role;

create or replace function public.student_store_google_drive_connection(
  p_learner_id uuid,
  p_refresh_token text,
  p_account_email text,
  p_provider_subject text,
  p_drive_folder_id text,
  p_granted_scopes text[]
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, vault
as $function$
declare
  v_secret_name text;
  v_secret_id uuid;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role is required' using errcode = '42501';
  end if;
  if p_learner_id is null or p_refresh_token is null
     or length(p_refresh_token) < 20 or length(p_refresh_token) > 4096
     or p_account_email is null or length(btrim(p_account_email)) > 254
     or p_provider_subject is null or length(p_provider_subject) < 3
     or length(p_provider_subject) > 256
     or p_drive_folder_id is null or length(p_drive_folder_id) < 5
     or length(p_drive_folder_id) > 256
     or not ('https://www.googleapis.com/auth/drive.file' = any(coalesce(p_granted_scopes, '{}'::text[]))) then
    raise exception 'Google Drive connection data is invalid' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_learner_id and p.role = 'learner' and p.account_status = 'active'
  ) then
    raise exception 'An active learner profile is required' using errcode = '42501';
  end if;

  v_secret_name := 'studyspace_student_google_drive_refresh_token_' || p_learner_id::text;
  select s.id into v_secret_id
  from vault.decrypted_secrets s
  where s.name = v_secret_name
  limit 1;

  if v_secret_id is null then
    perform vault.create_secret(
      p_refresh_token,
      v_secret_name,
      'Study Space personal Google Drive refresh token for learner ' || p_learner_id::text,
      null
    );
  else
    perform vault.update_secret(
      v_secret_id,
      p_refresh_token,
      v_secret_name,
      'Study Space personal Google Drive refresh token for learner ' || p_learner_id::text,
      null
    );
  end if;

  insert into public.student_google_drive_connections (
    learner_id, account_email, provider_subject, drive_folder_id,
    granted_scopes, connection_status, connected_at, last_verified_at,
    last_error_code, updated_at
  ) values (
    p_learner_id, lower(btrim(p_account_email)), p_provider_subject, p_drive_folder_id,
    coalesce(p_granted_scopes, '{}'::text[]), 'connected', now(), now(),
    null, now()
  )
  on conflict (learner_id) do update set
    account_email = excluded.account_email,
    provider_subject = excluded.provider_subject,
    drive_folder_id = excluded.drive_folder_id,
    granted_scopes = excluded.granted_scopes,
    connection_status = 'connected',
    connected_at = now(),
    last_verified_at = now(),
    last_error_code = null,
    updated_at = now();
end;
$function$;

create or replace function public.student_get_google_drive_refresh_token(p_learner_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = pg_catalog, public, vault
as $function$
declare
  v_secret_name text;
  v_token text;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role is required' using errcode = '42501';
  end if;
  if p_learner_id is null then
    raise exception 'Learner ID is required' using errcode = '22023';
  end if;
  v_secret_name := 'studyspace_student_google_drive_refresh_token_' || p_learner_id::text;
  select s.decrypted_secret into v_token
  from vault.decrypted_secrets s
  where s.name = v_secret_name
  limit 1;
  return v_token;
end;
$function$;

create or replace function public.student_delete_google_drive_connection(p_learner_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, vault
as $function$
declare
  v_secret_name text;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role is required' using errcode = '42501';
  end if;
  if p_learner_id is null then
    raise exception 'Learner ID is required' using errcode = '22023';
  end if;
  v_secret_name := 'studyspace_student_google_drive_refresh_token_' || p_learner_id::text;
  delete from vault.secrets s
  where s.id in (select d.id from vault.decrypted_secrets d where d.name = v_secret_name);
  delete from public.student_google_drive_connections c where c.learner_id = p_learner_id;
end;
$function$;

revoke all on function public.student_store_google_drive_connection(uuid, text, text, text, text, text[]) from public, anon, authenticated;
revoke all on function public.student_get_google_drive_refresh_token(uuid) from public, anon, authenticated;
revoke all on function public.student_delete_google_drive_connection(uuid) from public, anon, authenticated;
grant execute on function public.student_store_google_drive_connection(uuid, text, text, text, text, text[]) to service_role;
grant execute on function public.student_get_google_drive_refresh_token(uuid) to service_role;
grant execute on function public.student_delete_google_drive_connection(uuid) to service_role;
