do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.apex_episode_coin_prices'::regclass
      and conname = 'apex_episode_coin_prices_nonnegative_check'
  ) then
    alter table public.apex_episode_coin_prices
      add constraint apex_episode_coin_prices_nonnegative_check
      check (coin_price >= 0);
  end if;
end
$$;
