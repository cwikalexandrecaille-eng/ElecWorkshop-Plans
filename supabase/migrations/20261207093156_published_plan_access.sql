create function correction_internal.can_browse_published_plans()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
      and p.role in ('cableur', 'terrain', 'referent')
  ) and (select correction_internal.password_session_ready());
$$;

create function correction_internal.can_bookmark_published_affair(p_affair uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select correction_internal.can_browse_published_plans()) and exists (
    select 1 from public.affairs a
    join public.cabinets c on c.affair_id = a.id and c.trashed_at is null
    join public.documents d on d.cabinet_id = c.id and d.status = 'published'
    where a.id = p_affair and a.trashed_at is null
  );
$$;

create function correction_internal.published_plan_catalogue()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'affair_id', a.id, 'affair_name', a.name, 'affair_year', a.year,
    'client_name', cl.name, 'end_client_name', ec.name,
    'cabinet_id', c.id, 'cabinet_name', c.name, 'public_token', c.public_token,
    'document_id', d.id, 'filename', d.filename, 'revision', d.revision,
    'storage_path', d.storage_path
  )), '[]'::jsonb)
  from public.documents d
  join public.cabinets c on c.id = d.cabinet_id and c.trashed_at is null
  join public.affairs a on a.id = c.affair_id and a.trashed_at is null
  left join public.clients cl on cl.id = a.client_id
  left join public.end_clients ec on ec.id = a.end_client_id
  where d.status = 'published'
    and (select correction_internal.can_browse_published_plans())
    and not correction_internal.scope_affair(a.id);
$$;

create function public.published_plan_catalogue()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select correction_internal.published_plan_catalogue();
$$;

revoke all on function correction_internal.can_browse_published_plans(),
  correction_internal.can_bookmark_published_affair(uuid),
  correction_internal.published_plan_catalogue(), public.published_plan_catalogue()
  from public, anon, authenticated;
grant execute on function correction_internal.can_bookmark_published_affair(uuid),
  correction_internal.published_plan_catalogue(), public.published_plan_catalogue()
  to authenticated;

alter policy my_active_affairs_add on public.my_active_affairs
with check (
  user_id = (select auth.uid())
  and (select public.is_staff())
  and (
    exists (
      select 1 from public.affairs a
      where a.id = my_active_affairs.affair_id and a.trashed_at is null
    ) or correction_internal.can_bookmark_published_affair(affair_id)
  )
);
