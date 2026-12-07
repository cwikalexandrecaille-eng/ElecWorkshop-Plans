create function public.clear_own_page_annotations(p_document uuid, p_page integer, p_expected jsonb)
returns uuid[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  changed uuid[];
begin
  if owner_id is null or not public.has_plan_permission('annotate') then
    raise exception 'Ce compte ne peut pas supprimer de corrections.' using errcode = '42501';
  end if;
  if p_document is null or p_page is null or p_page < 1
     or jsonb_typeof(p_expected) is distinct from 'array' then
    raise exception 'Page ou modifications invalides.';
  end if;
  if jsonb_array_length(p_expected) not between 1 and 500 then
    raise exception 'Sélection de modifications invalide.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text || ':' || p_document::text, 10));
  if not exists (
    select 1
    from public.documents d
    join public.cabinets c on c.id = d.cabinet_id
    join public.affairs f on f.id = c.affair_id
    where d.id = p_document and d.status <> 'trashed' and c.trashed_at is null and f.trashed_at is null
  ) then
    raise exception 'Ce schéma n’est plus disponible.';
  end if;

  -- Clear the content while keeping the annotation IDs referenced by past requests.
  with expected as (
    select e.id, e.content, e.status
    from jsonb_to_recordset(p_expected) as e(id uuid, content text, status text)
  ), cleared as (
    update public.annotations a
    set content = 'EW_DRAW_V1:[]'
    from expected e
    where a.id = e.id and a.author_id = owner_id
      and a.document_id = p_document and a.page = p_page
      and a.content = e.content and a.status = e.status
      and a.content <> 'EW_DRAW_V1:[]'
    returning a.id
  )
  select coalesce(array_agg(id), array[]::uuid[]) into changed from cleared;

  if cardinality(changed) <> jsonb_array_length(p_expected) then
    raise exception 'Ces corrections ont changé. Actualise la liste avant de réessayer.';
  end if;
  return changed;
end;
$$;
revoke all on function public.clear_own_page_annotations(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.clear_own_page_annotations(uuid, integer, jsonb) to authenticated;
