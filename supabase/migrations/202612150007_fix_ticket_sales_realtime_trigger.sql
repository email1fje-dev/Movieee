create or replace function public.touch_screening_on_ticket_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.screenings set updated_at=now() where id=coalesce(new.screening_id,old.screening_id);
  return null;
end;
$$;