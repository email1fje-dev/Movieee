alter table public.screenings
  add column if not exists ticket_capacity integer not null default 40;
alter table public.screenings drop constraint if exists screenings_ticket_capacity_check;
alter table public.screenings add constraint screenings_ticket_capacity_check check (ticket_capacity between 1 and 40);

create or replace function public.start_screening_if_due(p_screening_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid:=auth.uid(); v_screening public.screenings%rowtype;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  select * into v_screening from public.screenings where id=p_screening_id for update;
  if not found then return false; end if;
  if v_screening.status='live' then return true; end if;
  if v_screening.status<>'scheduled' or now()<v_screening.starts_at then return false; end if;
  if not exists(select 1 from public.screening_attendees a where a.screening_id=p_screening_id and a.user_id=v_user) then raise exception 'A valid screening ticket is required'; end if;
  update public.screenings set status='live',updated_at=now() where id=p_screening_id;
  return true;
end;
$$;
revoke all on function public.start_screening_if_due(uuid) from public,anon;
grant execute on function public.start_screening_if_due(uuid) to authenticated;

create or replace function public.purchase_screening_ticket(p_screening_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid:=auth.uid(); v_screening public.screenings%rowtype; v_count integer; v_code text; v_seat text; v_ticket public.screening_tickets%rowtype;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  perform pg_advisory_xact_lock(hashtext(p_screening_id::text));
  select * into v_screening from public.screenings where id=p_screening_id for update;
  if not found or v_screening.status not in ('scheduled','live') then raise exception 'This screening is not available for tickets'; end if;
  if coalesce(v_screening.ticket_price_cents,0)>0 then raise exception 'Payment is required but online payment is not configured yet'; end if;
  select * into v_ticket from public.screening_tickets where screening_id=p_screening_id and user_id=v_user;
  if found then return jsonb_build_object('ticket_id',v_ticket.id,'ticket_code',v_ticket.ticket_code,'seat_label',v_ticket.seat_label,'movie_title',v_screening.movie_title,'starts_at',v_screening.starts_at,'already_owned',true); end if;
  select count(*) into v_count from public.screening_tickets where screening_id=p_screening_id;
  if v_count>=v_screening.ticket_capacity then raise exception 'This screening is sold out'; end if;
  v_code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  v_seat:=chr(65+(v_count/8))||((v_count%8)+1)::text;
  insert into public.screening_tickets(screening_id,user_id,ticket_code,seat_label) values(p_screening_id,v_user,v_code,v_seat) returning * into v_ticket;
  return jsonb_build_object('ticket_id',v_ticket.id,'ticket_code',v_ticket.ticket_code,'seat_label',v_ticket.seat_label,'movie_title',v_screening.movie_title,'starts_at',v_screening.starts_at,'already_owned',false);
end;
$$;

create or replace function public.finish_screening_from_playback(p_screening_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid:=auth.uid(); v_screening public.screenings%rowtype;
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  select * into v_screening from public.screenings where id=p_screening_id for update;
  if not found then return false; end if;
  if v_screening.status='completed' then return true; end if;
  if not exists(select 1 from public.screening_attendees a where a.screening_id=p_screening_id and a.user_id=v_user) then raise exception 'A valid screening ticket is required'; end if;
  if v_screening.status not in ('scheduled','live') then return false; end if;
  update public.screenings set status='completed',updated_at=now() where id=p_screening_id;
  return true;
end;
$$;
revoke all on function public.finish_screening_from_playback(uuid) from public,anon;
grant execute on function public.finish_screening_from_playback(uuid) to authenticated;
