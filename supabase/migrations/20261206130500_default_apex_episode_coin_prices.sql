create or replace function public.set_default_apex_episode_coin_price()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'published' then
    insert into public.apex_episode_coin_prices(episode_id, coin_price)
    values (new.id, case when new.episode_number = 1 then 0 else 20 end)
    on conflict (episode_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists set_default_apex_episode_coin_price on public.episodes;
create trigger set_default_apex_episode_coin_price
after insert or update of status on public.episodes
for each row execute function public.set_default_apex_episode_coin_price();
