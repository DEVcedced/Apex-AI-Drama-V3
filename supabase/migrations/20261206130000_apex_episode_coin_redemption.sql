create table if not exists public.apex_episode_coin_prices (
  episode_id uuid primary key references public.episodes(id) on delete cascade,
  coin_price integer not null default 20 check (coin_price >= 0 and coin_price <= 100000),
  updated_at timestamptz not null default now()
);
create table if not exists public.apex_episode_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  episode_id uuid not null references public.episodes(id) on delete cascade,
  coin_price_paid integer not null check (coin_price_paid >= 0),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, episode_id)
);
create table if not exists public.apex_coin_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null check (amount <> 0),
  transaction_type text not null check (transaction_type in ('episode_unlock','daily_reward','welcome_bonus','admin_adjustment')),
  reference_id uuid,
  description text not null,
  created_at timestamptz not null default now(),
  unique (user_id, transaction_type, reference_id)
);
create index if not exists apex_episode_unlocks_episode_idx on public.apex_episode_unlocks(episode_id);
create index if not exists apex_coin_transactions_user_created_idx on public.apex_coin_transactions(user_id, created_at desc);
alter table public.apex_episode_coin_prices enable row level security;
alter table public.apex_episode_unlocks enable row level security;
alter table public.apex_coin_transactions enable row level security;
drop policy if exists "Published episode prices are readable" on public.apex_episode_coin_prices;
create policy "Published episode prices are readable" on public.apex_episode_coin_prices for select to authenticated using (exists (select 1 from public.episodes e where e.id = episode_id and e.status = 'published'));
drop policy if exists "Users read own episode unlocks" on public.apex_episode_unlocks;
create policy "Users read own episode unlocks" on public.apex_episode_unlocks for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users read own coin transactions" on public.apex_coin_transactions;
create policy "Users read own coin transactions" on public.apex_coin_transactions for select to authenticated using (auth.uid() = user_id);
revoke insert, update, delete on public.apex_episode_coin_prices from anon, authenticated;
revoke insert, update, delete on public.apex_episode_unlocks from anon, authenticated;
revoke insert, update, delete on public.apex_coin_transactions from anon, authenticated;
insert into public.apex_episode_coin_prices(episode_id, coin_price)
select id, case when episode_number = 1 then 0 else 20 end from public.episodes where status = 'published'
on conflict (episode_id) do nothing;
create or replace function public.redeem_apex_episode(p_episode_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_price integer; v_balance bigint; v_episode_title text;
begin
 if v_user_id is null then raise exception 'Sign in to redeem an episode.' using errcode = '28000'; end if;
 select e.title into v_episode_title from public.episodes e where e.id=p_episode_id and e.status='published';
 if not found then raise exception 'This episode is not available.' using errcode = '22023'; end if;
 select coalesce(p.coin_price,0) into v_price from (select 1) seed left join public.apex_episode_coin_prices p on p.episode_id=p_episode_id;
 insert into public.apex_coin_wallets(user_id,balance) values(v_user_id,0) on conflict(user_id) do nothing;
 select balance into v_balance from public.apex_coin_wallets where user_id=v_user_id for update;
 if exists(select 1 from public.apex_episode_unlocks where user_id=v_user_id and episode_id=p_episode_id) then
  return jsonb_build_object('ok',true,'already_unlocked',true,'price',v_price,'balance',v_balance);
 end if;
 if v_price>v_balance then return jsonb_build_object('ok',false,'insufficient_coins',true,'required',v_price,'balance',v_balance); end if;
 if v_price>0 then update public.apex_coin_wallets set balance=balance-v_price,updated_at=now() where user_id=v_user_id returning balance into v_balance; end if;
 insert into public.apex_episode_unlocks(user_id,episode_id,coin_price_paid) values(v_user_id,p_episode_id,v_price);
 if v_price>0 then insert into public.apex_coin_transactions(user_id,amount,transaction_type,reference_id,description) values(v_user_id,-v_price,'episode_unlock',p_episode_id,'Unlocked episode: '||coalesce(v_episode_title,'Premium episode')); end if;
 return jsonb_build_object('ok',true,'unlocked',true,'price',v_price,'balance',v_balance);
end; $$;
revoke all on function public.redeem_apex_episode(uuid) from public, anon;
grant execute on function public.redeem_apex_episode(uuid) to authenticated;
