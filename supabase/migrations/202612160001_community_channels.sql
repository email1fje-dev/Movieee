-- Shared mobile/web channel foundation for Discord-style community messaging.
create table if not exists public.community_channels (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  channel_type text not null default 'text' check (channel_type in ('text','voice')),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists community_channels_order on public.community_channels(community_id, position, created_at);

-- Give every existing server a first text room so the new mobile client can open it immediately.
insert into public.community_channels (community_id, name, channel_type, position)
select c.id, 'general', 'text', 0
from public.communities c
where not exists (
  select 1 from public.community_channels cc where cc.community_id = c.id
);

alter table public.community_channels enable row level security;

drop policy if exists "Members read community channels" on public.community_channels;
create policy "Members read community channels" on public.community_channels
  for select to authenticated using (
    exists (select 1 from public.community_members m where m.community_id = community_channels.community_id and m.user_id = auth.uid())
    or exists (select 1 from public.communities c where c.id = community_channels.community_id and c.owner_id = auth.uid())
    or public.is_owner()
  );
drop policy if exists "Community owners create channels" on public.community_channels;
create policy "Community owners create channels" on public.community_channels
  for insert to authenticated with check (
    exists (select 1 from public.communities c where c.id = community_channels.community_id and c.owner_id = auth.uid())
    or public.is_owner()
  );
drop policy if exists "Community owners update channels" on public.community_channels;
create policy "Community owners update channels" on public.community_channels
  for update to authenticated using (
    exists (select 1 from public.communities c where c.id = community_channels.community_id and c.owner_id = auth.uid())
    or public.is_owner()
  ) with check (
    exists (select 1 from public.communities c where c.id = community_channels.community_id and c.owner_id = auth.uid())
    or public.is_owner()
  );
drop policy if exists "Community owners delete channels" on public.community_channels;
create policy "Community owners delete channels" on public.community_channels
  for delete to authenticated using (
    exists (select 1 from public.communities c where c.id = community_channels.community_id and c.owner_id = auth.uid())
    or public.is_owner()
  );

alter table public.messages add column if not exists channel_id uuid references public.community_channels(id) on delete set null;
create index if not exists messages_channel_time on public.messages(channel_id, created_at desc);

drop policy if exists "Community owner joins own server" on public.community_members;
create policy "Community owner joins own server" on public.community_members
  for insert to authenticated with check (
    user_id = auth.uid() and member_role = 'owner'
    and exists (select 1 from public.communities c where c.id = community_id and c.owner_id = auth.uid())
  );

create or replace function public.guard_message_channel()
returns trigger language plpgsql as $$
begin
  if new.community_id is null then
    if new.channel_id is not null then raise exception 'Direct messages cannot target a community channel'; end if;
  elsif new.channel_id is not null and not exists (
    select 1 from public.community_channels c
    where c.id = new.channel_id and c.community_id = new.community_id
  ) then
    raise exception 'Channel does not belong to this community';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_message_channel on public.messages;
create trigger guard_message_channel before insert or update on public.messages
  for each row execute function public.guard_message_channel();

grant select, insert, update, delete on public.community_channels to authenticated;
