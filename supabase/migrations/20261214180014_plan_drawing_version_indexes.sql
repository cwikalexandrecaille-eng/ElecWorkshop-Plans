create view public.ew_note_index with (security_invoker=true) as
 select id,document_id,xmin::text as row_version from public.annotations;
create view public.ew_request_index with (security_invoker=true) as
 select id,document_id,author_id,referent_id,status,submitted_at,author_name,review_comment,reviewed_at,xmin::text as row_version from public.correction_requests;
revoke all on public.ew_note_index,public.ew_request_index from public,anon,authenticated;
grant select on public.ew_note_index,public.ew_request_index to authenticated;
notify pgrst,'reload schema';
