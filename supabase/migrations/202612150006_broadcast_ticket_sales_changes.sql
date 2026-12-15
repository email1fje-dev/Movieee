create or replace function public.touch_screening_on_ticket_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.screenings set updated_at=now() where id=coalesce(new.screening_id,old.screening_id);
  return coalesce(new,old);
end;
$$;
drop trigger if exists screening_tickets_touch_screening on public.screening_tickets;
create trigger screening_tickets_touch_screening
after insert or delete on public.screening_tickets
for each row execute function public.touch_screening_on_ticket_change();