CREATE OR REPLACE FUNCTION correction_internal.sync_offline_annotation_before_site_scope(p_operation uuid, p_document uuid, p_page integer, p_visibility text, p_content text, p_base jsonb, p_revision uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=auth.uid(); doc public.documents%rowtype; cabinet uuid; affair uuid;
 current_doc jsonb; existing jsonb; result jsonb; first_id uuid; request_hash text; receipt correction_internal.offline_receipts%rowtype;
begin
 if uid is null or not correction_internal.has_plan_permission('annotate') then
 raise exception 'Ce compte ne peut pas enregistrer de corrections.' using errcode='42501'; end if;
 if p_operation is null or p_document is null or p_page is null or p_page<1 or
 p_visibility is null or p_visibility not in ('shared','personal') or
 p_content is null or not pg_catalog.starts_with(p_content,'EW_DRAW_V1:') or
 jsonb_typeof(substring(p_content from 12)::jsonb)<>'array' or p_base is null or jsonb_typeof(p_base)<>'array'
 then raise exception 'Correction illisible.'; end if;
 request_hash:=encode(extensions.digest(jsonb_build_array(p_document,p_page,p_visibility,p_content,p_base,p_revision)::text,'sha256'),'hex');
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_document::text,10));
 select * into receipt from correction_internal.offline_receipts where author_id=uid and operation_id=p_operation;
 if found then
  if receipt.request_hash<>request_hash then raise exception 'Opération déjà utilisée.'; end if;
  -- Old receipts keep their original response. Never replay a write.
  if receipt.response->>'format'='page-v1' then
   result:=correction_internal.offline_snapshot(p_document);
   if (result->'current'->>'id')::uuid is distinct from p_revision then
    return jsonb_build_object('status','revision','current',result->'current');
   end if;
   -- A later edit must not become the base for other queued local changes.
   select coalesce(jsonb_agg(jsonb_build_array(r->>'id',r->>'content') order by r->>'id'),'[]'::jsonb)
   into existing from jsonb_array_elements(result->'rows') r
   where r->>'author_id'=uid::text and (r->>'page')::integer=p_page
     and r->>'visibility'=p_visibility and starts_with(r->>'content','EW_DRAW_V1:');
   return jsonb_build_object('status',case when encode(extensions.digest(existing::text,'sha256'),'hex')=receipt.response->>'page_hash'
     then 'synced' else 'conflict' end,'rows',result->'rows');
  end if;
  return receipt.response;
 end if;
 select c.id,c.affair_id into cabinet,affair from public.documents d join public.cabinets c on c.id=d.cabinet_id where d.id=p_document;
 perform 1 from public.affairs where id=affair and trashed_at is null for share;
 if not found then raise exception 'L’affaire a été supprimée ou déplacée dans la corbeille.'; end if;
 perform 1 from public.cabinets where id=cabinet and affair_id=affair and trashed_at is null for share;
 if not found then raise exception 'L’armoire a été supprimée ou déplacée dans la corbeille.'; end if;
 select * into doc from public.documents where id=p_document and cabinet_id=cabinet and status<>'trashed' for share;
 if not found then raise exception 'Ce schéma a été supprimé ou déplacé dans la corbeille.'; end if;
 select jsonb_build_object('id',d.id,'revision',d.revision,'filename',d.filename) into current_doc
 from public.documents d where d.cabinet_id=cabinet and d.status='published' order by d.published_at desc,d.id limit 1;
 if (current_doc->>'id')::uuid is distinct from p_revision then
  return jsonb_build_object('status','revision','current',current_doc);
 end if;
 perform 1 from public.annotations a where a.document_id=p_document and a.author_id=uid and a.page=p_page and a.visibility=p_visibility
 and pg_catalog.starts_with(a.content,'EW_DRAW_V1:') order by a.created_at,a.id for update;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'content',a.content) order by a.id),'[]'::jsonb)
 into existing from public.annotations a where a.document_id=p_document and a.author_id=uid and a.page=p_page and a.visibility=p_visibility
 and pg_catalog.starts_with(a.content,'EW_DRAW_V1:');
 if existing<>p_base and jsonb_array_length(existing)=1 and existing->0->>'content'=p_content then
  return jsonb_build_object('status','synced','rows',correction_internal.offline_snapshot(p_document)->'rows');
 end if;
 if existing<>p_base then
  return jsonb_build_object('status','conflict','rows',correction_internal.offline_snapshot(p_document)->'rows');
 end if;
 select a.id into first_id from public.annotations a where a.document_id=p_document and a.author_id=uid and a.page=p_page and a.visibility=p_visibility
 and pg_catalog.starts_with(a.content,'EW_DRAW_V1:') order by a.created_at,a.id limit 1;
 if first_id is null then
  insert into public.annotations(document_id,author_id,page,visibility,content)
  values(p_document,uid,p_page,p_visibility,p_content) returning id into first_id;
 else
  update public.annotations set content=p_content,status='open' where id=first_id;
  -- Keep references from existing reports while consolidating older duplicate drawing rows.
  update public.annotations set content='EW_DRAW_V1:[]' where document_id=p_document and author_id=uid and page=p_page
   and visibility=p_visibility and id<>first_id and pg_catalog.starts_with(content,'EW_DRAW_V1:');
 end if;
 result:=jsonb_build_object('status','synced','rows',correction_internal.offline_snapshot(p_document)->'rows');
 select coalesce(jsonb_agg(jsonb_build_array(r->>'id',r->>'content') order by r->>'id'),'[]'::jsonb)
 into existing from jsonb_array_elements(result->'rows') r
 where r->>'author_id'=uid::text and (r->>'page')::integer=p_page
   and r->>'visibility'=p_visibility and starts_with(r->>'content','EW_DRAW_V1:');
 insert into correction_internal.offline_receipts(author_id,operation_id,document_id,request_hash,response)
 values(uid,p_operation,p_document,request_hash,jsonb_build_object('format','page-v1','page_hash',encode(extensions.digest(existing::text,'sha256'),'hex')));
 return result;
end;
$function$
;
