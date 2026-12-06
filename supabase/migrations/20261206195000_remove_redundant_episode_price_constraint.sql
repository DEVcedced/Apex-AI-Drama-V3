-- The original bounded-price constraint already enforces coin_price >= 0.
-- Remove the redundant constraint added during the earlier hardening pass.
alter table public.apex_episode_coin_prices
  drop constraint if exists apex_episode_coin_prices_nonnegative_check;
