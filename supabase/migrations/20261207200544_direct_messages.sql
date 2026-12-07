create table correction_internal.direct_message_settings (
  singleton boolean primary key default true check (singleton),
  roles text[] not null default array['referent']::text[],
  check (array_position(roles, null) is null and roles <@ array['admin','chef','referent','cableur','terrain']::text[])
);
insert into correction_internal.direct_message_settings default values;

create table correction_internal.direct_messages (
  id uuid primary key default gen_random_uuid(),
  nonce uuid not null,
  sender_id uuid not null,
  recipient_id uuid not null,
  body text not null,
  photo text,
  document_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  unique (sender_id, nonce),
  check (sender_id <> recipient_id),
  check (length(body) <= 4000 and (body <> '' or photo is not null or document_id is not null)),
  check (photo is null or (length(photo) <= 350000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'))
);
create index direct_messages_sender on correction_internal.direct_messages (sender_id, recipient_id, created_at desc, id desc);
create index direct_messages_recipient on correction_internal.direct_messages (recipient_id, sender_id, created_at desc, id desc);
alter table correction_internal.direct_messages enable row level security;
alter table correction_internal.direct_message_settings enable row level security;
revoke all on correction_internal.direct_messages, correction_internal.direct_message_settings from public, anon, authenticated;

create function correction_internal.direct_chat(p_action text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  actor_role text;
  allowed text[];
  peer uuid;
  peer_role text;
  content text;
  attachment text;
  plan uuid;
  client_nonce uuid;
  saved uuid;
  output jsonb;
begin
  select role into actor_role from public.profiles where id = actor and active;
  if actor_role is null or actor_role not in ('admin','chef','referent','cableur','terrain')
    or not coalesce(correction_internal.password_session_ready(), false) then
    raise exception 'Accès aux messages refusé' using errcode = '42501';
  end if;
  select roles into allowed from correction_internal.direct_message_settings;
  if p_action in ('settings','save_settings') then
    if actor_role <> 'admin' then raise exception 'Accès administrateur requis' using errcode = '42501'; end if;
    if p_action = 'save_settings' then
      if jsonb_typeof(p_args->'roles') is distinct from 'array' or jsonb_array_length(p_args->'roles') > 5 then
        raise exception 'Sélection invalide' using errcode = '22023';
      end if;
      allowed := array(select distinct jsonb_array_elements_text(p_args->'roles'));
      update correction_internal.direct_message_settings set roles = allowed;
    end if;
    return to_jsonb(allowed);
  end if;

  if p_action = 'inbox' then
    with own_messages as materialized (
      select m.id, m.recipient_id as peer_id, m.created_at, m.read_at, false as incoming
      from correction_internal.direct_messages m where m.sender_id = actor
      union all
      select m.id, m.sender_id, m.created_at, m.read_at, true
      from correction_internal.direct_messages m where m.recipient_id = actor
    ), grouped as (
      select distinct on (peer_id) peer_id, id,
        count(*) filter (where incoming and read_at is null) over (partition by peer_id) as unread
      from own_messages order by peer_id, created_at desc, id desc
    ), contacts as (
      select coalesce(p.id, g.peer_id) as id, coalesce(p.full_name,'Ancien compte') as full_name,
        p.role, m.created_at as last_at,
        case when m.body <> '' then left(m.body,120)
          when m.photo is not null then 'Photo' when m.document_id is not null then 'Schéma' end as preview,
        coalesce(g.unread,0) as unread,
        coalesce(p.active and p.role in ('admin','chef','referent','cableur','terrain') and
          ((actor_role <> 'terrain' or p.role = any(allowed)) and
           (p.role <> 'terrain' or actor_role = any(allowed))),false) as can_send
      from public.profiles p full join grouped g on p.id = g.peer_id
      left join correction_internal.direct_messages m on m.id = g.id
      where coalesce(p.id,g.peer_id) <> actor
    )
    select coalesce(jsonb_agg(to_jsonb(c) order by last_at desc nulls last, full_name),'[]'::jsonb) into output
    from contacts c where can_send or last_at is not null;
    return output;
  end if;

  peer := (p_args->>'peer')::uuid;
  if peer is null or peer = actor then raise exception 'Destinataire invalide' using errcode = '22023'; end if;

  if p_action = 'thread' then
    select coalesce(jsonb_agg(to_jsonb(t) order by created_at desc,id desc),'[]'::jsonb) into output
    from (
      select id, sender_id, body, photo, document_id, created_at
      from correction_internal.direct_messages
      where ((sender_id = actor and recipient_id = peer) or (sender_id = peer and recipient_id = actor))
        and (p_args->>'before_at' is null or (created_at,id) < ((p_args->>'before_at')::timestamptz,(p_args->>'before_id')::uuid))
      order by created_at desc,id desc limit 25
    ) t;
    return output;
  elsif p_action = 'read' then
    -- Read only through the newest message that was actually displayed.
    update correction_internal.direct_messages
    set read_at = clock_timestamp()
    where recipient_id = actor and sender_id = peer and read_at is null
      and (created_at,id) <= ((p_args->>'through_at')::timestamptz,(p_args->>'through_id')::uuid);
    return 'true'::jsonb;
  elsif p_action = 'send' then
    client_nonce := (p_args->>'nonce')::uuid;
    select id into saved from correction_internal.direct_messages
      where sender_id = actor and recipient_id = peer and nonce = client_nonce;
    if saved is not null then return to_jsonb(saved); end if;

    -- Serialize sends against changes to the site contact settings.
    select roles into allowed from correction_internal.direct_message_settings for share;
    select role into peer_role from public.profiles where id = peer and active;
    if peer_role is null or peer_role not in ('admin','chef','referent','cableur','terrain')
      or (actor_role = 'terrain' and not (peer_role = any(allowed)))
      or (peer_role = 'terrain' and not (actor_role = any(allowed))) then
      raise exception 'Ce contact ne peut pas recevoir de message avec les réglages actuels' using errcode = '42501';
    end if;
    content := btrim(coalesce(p_args->>'body',''), E' \t\r\n');
    attachment := p_args->>'photo';
    plan := (p_args->>'document_id')::uuid;
    if plan is not null and not exists (
      select 1 from public.documents d join public.cabinets c on c.id = d.cabinet_id
      join public.affairs a on a.id = c.affair_id
      where d.id = plan and d.status = 'published' and c.trashed_at is null and a.trashed_at is null
    ) then raise exception 'Choisis un schéma publié' using errcode = '22023'; end if;
    insert into correction_internal.direct_messages (nonce,sender_id,recipient_id,body,photo,document_id)
      values (client_nonce,actor,peer,content,attachment,plan)
      on conflict (sender_id,nonce) do nothing returning id into saved;
    if saved is null then
      select id into saved from correction_internal.direct_messages
        where sender_id = actor and recipient_id = peer and nonce = client_nonce;
    end if;
    if saved is null then raise exception 'Envoi en conflit. Réessaie.' using errcode = '22023'; end if;
    return to_jsonb(saved);
  end if;
  raise exception 'Action inconnue' using errcode = '22023';
end;
$$;

create function public.direct_chat(p_action text, p_args jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select correction_internal.direct_chat(p_action,p_args)
$$;

revoke all on function correction_internal.direct_chat(text,jsonb), public.direct_chat(text,jsonb) from public, anon, authenticated;
grant execute on function correction_internal.direct_chat(text,jsonb), public.direct_chat(text,jsonb) to authenticated;
