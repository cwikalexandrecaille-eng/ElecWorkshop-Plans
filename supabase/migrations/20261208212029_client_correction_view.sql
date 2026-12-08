create table correction_internal.client_correction_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into correction_internal.client_correction_settings default values;

create table correction_internal.client_correction_publications (
  document_id uuid primary key references public.documents(id) on delete cascade,
  source_request_id uuid not null,
  snapshot jsonb not null check (jsonb_typeof(snapshot)='array' and jsonb_array_length(snapshot)>0),
  published_at timestamptz not null default clock_timestamp()
);
alter table correction_internal.client_correction_settings enable row level security;
alter table correction_internal.client_correction_publications enable row level security;
revoke all on correction_internal.client_correction_settings,correction_internal.client_correction_publications
  from public,anon,authenticated;

create function correction_internal.client_correction_view(p_token uuid,p_path text)
returns jsonb language sql stable security definer set search_path='' as $$
 select v.snapshot
 from public.cabinets c
 join public.affairs a on a.id=c.affair_id and a.trashed_at is null
 join public.documents d on d.cabinet_id=c.id and d.status='published' and d.storage_path=p_path
 join correction_internal.client_correction_publications v on v.document_id=d.id
 join correction_internal.client_correction_settings s on s.singleton and s.enabled
 where c.public_token=p_token and c.trashed_at is null
   and (auth.uid() is null or correction_internal.scope_affair(a.id))
 order by v.published_at desc limit 1;
$$;
create function public.client_correction_view(p_token uuid,p_path text)
returns jsonb language sql stable security invoker set search_path='' as $$
 select correction_internal.client_correction_view(p_token,p_path);
$$;
revoke all on function correction_internal.client_correction_view(uuid,text),public.client_correction_view(uuid,text)
 from public,anon,authenticated;
grant execute on function correction_internal.client_correction_view(uuid,text),public.client_correction_view(uuid,text)
 to anon,authenticated;

create function correction_internal.manage_client_correction(
 p_action text,p_document uuid,p_request uuid,p_enabled boolean,p_submitted_at timestamptz
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 enabled boolean;
 graphics jsonb;
 publication jsonb;
 candidates jsonb;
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
 if p_action not in ('status','publish','withdraw') then raise exception 'Action inconnue.'; end if;

 if not exists(
  select 1 from public.documents d
  join public.cabinets c on c.id=d.cabinet_id and c.trashed_at is null
  join public.affairs a on a.id=c.affair_id and a.trashed_at is null
  where d.id=p_document and d.status='published'
 ) then raise exception 'Ce schéma doit être publié.'; end if;

 if p_action='publish' then
  select jsonb_agg(jsonb_build_object('page',i.row->'page','content',i.row->>'content','visibility','shared') order by i.ord)
  into graphics
  from public.correction_requests r
  cross join lateral jsonb_array_elements(r.pages) with ordinality as i(row,ord)
  where r.id=p_request and r.document_id=p_document and r.submitted_at=p_submitted_at
    and coalesce(i.row->>'visibility','shared')='shared'
    and i.row->>'page' ~ '^[1-9][0-9]*$'
    and starts_with(i.row->>'content','EW_DRAW_V1:[') and i.row->>'content'<>'EW_DRAW_V1:[]';
  if graphics is null then raise exception 'Cette correction a changé ou n’est plus disponible. Rouvre les réglages du schéma.'; end if;
  insert into correction_internal.client_correction_publications(document_id,source_request_id,snapshot)
  values(p_document,p_request,graphics)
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
 return jsonb_build_object('enabled',enabled,'publication',publication,'candidates',candidates);
end;
$$;
create function public.manage_client_correction(
 p_action text,p_document uuid default null,p_request uuid default null,p_enabled boolean default null,p_submitted_at timestamptz default null
) returns jsonb language sql security invoker set search_path='' as $$
 select correction_internal.manage_client_correction(p_action,p_document,p_request,p_enabled,p_submitted_at);
$$;
revoke all on function correction_internal.manage_client_correction(text,uuid,uuid,boolean,timestamptz),
 public.manage_client_correction(text,uuid,uuid,boolean,timestamptz) from public,anon,authenticated;
grant execute on function correction_internal.manage_client_correction(text,uuid,uuid,boolean,timestamptz),
 public.manage_client_correction(text,uuid,uuid,boolean,timestamptz) to authenticated;
