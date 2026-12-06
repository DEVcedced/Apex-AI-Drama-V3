begin;

insert into public.apex_coin_transactions (
  user_id, amount, transaction_type, reference_id, description, created_at
)
select
  c.user_id,
  c.amount,
  'daily_checkin',
  c.id,
  'Daily check-in reward',
  c.created_at
from public.apex_coin_claims c
on conflict (user_id, transaction_type, reference_id) do nothing;

create or replace function public.claim_apex_daily_checkin()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_is_anonymous boolean := coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false);
  v_amount integer := 10;
  v_today date := (timezone('utc', now()))::date;
  v_balance bigint;
  v_claim_id uuid;
begin
  if v_user_id is null or v_is_anonymous then
    raise exception 'A registered, signed-in account is required to claim coins'
      using errcode = '28000';
  end if;

  insert into public.apex_coin_wallets(user_id, balance)
  values (v_user_id, 0)
  on conflict (user_id) do nothing;

  insert into public.apex_coin_claims(user_id, reward_key, reward_date, amount)
  values (v_user_id, 'daily_checkin', v_today, v_amount)
  on conflict (user_id, reward_key, reward_date) do nothing
  returning id into v_claim_id;

  if v_claim_id is null then
    select balance into v_balance
    from public.apex_coin_wallets
    where user_id = v_user_id;

    return jsonb_build_object(
      'ok', false,
      'already_claimed', true,
      'balance', coalesce(v_balance, 0)
    );
  end if;

  update public.apex_coin_wallets
  set balance = balance + v_amount,
      updated_at = now()
  where user_id = v_user_id
  returning balance into v_balance;

  insert into public.apex_coin_transactions(
    user_id, amount, transaction_type, reference_id, description
  )
  values (
    v_user_id,
    v_amount,
    'daily_checkin',
    v_claim_id,
    'Daily check-in reward'
  );

  return jsonb_build_object(
    'ok', true,
    'amount', v_amount,
    'balance', v_balance
  );
end;
$function$;

revoke all on function public.claim_apex_daily_checkin() from public, anon;
grant execute on function public.claim_apex_daily_checkin() to authenticated;

commit;