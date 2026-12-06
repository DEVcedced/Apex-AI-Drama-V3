-- Harden client-reported watch history completion.
-- The p_completed argument remains for API compatibility but is deliberately ignored.
-- This RPC is for resume/history UX only; never use client-reported progress as proof
-- of paid engagement or as the basis for coin rewards.
-- Watch history must be written only through the SECURITY DEFINER RPC below.
-- Direct authenticated INSERT/UPDATE would bypass its completion validation.
drop policy if exists "Users update own watch history" on public.apex_watch_history;
drop policy if exists "Users write own watch history" on public.apex_watch_history;
revoke insert, update, delete on public.apex_watch_history from anon, authenticated;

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
  v_position integer;
  v_completed boolean;
  v_inserted integer;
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

  v_position := case
    when v_duration is null or v_duration <= 0 then p_position_seconds
    else least(p_position_seconds, v_duration)
  end;

  -- Completion is derived from a near-end position, not the client boolean.
  -- This is a consistency check, not cryptographic proof that media was watched.
  v_completed := coalesce(
    v_duration > 0 and v_position >= greatest(v_duration - 2, 0),
    false
  );

  insert into public.apex_watch_history(
    user_id, episode_id, last_position_seconds, completed, updated_at
  )
  values (v_user, p_episode_id, v_position, v_completed, now())
  on conflict (user_id, episode_id) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.episodes e
       set view_count = coalesce(e.view_count, 0) + 1
     where e.id = p_episode_id;

    update public.dramas d
       set view_count = coalesce(d.view_count, 0) + 1
      from public.episodes e
     where e.id = p_episode_id
       and d.id = e.drama_id;
  end if;

  update public.apex_watch_history h
     set last_position_seconds = v_position,
         completed = h.completed or v_completed,
         updated_at = now()
   where h.user_id = v_user
     and h.episode_id = p_episode_id;
end;
$function$;

revoke all on function public.record_apex_episode_view(uuid, integer, boolean) from public;
revoke all on function public.record_apex_episode_view(uuid, integer, boolean) from anon;
grant execute on function public.record_apex_episode_view(uuid, integer, boolean) to authenticated;

-- Repair completion flags that were set by the old client-trusted boolean.
update public.apex_watch_history h
   set completed = (
     e.duration_seconds > 0
     and h.last_position_seconds >= greatest(e.duration_seconds - 2, 0)
   )
  from public.episodes e
 where e.id = h.episode_id
   and h.completed
   and (
     e.duration_seconds is null
     or e.duration_seconds <= 0
     or h.last_position_seconds < greatest(e.duration_seconds - 2, 0)
   );
