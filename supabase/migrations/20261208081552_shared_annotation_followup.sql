create table correction_internal.shared_annotation_followup (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default true
);
insert into correction_internal.shared_annotation_followup default values;
alter table correction_internal.shared_annotation_followup enable row level security;
revoke all on correction_internal.shared_annotation_followup from public, anon, authenticated;

create function correction_internal.refresh_shared_annotation_request(p_document uuid, p_notify boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  author uuid := auth.uid();
  referent uuid;
  document_label text;
  v_author_name text;
  snapshot jsonb;
  request_id uuid;
begin
  if author is null or not correction_internal.has_plan_permission('send')
    or not correction_internal.scope_document(p_document) then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_document::text || ':' || author::text,0));
  select a.referent_id, d.filename || ' · Rév. ' || d.revision
  into referent, document_label
  from public.documents d
  join public.cabinets c on c.id=d.cabinet_id and c.trashed_at is null
  join public.affairs a on a.id=c.affair_id and a.trashed_at is null
  join public.profiles p on p.id=a.referent_id and p.active
    and correction_internal.plan_permission(p.role,p.permissions,'review')
  where d.id=p_document and d.status<>'trashed'
    and correction_internal.scope_user_document(p.id,d.id);
  if referent is null then return null; end if;

  select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'page',n.page,'content',n.content,'visibility',n.visibility)
    order by n.page,n.id),'[]'::jsonb) into snapshot
  from public.annotations n
  where n.document_id=p_document and n.author_id=author and n.visibility='shared' and n.status='open'
    and nullif(btrim(n.content),'') is not null and n.content<>'EW_DRAW_V1:[]';

  if not p_notify or snapshot='[]'::jsonb then
    update public.correction_requests r
      set pages=snapshot, status=case when snapshot='[]'::jsonb then 'done' else r.status end
      where r.document_id=p_document and r.author_id=author and r.status<>'done'
        and r.pages is distinct from snapshot
      returning id into request_id;
    if request_id is not null and snapshot='[]'::jsonb then
      update public.notifications set is_read=true where kind='correction_schema' and url='?correction='||request_id::text;
      delete from correction_internal.push_queue q using public.notifications n
       where q.notification_id=n.id and n.kind='correction_schema' and n.url='?correction='||request_id::text;
    end if;
    return null;
  end if;

  select coalesce(nullif(btrim(p.full_name),''),p.username,'Utilisateur')
  into v_author_name from public.profiles p where p.id=author;
  insert into public.correction_requests as r (document_id,author_id,referent_id,pages,author_name)
    values(p_document,author,referent,snapshot,v_author_name)
    on conflict(document_id,author_id) do update set referent_id=excluded.referent_id,pages=excluded.pages,
      status='unseen',submitted_at=clock_timestamp(),author_name=excluded.author_name
    where r.pages is distinct from excluded.pages or r.referent_id is distinct from excluded.referent_id
    returning id into request_id;

  if request_id is not null and referent<>author and not exists(
    select 1 from public.notifications n where n.recipient_id=referent and n.kind='correction_schema'
      and n.url='?correction='||request_id::text and not n.is_read
  ) then
    insert into public.notifications(recipient_id,kind,body,url)
    values(referent,'correction_schema','Schéma modifié · '||document_label||' · Envoyé par '||v_author_name,
      '?correction='||request_id::text);
  end if;
  return request_id;
end;
$$;

create function correction_internal.follow_shared_annotation_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare added boolean := false;
begin
  if not (select enabled from correction_internal.shared_annotation_followup where singleton) then return null; end if;
  if tg_op='UPDATE' and (old.content,old.visibility,old.status,old.page) is not distinct from
    (new.content,new.visibility,new.status,new.page) then return null; end if;
  if tg_op<>'DELETE' and new.author_id=auth.uid() and new.visibility='shared' then
    added := new.status='open' and nullif(btrim(new.content),'') is not null and new.content<>'EW_DRAW_V1:[]';
    perform correction_internal.refresh_shared_annotation_request(new.document_id,added);
  elsif tg_op<>'INSERT' and old.author_id=auth.uid() and old.visibility='shared' then
    perform correction_internal.refresh_shared_annotation_request(old.document_id,false);
  end if;
  return null;
end;
$$;
revoke all on function correction_internal.follow_shared_annotation_change(),
 correction_internal.refresh_shared_annotation_request(uuid,boolean) from public, anon, authenticated;

create trigger follow_shared_annotation_change after insert or update of content,visibility,status,page or delete on public.annotations
for each row execute function correction_internal.follow_shared_annotation_change();

create or replace function public.notify_shared_annotation()
returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid;
begin
  if new.visibility <> 'shared' or pg_catalog.starts_with(new.content, 'EW_DRAW_V1:') then return new; end if;
  if new.author_id=auth.uid() and correction_internal.has_plan_permission('send') and
     (select enabled from correction_internal.shared_annotation_followup where singleton) then return new; end if;
  select a.referent_id into recipient from public.documents d
  join public.cabinets c on c.id=d.cabinet_id
  join public.affairs a on a.id=c.affair_id where d.id=new.document_id;
  if recipient is not null and recipient<>new.author_id then
    insert into public.notifications(recipient_id,kind,body)
    values(recipient,'annotation','Nouvelle annotation partagée, page '||new.page);
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION correction_internal.submit_corrections_before_site_scope(p_document_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_author uuid := auth.uid();
  v_referent uuid;
  v_filename text;
  v_author_name text;
  v_revision text;
  v_pages jsonb;
  v_request_id uuid;
begin
  if v_author is null or not correction_internal.has_plan_permission('send') then
    raise exception 'Ce compte ne peut pas envoyer de corrections.';
  end if;
  if (select enabled from correction_internal.shared_annotation_followup where singleton) then
    return correction_internal.refresh_shared_annotation_request(p_document_id,true);
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_document_id::text || ':' || v_author::text, 0));
  select a.referent_id, d.filename, d.revision
    into v_referent, v_filename, v_revision
  from public.documents d
  join public.cabinets c on c.id = d.cabinet_id
  join public.affairs a on a.id = c.affair_id
  join public.profiles p on p.id = a.referent_id and p.active
    and correction_internal.plan_permission(p.role, p.permissions, 'review')
  where d.id = p_document_id and d.status <> 'trashed' and c.trashed_at is null and a.trashed_at is null;

  if v_referent is null then
    raise exception 'Aucun référent actif n’est affecté à cette affaire.';
  end if;

  select jsonb_agg(jsonb_build_object('page', a.page, 'content', a.content) order by a.page, a.id)
    into v_pages
  from public.annotations a
  where a.document_id = p_document_id and a.author_id = v_author
    and a.visibility = 'shared' and pg_catalog.starts_with(a.content, 'EW_DRAW_V1:[') and right(a.content, 1) = ']'
    and a.content <> 'EW_DRAW_V1:[]';

  if v_pages is null then
    raise exception 'Enregistre au moins une correction en visibilité Partagée avant l’envoi.';
  end if;

  select coalesce(nullif(btrim(p.full_name),''), p.username, 'Utilisateur') into v_author_name
  from public.profiles p where p.id = v_author;

  insert into public.correction_requests as r (document_id, author_id, referent_id, pages, author_name)
  values (p_document_id, v_author, v_referent, v_pages, v_author_name)
  on conflict (document_id, author_id) do update
    set referent_id = excluded.referent_id, pages = excluded.pages,
        status = 'unseen', submitted_at = clock_timestamp(), author_name = excluded.author_name
  where r.pages is distinct from excluded.pages or r.referent_id is distinct from excluded.referent_id
  returning id into v_request_id;

  if v_request_id is null then
    return null;
  end if;

  insert into public.notifications (recipient_id, kind, body, url)
  values (v_referent, 'correction_schema',
    'Schéma modifié · ' || v_filename || ' · Rév. ' || v_revision || ' · Envoyé par ' || v_author_name,
    '?correction=' || v_request_id::text);
  return v_request_id;
end;
$function$;
