-- Optimize the two remaining direct auth function calls in coin ownership RLS policies.
-- Ownership and registered-account checks are unchanged; auth values are evaluated once per statement.
drop policy if exists "Registered users read own coin transactions" on public.apex_coin_transactions;
create policy "Registered users read own coin transactions"
on public.apex_coin_transactions
for select
to authenticated
using (
  (select auth.uid()) = user_id
  and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
);

drop policy if exists "Registered users read own episode unlocks" on public.apex_episode_unlocks;
create policy "Registered users read own episode unlocks"
on public.apex_episode_unlocks
for select
to authenticated
using (
  (select auth.uid()) = user_id
  and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
);
