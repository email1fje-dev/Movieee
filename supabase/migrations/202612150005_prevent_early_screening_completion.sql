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
  if v_screening.ends_at is not null and now()<v_screening.ends_at then return false; end if;
  update public.screenings set status='completed',updated_at=now() where id=p_screening_id;
  return true;
end;
$$;