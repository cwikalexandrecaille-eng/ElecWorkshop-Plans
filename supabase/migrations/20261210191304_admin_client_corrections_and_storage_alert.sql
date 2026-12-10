alter table correction_internal.client_correction_publications
 alter column source_request_id drop not null;

create or replace function correction_internal.manage_client_correction(
 p_action text,p_document uuid,p_request uuid,p_enabled boolean,p_submitted_at timestamptz
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 enabled boolean;
 graphics jsonb;
 publication jsonb;
 candidates jsonb;
 own_graphics jsonb;
 own_version uuid;
begin
 if not correction_internal.can_administer_annotation_followup() then
  raise exception 'Accès administrateur requis.' using errcode='42501';
 end if;

 if p_action='enable' then
  if p_enabled is null then raise exception 'Réglage invalide.'; end if;
  update correction_internal.client_correction_settings s set enabled=p_enabled where s.singleton;
 end if;
 select s.enabled into enabled from correction_internal.client_correction_settings s where s.singleton;
 if p_action in ('settings','enable') then
  return jsonb_build_object('enabled',enabled);
 end if;
 if p_action not in ('status','publish','withdraw','preview_own','publish_own') then raise exception 'Action inconnue.'; end if;

 if not exists(
  select 1 from public.documents d
  join public.cabinets c on c.id=d.cabinet_id and c.trashed_at is null
  join public.affairs a on a.id=c.affair_id and a.trashed_at is null
  where d.id=p_document and d.status='published'
 ) then raise exception 'Ce schéma doit être publié.'; end if;

 select jsonb_agg(jsonb_build_object('page',a.page,'content',a.content,'visibility','shared') order by a.page,a.id)
 into own_graphics
 from public.annotations a
 where a.document_id=p_document and a.author_id=(select auth.uid())
   and a.visibility='shared' and a.page>0
   and starts_with(a.content,'EW_DRAW_V1:[') and a.content<>'EW_DRAW_V1:[]';
 own_version:=md5(own_graphics::text)::uuid;

 if p_action in ('preview_own','publish_own') then
  if own_version is null or own_version is distinct from p_request then
   raise exception 'Tes corrections ont changé. Rouvre la version client pour les vérifier.';
  end if;
  if p_action='preview_own' then
   return jsonb_build_object('graphics',own_graphics);
  end if;
  graphics:=own_graphics;
 elsif p_action='publish' then
  select jsonb_agg(jsonb_build_object('page',i.row->'page','content',i.row->>'content','visibility','shared') order by i.ord)
  into graphics
  from public.correction_requests r
  cross join lateral jsonb_array_elements(r.pages) with ordinality as i(row,ord)
  where r.id=p_request and r.document_id=p_document and r.submitted_at=p_submitted_at
    and coalesce(i.row->>'visibility','shared')='shared'
    and i.row->>'page' ~ '^[1-9][0-9]*$'
    and starts_with(i.row->>'content','EW_DRAW_V1:[') and i.row->>'content'<>'EW_DRAW_V1:[]';
  if graphics is null then raise exception 'Cette correction a changé ou n’est plus disponible. Rouvre les réglages du schéma.'; end if;
 end if;
 if p_action in ('publish','publish_own') then
  insert into correction_internal.client_correction_publications(document_id,source_request_id,snapshot)
  values(p_document,case when p_action='publish' then p_request end,graphics)
  on conflict(document_id) do update set source_request_id=excluded.source_request_id,
    snapshot=excluded.snapshot,published_at=clock_timestamp();
 elsif p_action='withdraw' then
  delete from correction_internal.client_correction_publications where document_id=p_document;
 end if;

 select jsonb_build_object('request_id',v.source_request_id,'published_at',v.published_at)
 into publication from correction_internal.client_correction_publications v where v.document_id=p_document;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'author',r.author_name,'submitted_at',r.submitted_at)
   order by r.submitted_at desc),'[]'::jsonb)
 into candidates from public.correction_requests r
 where r.document_id=p_document and exists(
  select 1 from jsonb_array_elements(r.pages) as item
  where coalesce(item->>'visibility','shared')='shared'
    and item->>'page' ~ '^[1-9][0-9]*$'
    and starts_with(item->>'content','EW_DRAW_V1:[') and item->>'content'<>'EW_DRAW_V1:[]'
 );
 return jsonb_build_object('enabled',enabled,'publication',publication,'candidates',candidates,'own_version',own_version);
end;
$$;
create function correction_internal.plan_storage_usage()
returns bigint language plpgsql stable security definer set search_path='' as $$
begin
 if not correction_internal.can_administer_annotation_followup() then
  raise exception 'Accès administrateur requis.' using errcode='42501';
 end if;
 return (
  select coalesce(sum((o.metadata->>'size')::bigint),0)::bigint
  from storage.objects o
 );
end;
$$;

create function public.plan_storage_usage()
returns bigint language sql stable security invoker set search_path='' as $$
 select correction_internal.plan_storage_usage();
$$;

revoke all on function correction_internal.plan_storage_usage(),public.plan_storage_usage()
 from public,anon,authenticated;
grant execute on function correction_internal.plan_storage_usage(),public.plan_storage_usage()
 to authenticated;
