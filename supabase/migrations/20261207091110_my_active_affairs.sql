create table public.my_active_affairs (
  user_id uuid not null references public.profiles(id) on delete cascade,
  affair_id uuid not null references public.affairs(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, affair_id)
);
create index my_active_affairs_by_affair on public.my_active_affairs (affair_id);
alter table public.my_active_affairs enable row level security;
revoke all on public.my_active_affairs from public, anon, authenticated;
grant select, delete on public.my_active_affairs to authenticated;
grant insert (user_id, affair_id) on public.my_active_affairs to authenticated;

create policy my_active_affairs_read on public.my_active_affairs for select to authenticated
using (user_id = (select auth.uid()) and (select public.is_staff()));
create policy my_active_affairs_add on public.my_active_affairs for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (select public.is_staff())
  and exists (
    select 1 from public.affairs a
    where a.id = my_active_affairs.affair_id and a.trashed_at is null
  )
);
create policy my_active_affairs_remove on public.my_active_affairs for delete to authenticated
using (user_id = (select auth.uid()) and (select public.is_staff()));
