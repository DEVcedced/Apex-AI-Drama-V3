-- Keep private user data inaccessible to the anonymous API role even if a future
-- permissive RLS policy is accidentally added.
revoke select on table
  public.apex_coin_transactions,
  public.apex_episode_unlocks,
  public.apex_watch_history,
  public.reports,
  public.support_messages,
  public.watchlist
from anon;

-- A caller must have a valid entitlement before recording watch history or
-- incrementing view counts. This closes the direct-RPC path around playback.
create or replace function public.record_apex_episode_view(
  p_episode_id uuid,
  p_position_seconds integer default 0,
  p_completed boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_is_anonymous boolean := coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false);
  v_duration integer;
  v_coin_price integer;
  v_new_view boolean;
  v_position integer;
begin
  if v_user is null or v_is_anonymous then
    raise exception 'Sign in with a registered account to save watch history.'
      using errcode = '28000';
  end if;

  if p_episode_id is null or p_position_seconds is null or p_position_seconds < 0 then
    raise exception 'Invalid playback position or episode.'
      using errcode = '22023';
  end if;

  select e.duration_seconds
    into v_duration
  from public.episodes e
  join public.dramas d on d.id = e.drama_id
  where e.id = p_episode_id
    and e.status = 'published'
    and d.status = 'published';

  if not found then
    raise exception 'Episode is not available.'
      using errcode = '22023';
  end if;

  select p.coin_price
    into v_coin_price
  from public.apex_episode_coin_prices p
  where p.episode_id = p_episode_id;

  if not found or v_coin_price is null or v_coin_price < 0 then
    raise exception 'Episode pricing is unavailable or invalid.'
      using errcode = '55000';
  end if;

  if v_coin_price > 0 and not exists (
    select 1
    from public.apex_episode_unlocks u
    where u.user_id = v_user
      and u.episode_id = p_episode_id
  ) then
    raise exception 'Unlock this episode with coins before recording playback.'
      using errcode = '42501';
  end if;

  v_position := case
    when v_duration is null or v_duration < 0 then p_position_seconds
    else least(p_position_seconds, v_duration)
  end;

  insert into public.apex_watch_history(
    user_id, episode_id, last_position_seconds, completed, updated_at
  )
  values (
    v_user, p_episode_id, v_position, coalesce(p_completed, false), now()
  )
  on conflict (user_id, episode_id) do nothing
  returning true into v_new_view;

  if coalesce(v_new_view, false) then
    update public.episodes e
       set view_count = coalesce(e.view_count, 0) + 1
     where e.id = p_episode_id;

    update public.dramas d
       set view_count = coalesce(d.view_count, 0) + 1
      from public.episodes e
     where e.id = p_episode_id
       and d.id = e.drama_id;
  else
    update public.apex_watch_history h
       set last_position_seconds = v_position,
           completed = h.completed or coalesce(p_completed, false),
           updated_at = now()
     where h.user_id = v_user
       and h.episode_id = p_episode_id;
  end if;
end;
$function$;

revoke all on function public.record_apex_episode_view(uuid, integer, boolean) from public, anon;
grant execute on function public.record_apex_episode_view(uuid, integer, boolean) to authenticated;
