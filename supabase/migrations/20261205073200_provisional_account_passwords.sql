-- A fresh server-owned marker identifies each provisional password. Auth can update
-- the hash and app metadata separately inside the same transaction.
create function correction_internal.complete_password_setup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update auth.users u
  set raw_app_meta_data = jsonb_set(u.raw_app_meta_data, '{ew_password_setup}', '"complete"'::jsonb)
  where u.id = new.id
    and u.raw_app_meta_data->>'ew_password_setup' = old.raw_app_meta_data->>'ew_password_setup';
  return null;
end;
$$;

revoke all on function correction_internal.complete_password_setup() from public, anon, authenticated;

create constraint trigger ew_complete_password_setup
after update on auth.users deferrable initially deferred for each row
when (
  (old.raw_app_meta_data->>'ew_password_setup') not in ('', 'complete')
  and new.encrypted_password is distinct from old.encrypted_password
  and coalesce(new.encrypted_password, '') <> ''
)
execute function correction_internal.complete_password_setup();

create function correction_internal.password_session_ready()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and (
        u.raw_app_meta_data->>'ew_password_setup' is null
        or (
          u.raw_app_meta_data->>'ew_password_setup' = 'complete'
          and exists (
            select 1 from auth.sessions s
            where s.id = nullif((select auth.jwt())->>'session_id', '')::uuid
              and s.user_id = u.id
          )
        )
      )
  );
$$;

revoke all on function correction_internal.password_session_ready() from public, anon, authenticated;
grant execute on function correction_internal.password_session_ready() to authenticated;

create function correction_internal.check_password_session()
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.jwt()->>'role') is distinct from 'authenticated' then
    return;
  end if;
  if not correction_internal.password_session_ready() then
    raise exception 'Changez le mot de passe provisoire ou reconnectez-vous.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function correction_internal.check_password_session() from public, anon, authenticated;
grant execute on function correction_internal.check_password_session() to anon, authenticated, service_role;
grant usage on schema correction_internal to service_role;

alter role authenticator set pgrst.db_pre_request = 'correction_internal.check_password_session';
notify pgrst, 'reload config';

create policy ew_draft_password_session on storage.objects as restrictive for all to authenticated
using (bucket_id <> 'plans-drafts' or (select correction_internal.password_session_ready()))
with check (bucket_id <> 'plans-drafts' or (select correction_internal.password_session_ready()));
