create table public.affair_messages (
  id uuid primary key default gen_random_uuid(),
  affair_id uuid not null references public.affairs(id) on delete cascade,
  participant_id uuid not null,
  referent_id uuid not null,
  sender_id uuid not null default auth.uid(),
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  created_at timestamptz not null default now(),
  check (participant_id <> referent_id),
  check (sender_id in (participant_id, referent_id))
);

create index affair_messages_affair_date_idx
on public.affair_messages (affair_id, created_at desc, id);

alter table public.affair_messages enable row level security;
revoke all on public.affair_messages from public, anon, authenticated;
grant select on public.affair_messages to authenticated;
grant insert (affair_id, participant_id, referent_id, content) on public.affair_messages to authenticated;

create policy affair_messages_read on public.affair_messages for select to authenticated
using (
  (select auth.uid()) in (participant_id, referent_id)
  and correction_internal.scope_affair(affair_id)
  and exists (
    select 1 from public.affairs a
    where a.id = affair_messages.affair_id and a.trashed_at is null
      and a.referent_id = affair_messages.referent_id
  )
);

create policy affair_messages_write on public.affair_messages for insert to authenticated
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
      sender_id = referent_id and exists (
        select 1 from public.affair_messages previous
        where previous.affair_id = affair_messages.affair_id
          and previous.participant_id = affair_messages.participant_id
          and previous.referent_id = affair_messages.referent_id
          and previous.sender_id = previous.participant_id
      )
    )
  )
);
