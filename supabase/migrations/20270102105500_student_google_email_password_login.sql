-- Allow learners to sign in with the verified Google email already linked
-- to their existing Study Space Auth identity, using their Study Space password.
-- Supabase creates the Google identity row only after the provider OAuth flow
-- succeeds. If provider metadata includes an explicit email verification claim,
-- it must be true; providers do not consistently expose the same claim key.
-- This resolver is callable only by the service-role Edge Function.
create or replace function public.resolve_student_auth_email_by_google_identity(p_email text)
returns table(auth_user_id uuid, auth_email text)
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  with matching_learners as (
    select u.id as auth_user_id, u.email::text as auth_email
    from auth.identities as i
    join auth.users as u on u.id = i.user_id
    join public.profiles as p on p.id = u.id
    where i.provider = 'google'
      and lower(btrim(coalesce(i.email, i.identity_data ->> 'email', ''))) = lower(btrim(p_email))
      and lower(coalesce(i.identity_data ->> 'email_verified', i.identity_data ->> 'verified_email', 'true')) = 'true'
      and u.email_confirmed_at is not null
      and u.deleted_at is null
      and p.role = 'learner'
    group by u.id, u.email
  ),
  unique_match as (
    select
      count(*)::bigint as match_count,
      max(auth_user_id::text) as auth_user_id_text,
      max(auth_email) as auth_email
    from matching_learners
  )
  select auth_user_id_text::uuid, auth_email
  from unique_match
  where match_count = 1 and auth_email is not null;
$function$;

revoke all on function public.resolve_student_auth_email_by_google_identity(text) from public;
revoke all on function public.resolve_student_auth_email_by_google_identity(text) from anon;
revoke all on function public.resolve_student_auth_email_by_google_identity(text) from authenticated;
grant execute on function public.resolve_student_auth_email_by_google_identity(text) to service_role;
