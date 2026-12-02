-- NULL keeps existing access; an empty selection grants no affairs.
alter table public.profiles add column allowed_affair_ids uuid[] default null
 check (allowed_affair_ids is null or (cardinality(allowed_affair_ids)<=100 and array_position(allowed_affair_ids,null) is null and coalesce(array_ndims(allowed_affair_ids),1)=1));
grant select on public.affairs to service_role;
-- This column is only writable by the authenticated admin service, never by a client profile update.
revoke update(allowed_affair_ids) on public.profiles from anon,authenticated;

create function correction_internal.scope_unrestricted() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and (p.role in ('admin','chef') or p.allowed_affair_ids is null));
$$;
create function correction_internal.scope_user_affair(p_user uuid,p_affair uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=p_user and p.active and
 (p.role in ('admin','chef') or p.allowed_affair_ids is null or (p_affair=any(p.allowed_affair_ids) and exists(select 1 from public.affairs a where a.id=p_affair and a.trashed_at is null))));
$$;
create function correction_internal.scope_affair(p_affair uuid) returns boolean language sql stable security definer set search_path='' as $$
 select correction_internal.scope_user_affair(auth.uid(),p_affair);
$$;
create function correction_internal.scope_cabinet(p_cabinet uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.cabinets c where c.id=p_cabinet and correction_internal.scope_affair(c.affair_id) and (correction_internal.scope_unrestricted() or c.trashed_at is null));
$$;
create function correction_internal.scope_user_document(p_user uuid,p_document uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.documents d join public.cabinets c on c.id=d.cabinet_id join public.profiles p on p.id=p_user and p.active
 where d.id=p_document and correction_internal.scope_user_affair(p_user,c.affair_id) and
 (p.role in ('admin','chef') or p.allowed_affair_ids is null or (c.trashed_at is null and d.status<>'trashed' and
 (d.status in ('published','archived') or correction_internal.plan_permission(p.role,p.permissions,'upload')))));
$$;
create function correction_internal.scope_document(p_document uuid) returns boolean language sql stable security definer set search_path='' as $$
 select correction_internal.scope_user_document(auth.uid(),p_document);
$$;
create function correction_internal.scope_annotation(p_annotation uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.annotations a where a.id=p_annotation and correction_internal.scope_document(a.document_id));
$$;
create function correction_internal.scope_client(p_client uuid,p_end boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select correction_internal.scope_unrestricted() or exists(select 1 from public.affairs a where
 (case when p_end then a.end_client_id else a.client_id end)=p_client and correction_internal.scope_affair(a.id));
$$;
create function correction_internal.scope_profile(p_profile uuid) returns boolean language sql stable security definer set search_path='' as $$
 select p_profile=auth.uid() or correction_internal.scope_unrestricted() or exists(select 1 from public.affairs a where a.referent_id=p_profile and correction_internal.scope_affair(a.id));
$$;
create function correction_internal.scope_user_notice(p_user uuid,p_kind text,p_url text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare p public.profiles%rowtype; target uuid;
begin
 select * into p from public.profiles where id=p_user and active;
 if not found then return false; end if;
 if p.role in ('admin','chef') or p.allowed_affair_ids is null then return true; end if;
 if p_kind='push_test' then return true; end if;
 if p_url ~ '^\?document=[0-9a-fA-F-]{36}$' then
  begin target:=substring(p_url from 11)::uuid; exception when invalid_text_representation then return false; end;
  return correction_internal.scope_user_document(p_user,target);
 elsif p_url ~ '^\?correction=[0-9a-fA-F-]{36}$' then
  begin target:=substring(p_url from 13)::uuid; exception when invalid_text_representation then return false; end;
  return exists(select 1 from public.correction_requests r where r.id=target and p_user in (r.author_id,r.referent_id) and correction_internal.scope_user_document(p_user,r.document_id));
 end if;
 return false;
end;
$$;
create function correction_internal.scope_notice(p_kind text,p_url text) returns boolean language sql stable security definer set search_path='' as $$
 select correction_internal.scope_user_notice(auth.uid(),p_kind,p_url);
$$;
create function correction_internal.scope_storage(p_bucket text,p_name text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare cabinet uuid;
begin
 if p_bucket not in ('plans-drafts','plans-public') or correction_internal.scope_unrestricted() then return true; end if;
 begin cabinet:=split_part(p_name,'/',1)::uuid; exception when invalid_text_representation then return false; end;
 return correction_internal.scope_cabinet(cabinet) and (p_bucket<>'plans-drafts' or correction_internal.has_plan_permission('upload'));
end;
$$;

-- Restrictive policies AND the existing permissions and ownership checks.
create policy site_scope on public.affairs as restrictive for all to authenticated using(correction_internal.scope_affair(id)) with check(correction_internal.scope_affair(id));
create policy site_scope on public.cabinets as restrictive for all to authenticated using(correction_internal.scope_affair(affair_id)) with check(correction_internal.scope_affair(affair_id));
create policy site_scope on public.documents as restrictive for all to authenticated
 using(correction_internal.scope_cabinet(cabinet_id) and (correction_internal.scope_unrestricted() or status in ('published','archived') or public.has_plan_permission('upload')))
 with check(correction_internal.scope_cabinet(cabinet_id) and (correction_internal.scope_unrestricted() or status in ('published','archived') or public.has_plan_permission('upload')));
create policy site_scope on public.annotations as restrictive for all to authenticated using(correction_internal.scope_document(document_id)) with check(correction_internal.scope_document(document_id));
create policy site_scope on public.comments as restrictive for all to authenticated using(correction_internal.scope_annotation(annotation_id)) with check(correction_internal.scope_annotation(annotation_id));
create policy site_scope on public.reports as restrictive for all to authenticated using(correction_internal.scope_cabinet(cabinet_id) and (document_id is null or correction_internal.scope_document(document_id)) and (correction_internal.scope_unrestricted() or auth.uid() in (author_id,referent_id))) with check(correction_internal.scope_cabinet(cabinet_id) and (document_id is null or correction_internal.scope_document(document_id)) and (correction_internal.scope_unrestricted() or auth.uid() in (author_id,referent_id)));
create policy site_scope on public.clients as restrictive for all to authenticated using(correction_internal.scope_client(id)) with check(correction_internal.scope_client(id));
create policy site_scope on public.end_clients as restrictive for all to authenticated using(correction_internal.scope_client(id,true)) with check(correction_internal.scope_client(id,true));
create policy site_scope on public.profiles as restrictive for all to authenticated using(correction_internal.scope_profile(id)) with check(correction_internal.scope_profile(id));
create policy site_scope on public.correction_requests as restrictive for all to authenticated using(correction_internal.scope_document(document_id)) with check(correction_internal.scope_document(document_id));
create policy site_scope on public.affair_followers as restrictive for all to authenticated using(correction_internal.scope_affair(affair_id)) with check(correction_internal.scope_affair(affair_id));
create policy site_scope on public.notifications as restrictive for all to authenticated using(correction_internal.scope_notice(kind,url)) with check(correction_internal.scope_notice(kind,url));
create policy site_scope on public.audit_logs as restrictive for all to authenticated using(correction_internal.scope_unrestricted()) with check(correction_internal.scope_unrestricted());
create policy site_scope on storage.objects as restrictive for all to authenticated using(correction_internal.scope_storage(bucket_id,name)) with check(correction_internal.scope_storage(bucket_id,name));

-- Explicit checks are needed for existing SECURITY DEFINER RPCs, which bypass RLS.
alter function correction_internal.offline_snapshot(uuid) rename to offline_snapshot_before_site_scope;
revoke all on function correction_internal.offline_snapshot_before_site_scope(uuid) from public,anon,authenticated;
create function correction_internal.offline_snapshot(p_document uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; affair uuid;
begin
 if not correction_internal.scope_document(p_document) then raise exception 'Ce schéma ne fait pas partie de tes chantiers autorisés.' using errcode='42501'; end if;
 result:=correction_internal.offline_snapshot_before_site_scope(p_document);
 select c.affair_id into affair from public.documents d join public.cabinets c on c.id=d.cabinet_id where d.id=p_document;
 return jsonb_set(result,'{document,affair_id}',to_jsonb(affair));
end;
$$;
alter function correction_internal.sync_offline_annotation(uuid,uuid,integer,text,text,jsonb,uuid) rename to sync_offline_annotation_before_site_scope;
revoke all on function correction_internal.sync_offline_annotation_before_site_scope(uuid,uuid,integer,text,text,jsonb,uuid) from public,anon,authenticated;
create function correction_internal.sync_offline_annotation(p_operation uuid,p_document uuid,p_page integer,p_visibility text,p_content text,p_base jsonb,p_revision uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not correction_internal.scope_document(p_document) then raise exception 'Ce schéma ne fait pas partie de tes chantiers autorisés.' using errcode='42501'; end if;
 return correction_internal.sync_offline_annotation_before_site_scope(p_operation,p_document,p_page,p_visibility,p_content,p_base,p_revision);
end;
$$;
alter function correction_internal.submit_corrections(uuid) rename to submit_corrections_before_site_scope;
revoke all on function correction_internal.submit_corrections_before_site_scope(uuid) from public,anon,authenticated;
create function correction_internal.submit_corrections(p_document_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
begin
 if not correction_internal.scope_document(p_document_id) then raise exception 'Ce schéma ne fait pas partie de tes chantiers autorisés.' using errcode='42501'; end if;
 return correction_internal.submit_corrections_before_site_scope(p_document_id);
end;
$$;
alter function correction_internal.set_correction_status(uuid,text,timestamptz,text) rename to set_correction_status_before_site_scope;
revoke all on function correction_internal.set_correction_status_before_site_scope(uuid,text,timestamptz,text) from public,anon,authenticated;
create function correction_internal.set_correction_status(p_id uuid,p_status text,p_submitted_at timestamptz,p_comment text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.correction_requests r where r.id=p_id and correction_internal.scope_document(r.document_id)) then raise exception 'Demande hors de tes chantiers autorisés.' using errcode='42501'; end if;
 perform correction_internal.set_correction_status_before_site_scope(p_id,p_status,p_submitted_at,p_comment);
end;
$$;
-- Keep anonymous public QR consultation; a signed-in restricted account must respect its scope.
create function correction_internal.public_cabinet_scoped(p_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',c.name,'affair',a.name,'year',a.year,'documents',coalesce((select jsonb_agg(jsonb_build_object('name',d.filename,'revision',d.revision,'path',d.storage_path) order by d.published_at desc) from public.documents d where d.cabinet_id=c.id and d.status='published'),'[]'::jsonb))
 from public.cabinets c join public.affairs a on a.id=c.affair_id where c.public_token=p_token and c.trashed_at is null and a.trashed_at is null and (auth.uid() is null or correction_internal.scope_affair(a.id));
$$;
create or replace function public.public_cabinet(p_token uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select correction_internal.public_cabinet_scoped(p_token); $$;

-- Scope future and previously queued push messages too. Keep signing and session checks intact.
do $$
declare definition text;
begin
 select pg_get_functiondef('correction_internal.push_claim(uuid,bigint,text)'::regprocedure) into definition;
 if position('and correction_internal.push_allowed(s.user_id,n.kind))' in definition)=0 then raise exception 'Unexpected push claim definition'; end if;
 definition:=replace(definition,'and correction_internal.push_allowed(s.user_id,n.kind))','and correction_internal.push_allowed(s.user_id,n.kind) and correction_internal.scope_user_notice(s.user_id,n.kind,n.url))');
 execute definition;
end;
$$;

revoke all on function correction_internal.scope_unrestricted(),correction_internal.scope_user_affair(uuid,uuid),correction_internal.scope_affair(uuid),correction_internal.scope_cabinet(uuid),correction_internal.scope_user_document(uuid,uuid),correction_internal.scope_document(uuid),correction_internal.scope_annotation(uuid),correction_internal.scope_client(uuid,boolean),correction_internal.scope_profile(uuid),correction_internal.scope_user_notice(uuid,text,text),correction_internal.scope_notice(text,text),correction_internal.scope_storage(text,text),correction_internal.public_cabinet_scoped(uuid),correction_internal.offline_snapshot(uuid),correction_internal.sync_offline_annotation(uuid,uuid,integer,text,text,jsonb,uuid),correction_internal.submit_corrections(uuid),correction_internal.set_correction_status(uuid,text,timestamptz,text) from public,anon,authenticated;
grant execute on function correction_internal.scope_unrestricted(),correction_internal.scope_affair(uuid),correction_internal.scope_cabinet(uuid),correction_internal.scope_document(uuid),correction_internal.scope_annotation(uuid),correction_internal.scope_client(uuid,boolean),correction_internal.scope_profile(uuid),correction_internal.scope_notice(text,text),correction_internal.scope_storage(text,text),correction_internal.offline_snapshot(uuid),correction_internal.sync_offline_annotation(uuid,uuid,integer,text,text,jsonb,uuid),correction_internal.submit_corrections(uuid),correction_internal.set_correction_status(uuid,text,timestamptz,text) to authenticated;
grant usage on schema correction_internal to anon;
grant execute on function correction_internal.public_cabinet_scoped(uuid) to anon,authenticated;
