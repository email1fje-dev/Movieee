create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.cleanup_expired_screenings()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_deleted integer;
begin
  delete from public.screenings
  where ends_at is not null
    and ends_at <= now()
    and status in ('scheduled','live','completed');
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;
revoke all on function public.cleanup_expired_screenings() from public, anon, authenticated;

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
  if not found or v_screening.status not in ('scheduled','live') or (v_screening.ends_at is not null and v_screening.ends_at <= now()) then
    raise exception 'This screening has ended and tickets are closed';
  end if;
  if v_screening.starts_at <= now() and v_screening.status='scheduled' then
    raise exception 'This screening has already started';
  end if;
  if coalesce(v_screening.ticket_price_cents,0) > 0 then raise exception 'Payment is required but online payment is not configured yet'; end if;
  select * into v_ticket from public.screening_tickets where screening_id = p_screening_id and user_id = v_user;
  if found then
    return jsonb_build_object('ticket_id',v_ticket.id,'ticket_code',v_ticket.ticket_code,'seat_label',v_ticket.seat_label,'movie_title',v_screening.movie_title,'starts_at',v_screening.starts_at,'already_owned',true);
  end if;
  select count(*) into v_count from public.screening_tickets where screening_id = p_screening_id;
  if v_count >= v_screening.ticket_capacity then raise exception 'This screening is sold out'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  v_seat := chr(65 + (v_count / 8)) || ((v_count % 8) + 1)::text;
  insert into public.screening_tickets(screening_id,user_id,ticket_code,seat_label)
    values(p_screening_id,v_user,v_code,v_seat) returning * into v_ticket;
  return jsonb_build_object('ticket_id',v_ticket.id,'ticket_code',v_ticket.ticket_code,'seat_label',v_ticket.seat_label,'movie_title',v_screening.movie_title,'starts_at',v_screening.starts_at,'already_owned',false);
end;
$$;
revoke all on function public.purchase_screening_ticket(uuid) from public, anon;
grant execute on function public.purchase_screening_ticket(uuid) to authenticated;

do $$
declare v_job_id bigint;
begin
  for v_job_id in select jobid from cron.job where jobname='chera-expired-screenings-cleanup'
  loop perform cron.unschedule(v_job_id); end loop;
  perform cron.schedule('chera-expired-screenings-cleanup','* * * * *','select public.cleanup_expired_screenings();');
end $$;