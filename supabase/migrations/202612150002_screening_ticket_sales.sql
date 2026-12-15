create or replace function public.screening_ticket_sales(p_screening_id uuid)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select count(*)::integer into v_count from public.screening_tickets where screening_id=p_screening_id;
  return coalesce(v_count,0);
end;
$$;
revoke all on function public.screening_ticket_sales(uuid) from public, anon;
grant execute on function public.screening_ticket_sales(uuid) to authenticated;
