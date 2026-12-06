-- Allow guests to read public episode pricing while excluding anonymous-auth sessions.
-- Prices are catalog metadata; wallet ownership and redemption remain registered-user only.
drop policy if exists "Published episode prices are readable" on public.apex_episode_coin_prices;
create policy "Published episode prices are readable"
on public.apex_episode_coin_prices
for select
to anon, authenticated
using (
  (
    (select auth.uid()) is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  )
  and exists (
    select 1 from public.episodes e
    join public.dramas d on d.id = e.drama_id
    where e.id = apex_episode_coin_prices.episode_id
      and e.status = 'published'
      and d.status = 'published'
  )
);
