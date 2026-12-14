-- Live cinema primitives: seats, presence and synchronized playback.
-- Safe to apply after 202612140001_initial_schema.sql.

create table if not exists public.screening_attendees (
  screening_id uuid not null references public.screenings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  seat_label text not null,
  joined_at timestamptz not null default now(),
  primary key (screening_id, user_id),
  unique (screening_id, seat_label),
  check (seat_label ~ '^[A-Z]{1,2}[0-9]{1,2}$')
);

create table if not exists public.screening_presence (
  screening_id uuid not null references public.screenings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  position_x real not null default 0 check (position_x between -3.5 and 3.5),
  position_z real not null default 3.5 check (position_z between 1.0 and 7.0),
  mode text not null default 'free' check (mode in ('free','cinema')),
  updated_at timestamptz not null default now(),
  primary key (screening_id, user_id)
);

create index if not exists screening_presence_updated
  on public.screening_presence(screening_id, updated_at desc);

create table if not exists public.screening_watch_state (
  screening_id uuid primary key references public.screenings(id) on delete cascade,
  media_time_seconds double precision not null default 0 check (media_time_seconds >= 0),
  is_playing boolean not null default false,
  revision bigint not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.screening_attendees enable row level security;
alter table public.screening_presence enable row level security;
alter table public.screening_watch_state enable row level security;

drop policy if exists "Attendees visible to signed-in users" on public.screening_attendees;
create policy "Attendees visible to signed-in users"
  on public.screening_attendees for select to authenticated using (true);
drop policy if exists "Join screening as self" on public.screening_attendees;
create policy "Join screening as self"
  on public.screening_attendees for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.screenings s
      where s.id = screening_id and s.status in ('scheduled','live')
    )
  );
drop policy if exists "Leave screening as self" on public.screening_attendees;
create policy "Leave screening as self"
  on public.screening_attendees for delete to authenticated
  using (user_id = auth.uid() or public.is_owner());

drop policy if exists "Presence visible to screening members" on public.screening_presence;
create policy "Presence visible to screening members"
  on public.screening_presence for select to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.screening_attendees a
      where a.screening_id = screening_presence.screening_id
        and a.user_id = auth.uid()
    )
    or public.is_owner()
  );
drop policy if exists "Publish own screening presence" on public.screening_presence;
create policy "Publish own screening presence"
  on public.screening_presence for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.screening_attendees a
      where a.screening_id = screening_presence.screening_id
        and a.user_id = auth.uid()
    )
  );
drop policy if exists "Update own screening presence" on public.screening_presence;
create policy "Update own screening presence"
  on public.screening_presence for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Watch state visible to signed-in users" on public.screening_watch_state;
create policy "Watch state visible to signed-in users"
  on public.screening_watch_state for select to authenticated using (true);
drop policy if exists "Screening host controls playback" on public.screening_watch_state;
create policy "Screening host controls playback"
  on public.screening_watch_state for all to authenticated
  using (
    public.is_owner()
    or exists (
      select 1 from public.screenings s
      where s.id = screening_id and s.created_by = auth.uid()
    )
  )
  with check (
    public.is_owner()
    or exists (
      select 1 from public.screenings s
      where s.id = screening_id and s.created_by = auth.uid()
    )
  );

-- A new friend request must always begin as pending; clients cannot self-accept it.
drop policy if exists "Send friend request" on public.friendships;
create policy "Send friend request"
  on public.friendships for insert to authenticated
  with check (requester_id = auth.uid() and status = 'pending');

-- Only the recipient may accept a pending friend request.
create or replace function public.guard_friendship_transition()
returns trigger
language plpgsql
as $$
begin
  if new.requester_id <> old.requester_id
     or new.addressee_id <> old.addressee_id then
    raise exception 'Friendship participants cannot be changed';
  end if;
  if new.status is distinct from old.status then
    if new.status = 'accepted'
       and old.status = 'pending'
       and auth.uid() <> old.addressee_id
       and not public.is_owner() then
      raise exception 'Only the recipient can accept a friend request';
    end if;
    if new.status = 'blocked' and not public.is_owner() then
      raise exception 'Only the platform Owner can set blocked status';
    end if;
    if old.status <> 'pending' and not public.is_owner() then
      raise exception 'This friendship request is no longer pending';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_friendship_transition on public.friendships;
create trigger guard_friendship_transition
  before update on public.friendships
  for each row execute function public.guard_friendship_transition();

-- Enable realtime for clients that subscribe to screening changes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'screening_attendees'
    ) then alter publication supabase_realtime add table public.screening_attendees; end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'screening_presence'
    ) then alter publication supabase_realtime add table public.screening_presence; end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'screening_watch_state'
    ) then alter publication supabase_realtime add table public.screening_watch_state; end if;
  end if;
end $$;

grant select, insert, update, delete on public.screening_attendees to authenticated;
grant select, insert, update on public.screening_presence to authenticated;
grant select, insert, update, delete on public.screening_watch_state to authenticated;
