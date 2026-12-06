-- Reject invalid coin prices inside the database redemption boundary.
-- The browser and playback Edge Function also validate pricing, but this RPC
-- must remain safe when called directly or when an administrator misconfigures a price.
create or replace function public.redeem_apex_episode(p_episode_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_price integer;
  v_balance bigint;
  v_episode_title text;
begin
  if v_user_id is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' then
    raise exception 'Sign in with a registered account to redeem an episode.'
      using errcode = '28000';
  end if;

  if p_episode_id is null then
    raise exception 'A valid episode is required.' using errcode = '22023';
  end if;

  select e.title into v_episode_title
  from public.episodes e
  join public.dramas d on d.id = e.drama_id
  where e.id = p_episode_id
    and e.status = 'published'
    and d.status = 'published';
  if not found then
    raise exception 'This episode or its drama is not available.' using errcode = '22023';
  end if;

  select p.coin_price into v_price
  from public.apex_episode_coin_prices p
  where p.episode_id = p_episode_id;
  if not found then
    raise exception 'Episode pricing is not configured. Please try again later.'
      using errcode = '55000';
  end if;

  if v_price is null or v_price < 0 then
    raise exception 'Episode pricing is invalid. Redemption is disabled.'
      using errcode = '22023';
  end if;

  insert into public.apex_coin_wallets(user_id, balance)
  values (v_user_id, 0)
  on conflict (user_id) do nothing;

  select w.balance into v_balance
  from public.apex_coin_wallets w
  where w.user_id = v_user_id
  for update;

  if exists (
    select 1 from public.apex_episode_unlocks u
    where u.user_id = v_user_id and u.episode_id = p_episode_id
  ) then
    return jsonb_build_object(
      'ok', true, 'already_unlocked', true,
      'price', v_price, 'balance', v_balance
    );
  end if;

  if v_price > v_balance then
    return jsonb_build_object(
      'ok', false, 'insufficient_coins', true,
      'required', v_price, 'balance', v_balance
    );
  end if;

  if v_price > 0 then
    update public.apex_coin_wallets
    set balance = balance - v_price, updated_at = now()
    where user_id = v_user_id
    returning balance into v_balance;
  end if;

  insert into public.apex_episode_unlocks(user_id, episode_id, coin_price_paid)
  values (v_user_id, p_episode_id, v_price);

  if v_price > 0 then
    insert into public.apex_coin_transactions(
      user_id, amount, transaction_type, reference_id, description
    )
    values (
      v_user_id, -v_price, 'episode_unlock', p_episode_id,
      'Unlocked episode: ' || coalesce(v_episode_title, 'Premium episode')
    );
  end if;

  return jsonb_build_object(
    'ok', true, 'unlocked', true, 'price', v_price, 'balance', v_balance
  );
end;
$function$;

revoke all on function public.redeem_apex_episode(uuid) from public;
revoke all on function public.redeem_apex_episode(uuid) from anon;
grant execute on function public.redeem_apex_episode(uuid) to authenticated;
