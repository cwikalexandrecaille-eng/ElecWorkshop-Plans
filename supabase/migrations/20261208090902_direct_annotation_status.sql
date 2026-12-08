create function correction_internal.can_review_plan_corrections(p_document uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select (select correction_internal.can_administer_annotation_followup()) or (
   (select correction_internal.password_session_ready()) and
   (select correction_internal.has_plan_permission('review')) and exists (
     select 1 from public.documents d
     join public.cabinets c on c.id=d.cabinet_id and c.trashed_at is null
     join public.affairs a on a.id=c.affair_id and a.trashed_at is null
     where d.id=p_document and d.status<>'trashed' and a.referent_id=(select auth.uid())
   )
 );
$$;
revoke all on function correction_internal.can_review_plan_corrections(uuid) from public,anon,authenticated;
grant execute on function correction_internal.can_review_plan_corrections(uuid) to authenticated;

alter policy correction_requests_read on public.correction_requests
 using ((select public.is_staff()) and (author_id=(select auth.uid()) or correction_internal.can_review_plan_corrections(document_id)));

CREATE OR REPLACE FUNCTION correction_internal.start_annotation_followup(p_annotation uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target public.annotations%rowtype;
  existing public.correction_requests%rowtype;
  v_referent uuid;
  v_author_name text;
  snapshot jsonb;
  request_id uuid;
begin
  select * into target from public.annotations where id=p_annotation and visibility='shared' and status='open';
  if not found or not correction_internal.scope_document(target.document_id) or not correction_internal.can_review_plan_corrections(target.document_id) then
    raise exception 'Annotation partagée indisponible.' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target.document_id::text || ':' || target.author_id::text,0));

  select coalesce(p.id,auth.uid()),coalesce(nullif(btrim(author.full_name),''),author.username,'Utilisateur')
  into v_referent,v_author_name
  from public.documents d
  join public.cabinets c on c.id=d.cabinet_id and c.trashed_at is null
  join public.affairs a on a.id=c.affair_id and a.trashed_at is null
  join public.profiles author on author.id=target.author_id
  left join public.profiles p on p.id=a.referent_id and p.active
    and correction_internal.plan_permission(p.role,p.permissions,'review')
    and correction_internal.scope_user_document(p.id,d.id)
  where d.id=target.document_id and d.status<>'trashed';
  if not found then raise exception 'Schéma indisponible.'; end if;

  select * into existing from public.correction_requests
    where document_id=target.document_id and author_id=target.author_id for update;
  select jsonb_agg(jsonb_build_object('id',n.id,'page',n.page,'content',n.content,'visibility',n.visibility)
    order by n.page,n.id) into snapshot
  from public.annotations n
  where n.document_id=target.document_id and n.author_id=target.author_id and n.visibility='shared' and n.status='open'
    and nullif(btrim(n.content),'') is not null and n.content<>'EW_DRAW_V1:[]';
  if snapshot is null or not snapshot @> jsonb_build_array(jsonb_build_object('id',p_annotation)) then
    raise exception 'Cette annotation a changé. Rouvre le plan.';
  end if;
  if existing.id is not null and existing.pages @> jsonb_build_array(jsonb_build_object('page',target.page,'content',target.content)) then
    return existing.id;
  end if;

  insert into public.correction_requests as r (document_id,author_id,referent_id,pages,author_name)
    values(target.document_id,target.author_id,v_referent,snapshot,v_author_name)
    on conflict(document_id,author_id) do update set referent_id=excluded.referent_id,pages=excluded.pages,
      status='unseen',submitted_at=clock_timestamp(),author_name=excluded.author_name
    returning id into request_id;
  return request_id;
end;
$function$;

CREATE OR REPLACE FUNCTION correction_internal.set_correction_status_before_site_scope(p_id uuid, p_status text, p_submitted_at timestamp with time zone, p_comment text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_request public.correction_requests%rowtype;
  v_comment text;
  v_filename text;
  v_revision text;
  v_label text;
begin
  if auth.uid() is null or not correction_internal.has_plan_permission('review') then
    raise exception 'Ce compte ne peut pas traiter les corrections.';
  end if;
  v_label := case p_status
    when 'unseen' then 'Pas encore vu' when 'progress' then 'En cours' when 'done' then 'Réalisé' end;
  if v_label is null then raise exception 'Statut de correction invalide.'; end if;

  select r.* into v_request from public.correction_requests r
  join public.documents d on d.id = r.document_id and d.status <> 'trashed'
  join public.cabinets c on c.id = d.cabinet_id and c.trashed_at is null
  join public.affairs a on a.id = c.affair_id and a.trashed_at is null
  where r.id = p_id and correction_internal.can_review_plan_corrections(r.document_id) and r.submitted_at = p_submitted_at
  for update of r;
  if not found then
    raise exception 'Demande indisponible ou mise à jour. Rouvre-la pour consulter les dernières corrections.';
  end if;

  v_comment := case when p_comment is null then v_request.review_comment
    else nullif(btrim(p_comment, E' \t\n\r'), '') end;
  if char_length(v_comment) > 500 then raise exception 'Le commentaire est limité à 500 caractères.'; end if;
  if p_status = v_request.status and v_comment is not distinct from v_request.review_comment then return; end if;

  update public.correction_requests
    set status = p_status, review_comment = v_comment, reviewed_at = clock_timestamp()
    where id = p_id;

  if v_request.author_id <> auth.uid() and exists (
    select 1 from public.profiles p where p.id = v_request.author_id and p.active
  ) then
    select d.filename,d.revision into v_filename,v_revision
    from public.documents d where d.id = v_request.document_id;
    insert into public.notifications(recipient_id,kind,body,url)
    values(v_request.author_id,'correction_feedback',
      v_label || ' · ' || v_filename || ' · Rév. ' || v_revision ||
        coalesce(' · ' || v_comment,''),
      '?correction=' || p_id::text);
  end if;
end;
$function$;

-- Preserve the existing admin-only shortcut for older installed builds.
create or replace function public.start_annotation_followup(p_annotation uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
begin
  if not correction_internal.can_administer_annotation_followup() then
    raise exception 'Accès administrateur requis.' using errcode='42501';
  end if;
  return correction_internal.start_annotation_followup(p_annotation);
end;
$$;

create function correction_internal.set_shared_annotation_status(
  p_annotation uuid,p_content text,p_status text,p_comment text
) returns void language plpgsql security definer set search_path='' as $$
declare
  target public.annotations%rowtype;
  request_id uuid;
  submitted timestamptz;
begin
  select * into target from public.annotations
    where id=p_annotation and visibility='shared' and status='open' and content=p_content;
  if not found or not correction_internal.scope_document(target.document_id)
    or not correction_internal.can_review_plan_corrections(target.document_id) then
    raise exception 'Annotation partagée indisponible ou modifiée. Rouvre le résumé.' using errcode='42501';
  end if;
  request_id:=correction_internal.start_annotation_followup(p_annotation);
  select r.submitted_at into submitted from public.correction_requests r
    join public.annotations n on n.id=p_annotation and n.content=p_content and n.visibility='shared' and n.status='open'
    where r.id=request_id and r.pages @> jsonb_build_array(jsonb_build_object('page',n.page,'content',n.content));
  if submitted is null then raise exception 'L’annotation a changé. Rouvre le résumé.'; end if;
  perform correction_internal.set_correction_status(request_id,p_status,submitted,p_comment);
end;
$$;

create function public.set_shared_annotation_status(
  p_annotation uuid,p_content text,p_status text,p_comment text
) returns void language sql security invoker set search_path='' as $$
  select correction_internal.set_shared_annotation_status(p_annotation,p_content,p_status,p_comment);
$$;

revoke all on function correction_internal.set_shared_annotation_status(uuid,text,text,text),
  public.set_shared_annotation_status(uuid,text,text,text) from public,anon,authenticated;
grant execute on function correction_internal.set_shared_annotation_status(uuid,text,text,text),
  public.set_shared_annotation_status(uuid,text,text,text) to authenticated;
