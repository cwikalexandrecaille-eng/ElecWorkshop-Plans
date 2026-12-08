create function correction_internal.can_administer_annotation_followup()
returns boolean language sql stable security definer set search_path='' as $$
 select (select correction_internal.password_session_ready()) and exists (
  select 1 from public.profiles p where p.id=(select auth.uid()) and p.active and p.role='admin'
 );
$$;
revoke all on function correction_internal.can_administer_annotation_followup() from public,anon,authenticated;
grant execute on function correction_internal.can_administer_annotation_followup() to authenticated;

create policy correction_requests_admin_read on public.correction_requests
for select to authenticated using ((select correction_internal.can_administer_annotation_followup()));

create function correction_internal.start_annotation_followup(p_annotation uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  target public.annotations%rowtype;
  existing public.correction_requests%rowtype;
  v_referent uuid;
  v_author_name text;
  snapshot jsonb;
  request_id uuid;
begin
  if not correction_internal.can_administer_annotation_followup() then
    raise exception 'Accès administrateur requis.' using errcode='42501';
  end if;
  select * into target from public.annotations where id=p_annotation and visibility='shared' and status='open';
  if not found or not correction_internal.scope_document(target.document_id) then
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
$$;
create function public.start_annotation_followup(p_annotation uuid)
returns uuid language sql security invoker set search_path='' as $$
  select correction_internal.start_annotation_followup(p_annotation);
$$;
revoke all on function correction_internal.start_annotation_followup(uuid),public.start_annotation_followup(uuid) from public,anon,authenticated;
grant execute on function correction_internal.start_annotation_followup(uuid),public.start_annotation_followup(uuid) to authenticated;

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
  where r.id = p_id and (r.referent_id = auth.uid() or (select correction_internal.can_administer_annotation_followup())) and r.submitted_at = p_submitted_at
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
