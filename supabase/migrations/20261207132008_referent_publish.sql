create function correction_internal.can_publish_plan_file(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select public.my_role()) = 'referent'
    and (select correction_internal.password_session_ready())
    and exists (
      select 1 from public.documents d
      join public.cabinets c on c.id=d.cabinet_id and c.trashed_at is null
      join public.affairs a on a.id=c.affair_id and a.trashed_at is null
      where d.status='draft'
        and d.id::text=split_part(split_part(p_path,'/',2),'.',1)
        and p_path=d.cabinet_id::text || '/' || d.id::text || '.pdf'
        and correction_internal.scope_affair(a.id)
    );
$$;

revoke all on function correction_internal.can_publish_plan_file(text) from public, anon, authenticated;
grant execute on function correction_internal.can_publish_plan_file(text) to authenticated;

alter policy published_upload on storage.objects with check (
  bucket_id = 'plans-public'
  and ((select public.my_role()) in ('admin','chef')
       or correction_internal.can_publish_plan_file(name))
);

create or replace function correction_internal.scope_storage(p_bucket text, p_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare cabinet uuid;
begin
  if p_bucket not in ('plans-drafts','plans-public') or correction_internal.scope_unrestricted() then return true; end if;
  begin cabinet:=split_part(p_name,'/',1)::uuid; exception when invalid_text_representation then return false; end;
  return correction_internal.scope_cabinet(cabinet)
    and (p_bucket<>'plans-drafts' or correction_internal.has_plan_permission('upload')
      or ((select public.my_role())='referent' and exists (
        select 1 from public.documents d
        where d.cabinet_id=cabinet and d.status='draft' and d.storage_path=p_name
      )));
end;
$$;

alter policy site_scope on public.documents using (
  correction_internal.scope_cabinet(cabinet_id)
  and (correction_internal.scope_unrestricted() or status in ('published','archived')
    or public.has_plan_permission('upload')
    or (status='draft' and (select public.my_role())='referent'))
);

CREATE OR REPLACE FUNCTION public.publish_document(p_id uuid, p_public_path text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_cabinet uuid; v_affair uuid;
begin
  if not coalesce(public.my_role() in ('admin','chef','referent'),false)
     or not correction_internal.password_session_ready() then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  select d.cabinet_id, c.affair_id into v_cabinet, v_affair from public.documents d
  join public.cabinets c on c.id = d.cabinet_id where d.id=p_id and d.status='draft';
  if not correction_internal.scope_affair(v_affair) then
    raise exception 'Brouillon indisponible pour ce compte' using errcode = '42501';
  end if;
  perform 1 from public.affairs where id=v_affair and trashed_at is null for update;
  if not found then raise exception 'Affaire indisponible'; end if;
  perform 1 from public.cabinets where id=v_cabinet and affair_id=v_affair and trashed_at is null for update;
  if not found then raise exception 'Armoire indisponible'; end if;
  perform 1 from public.documents where id=p_id and cabinet_id=v_cabinet and status='draft' for update;
  if not found then raise exception 'Brouillon introuvable'; end if;
  if p_public_path is distinct from v_cabinet::text || '/' || p_id::text || '.pdf' then raise exception 'Chemin invalide'; end if;
  if not exists(select 1 from storage.objects where bucket_id='plans-public' and name=p_public_path) then raise exception 'PDF public non transféré'; end if;
  update public.documents set status='archived' where cabinet_id=v_cabinet and status='published';
  update public.documents set status='published',draft_storage_path=storage_path,storage_path=p_public_path,published_by=auth.uid(),published_at=now() where id=p_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id) values(auth.uid(),'publish','document',p_id);
end;
$function$
;
