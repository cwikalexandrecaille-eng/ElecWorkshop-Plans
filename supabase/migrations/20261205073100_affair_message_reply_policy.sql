create function correction_internal.can_reply_to_affair_message(p_affair uuid, p_participant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.affair_messages previous
    join public.affairs a on a.id = previous.affair_id and a.trashed_at is null
    where previous.affair_id = p_affair
      and previous.participant_id = p_participant
      and previous.referent_id = (select auth.uid())
      and a.referent_id = previous.referent_id
      and previous.sender_id = previous.participant_id
      and correction_internal.scope_affair(p_affair)
  );
$$;

revoke all on function correction_internal.can_reply_to_affair_message(uuid, uuid) from public, anon, authenticated;
grant execute on function correction_internal.can_reply_to_affair_message(uuid, uuid) to authenticated;

alter policy affair_messages_write on public.affair_messages to authenticated
with check (
  sender_id = (select auth.uid())
  and correction_internal.scope_affair(affair_id)
  and exists (
    select 1 from public.affairs a
    where a.id = affair_messages.affair_id and a.trashed_at is null
      and a.referent_id = affair_messages.referent_id
  )
  and (
    sender_id = participant_id
    or (
      sender_id = referent_id
      and correction_internal.can_reply_to_affair_message(affair_id, participant_id)
    )
  )
);
