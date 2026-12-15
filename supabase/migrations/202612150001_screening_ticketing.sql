create table if not exists public.screening_tickets (
  id uuid primary key default gen_random_uuid(),
  screening_id uuid not null references public.screenings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  ticket_code text not null unique,
  seat_label text not null,
  issued_at timestamptz not null default now(),
  unique (screening_id, user_id),
  unique (screening_id, seat_label),
  check (ticket_code ~ '^[A-F0-9]{12}$'),
  check (seat_label ~ '^[A-E][1-8]$')
);
create index if not exists screening_tickets_user_idx on public.screening_tickets(user_id, issued_at desc);
alter table public.screening_tickets enable row level security;
drop policy if exists "View own screening tickets" on public.screening_tickets;
create policy "View own screening tickets" on public.screening_tickets
for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.screening_tickets from anon, authenticated;
grant select on public.screening_tickets to authenticated;

drop policy if exists "Join screening as self" on public.screening_attendees;
revoke insert on public.screening_attendees from authenticated;

create or replace function public.purchase_screening_ticket(p_screening_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_screening public.screenings%rowtype;
  v_count integer;
  v_code text;
  v_seat text;
  v_ticket public.screening_tickets%rowtype;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  perform pg_advisory_xact_lock(hashtext(p_screening_id::text));
  select * into v_screening from public.screenings where id = p_screening_id for update;
  if not found or v_screening.status not in ('scheduled','live') then raise exception 'This screening is not available for tickets'; end if;
  if coalesce(v_screening.ticket_price_cents,0) > 0 then raise exception 'Payment is required but online payment is not configured yet'; end if;
  select * into v_ticket from public.screening_tickets where screening_id = p_screening_id and user_id = v_user;
  if found then
    return jsonb_build_object('ticket_id',v_ticket.id,'ticket_code',v_ticket.ticket_code,'seat_label',v_ticket.seat_label,'movie_title',v_screening.movie_title,'starts_at',v_screening.starts_at,'already_owned',true);
  end if;
  select count(*) into v_count from public.screening_tickets where screening_id = p_screening_id;
  if v_count >= 40 then raise exception 'This screening is sold out'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  v_seat := chr(65 + (v_count / 8)) || ((v_count % 8) + 1)::text;
  insert into public.screening_tickets(screening_id,user_id,ticket_code,seat_label) values(p_screening_id,v_user,v_code,v_seat) returning * into v_ticket;
  return jsonb_build_object('ticket_id',v_ticket.id,'ticket_code',v_ticket.ticket_code,'seat_label',v_ticket.seat_label,'movie_title',v_screening.movie_title,'starts_at',v_screening.starts_at,'already_owned',false);
end;
$$;

create or replace function public.enter_screening_with_ticket(p_screening_id uuid, p_ticket_code text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_ticket public.screening_tickets%rowtype;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  select * into v_ticket from public.screening_tickets
    where screening_id = p_screening_id and user_id = v_user and ticket_code = upper(trim(p_ticket_code));
  if not found then return false; end if;
  if not exists (select 1 from public.screenings s where s.id=p_screening_id and s.status in ('scheduled','live')) then return false; end if;
  insert into public.screening_attendees(screening_id,user_id,seat_label)
    values(p_screening_id,v_user,v_ticket.seat_label)
    on conflict (screening_id,user_id) do update set seat_label=excluded.seat_label;
  return true;
end;
$$;
revoke all on function public.purchase_screening_ticket(uuid) from public, anon;
revoke all on function public.enter_screening_with_ticket(uuid,text) from public, anon;
grant execute on function public.purchase_screening_ticket(uuid) to authenticated;
grant execute on function public.enter_screening_with_ticket(uuid,text) to authenticated;
