alter table public.notification_preferences add column messages boolean not null default true;

create or replace function correction_internal.push_allowed(p_user uuid,p_kind text)
returns boolean language sql stable set search_path='' as $$
 select coalesce((select case p_kind when 'correction_schema' then p.corrections
 when 'correction_feedback' then p.feedback when 'revision_published' then p.revisions
 when 'direct_message' then p.messages else false end
 from public.notification_preferences p where p.user_id=p_user),
 p_kind in ('correction_schema','correction_feedback','revision_published','direct_message')) or p_kind='push_test';
$$;

create function correction_internal.notify_direct_message()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op = 'INSERT' then
  insert into public.notifications(id,recipient_id,kind,body,url)
  values(new.id,new.recipient_id,'direct_message','Un collègue t’a écrit.','?message='||new.sender_id::text);
 else
  update public.notifications set is_read = true
   where id=new.id and recipient_id=new.recipient_id and kind='direct_message' and not is_read;
  delete from correction_internal.push_queue where notification_id=new.id;
 end if;
 return new;
end;
$$;
revoke all on function correction_internal.notify_direct_message() from public,anon,authenticated;

create trigger direct_message_notice after insert on correction_internal.direct_messages
for each row execute function correction_internal.notify_direct_message();
create trigger direct_message_notice_read after update of read_at on correction_internal.direct_messages
for each row when (old.read_at is null and new.read_at is not null)
execute function correction_internal.notify_direct_message();

-- The foreground banner replaces only the push for this app session and notification.
create function correction_internal.acknowledge_message_banner(p_notification uuid)
returns void language sql security definer set search_path='' as $$
 delete from correction_internal.push_queue q
 using correction_internal.push_subscriptions s, public.notifications n
 where q.notification_id=p_notification and n.id=q.notification_id and n.kind='direct_message'
   and n.recipient_id=(select auth.uid()) and s.user_id=n.recipient_id and s.id=q.subscription_id
   and s.session_id=(select nullif(auth.jwt()->>'session_id','')::uuid)
   and (select correction_internal.password_session_ready());
$$;
create function public.acknowledge_message_banner(p_notification uuid)
returns void language sql security invoker set search_path='' as $$
 select correction_internal.acknowledge_message_banner(p_notification);
$$;
revoke all on function correction_internal.acknowledge_message_banner(uuid),public.acknowledge_message_banner(uuid) from public,anon,authenticated;
grant execute on function correction_internal.acknowledge_message_banner(uuid),public.acknowledge_message_banner(uuid) to authenticated;
