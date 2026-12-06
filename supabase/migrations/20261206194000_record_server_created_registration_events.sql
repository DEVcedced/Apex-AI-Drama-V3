-- Persist a server-created registration marker. The notification Edge Function
-- now requires a matching authenticated user and checks this marker before sending.
create or replace function private.notify_apex_registration_telegram()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not coalesce(new.is_anonymous, false) then
    insert into public.apex_registration_events(user_id)
    values (new.id)
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$function$;
