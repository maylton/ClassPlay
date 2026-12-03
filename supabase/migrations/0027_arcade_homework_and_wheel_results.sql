-- ClassPlay — homework for every solo mode, and Conversation Wheel results.
--
-- 0. Dictation and Shadowing are derived Arcade modes, so the browser stores
--    them in activity_sets.derived_modes on save; the check constraint did not
--    list them yet and rejected every save of a deck that fits them.
-- 1. The arcade modes (Boss Battle, Bubble Burst, Phrase Forge, Tower Stack,
--    Word Hunt, Typing Rush, Echo Chain, Dictation, Shadowing) are built from a
--    deck's content instead of being switched on per deck, so they never appear
--    in activity_games. Assignments and attempts now accept them. When the
--    teacher lets students choose, a classic mode must still be enabled on the
--    deck, and an arcade mode must be in the deck's derived_modes (decks saved
--    before 0026 have no list and are not checked).
-- 2. The Conversation Wheel is scored by team on the projector, like Wildcard
--    Grid, so its results are saved per team from the room state.

alter table public.activity_sets drop constraint if exists activity_sets_derived_modes_check;
alter table public.activity_sets add constraint activity_sets_derived_modes_check check (
  derived_modes is null or derived_modes <@ array[
    'boss-battle', 'bubble-burst', 'grammar-runner', 'phrase-forge',
    'tower-stack', 'word-hunt', 'typing-rush', 'echo-chain', 'dictation', 'shadowing'
  ]::text[]
);

alter table public.assignments drop constraint if exists assignments_game_type_check;
alter table public.assignments add constraint assignments_game_type_check check (
  game_type is null or game_type = any (array[
    'flashcards','memory','matching','sentence-builder','gap-fill','quiz','space-blaster','word-maze',
    'boss-battle','bubble-burst','phrase-forge','tower-stack','word-hunt','typing-rush','echo-chain','dictation','shadowing'
  ])
);

alter table public.assignment_attempts drop constraint if exists assignment_attempts_game_type_check;
alter table public.assignment_attempts add constraint assignment_attempts_game_type_check check (
  game_type = any (array[
    'flashcards','memory','matching','sentence-builder','gap-fill','quiz','space-blaster','word-maze',
    'boss-battle','bubble-burst','phrase-forge','tower-stack','word-hunt','typing-rush','echo-chain','dictation','shadowing'
  ])
);

create or replace function public.submit_assignment_attempt(
  p_assignment_id uuid,
  p_member_id uuid,
  p_game_type text,
  p_score integer,
  p_correct integer,
  p_total integer
)
returns public.assignment_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_assignment public.assignments%rowtype;
  v_member public.class_members%rowtype;
  v_attempt public.assignment_attempts%rowtype;
  v_attempt_count integer;
  v_item_count integer;
  v_classic constant text[] := array['flashcards','memory','matching','sentence-builder','gap-fill','quiz','space-blaster','word-maze'];
  v_arcade constant text[] := array['boss-battle','bubble-burst','phrase-forge','tower-stack','word-hunt','typing-rush','echo-chain','dictation','shadowing'];
begin
  if v_user_id is null then
    raise exception 'Student session required.' using errcode = '42501';
  end if;

  select * into v_assignment
  from public.assignments a
  where a.id = p_assignment_id and a.published
  limit 1;
  if v_assignment.id is null then
    raise exception 'Assignment not found or not published.' using errcode = 'P0002';
  end if;

  select * into v_member
  from public.class_members m
  where m.id = p_member_id
    and m.classroom_id = v_assignment.classroom_id
    and m.user_id = v_user_id
    and m.active
  limit 1;
  if v_member.id is null then
    raise exception 'You are not an active member of this class.' using errcode = '42501';
  end if;

  if p_game_type is null or not (p_game_type = any(v_classic) or p_game_type = any(v_arcade)) then
    raise exception 'Unsupported game mode.' using errcode = '22023';
  end if;

  if v_assignment.game_type is not null and p_game_type <> v_assignment.game_type then
    raise exception 'This assignment requires a different game mode.' using errcode = '22023';
  end if;

  if v_assignment.game_type is null and p_game_type = any(v_classic) and not exists (
    select 1 from public.activity_games g
    where g.activity_set_id = v_assignment.activity_set_id and g.game_type = p_game_type
  ) then
    raise exception 'This game mode is not enabled for the assigned activity.' using errcode = '22023';
  end if;

  if v_assignment.game_type is null and p_game_type = any(v_arcade) and exists (
    select 1 from public.activity_sets a
    where a.id = v_assignment.activity_set_id
      and a.derived_modes is not null
      and not (p_game_type = any(a.derived_modes))
  ) then
    raise exception 'This game mode does not fit the assigned activity.' using errcode = '22023';
  end if;

  if p_score < 0 or p_score > 1000000 or p_correct < 0 or p_total < 0 or p_correct > p_total then
    raise exception 'Invalid result values.' using errcode = '22023';
  end if;

  select count(*)::integer into v_item_count
  from public.activity_items i
  where i.activity_set_id = v_assignment.activity_set_id;
  if p_correct > v_item_count or p_total > 1000 or p_score > 3000 * greatest(p_correct, 1) then
    raise exception 'This result could not be verified.' using errcode = '22023';
  end if;

  if v_assignment.attempts_limit is not null then
    select count(*)::integer into v_attempt_count
    from public.assignment_attempts t
    where t.assignment_id = v_assignment.id and t.member_id = v_member.id;
    if v_attempt_count >= v_assignment.attempts_limit then
      raise exception 'You have used all attempts for this assignment.' using errcode = 'P0001';
    end if;
  end if;

  insert into public.assignment_attempts(assignment_id, member_id, game_type, score, correct, total, submitted_late)
  values (
    v_assignment.id, v_member.id, p_game_type, p_score, p_correct, p_total,
    v_assignment.due_at is not null and now() > v_assignment.due_at
  )
  returning * into v_attempt;

  return v_attempt;
end;
$$;

revoke execute on function public.submit_assignment_attempt(uuid, uuid, text, integer, integer, integer) from public, anon;
grant execute on function public.submit_assignment_attempt(uuid, uuid, text, integer, integer, integer) to authenticated;

create or replace function public.finalize_classplay_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.game_sessions%rowtype;
  v_team_state text;
begin
  select * into v_session
  from public.game_sessions
  where id = p_session_id
    and host_id = auth.uid();

  if not found then
    raise exception 'Host session not found.';
  end if;

  delete from public.game_results where session_id = p_session_id;

  -- Projector team games keep their team scores in the room state.
  v_team_state := case coalesce(v_session.settings->>'liveGameMode', '')
    when 'wildcard-grid' then 'wildcardGridState'
    when 'conversation-wheel' then 'conversationWheelState'
  end;

  if v_team_state is not null then
    insert into public.game_results(session_id, player_id, team_id, score, correct, total, accuracy)
    select
      p_session_id,
      null,
      t.id,
      greatest(0, coalesce((v_session.settings->v_team_state->'teamScores'->>t.id::text)::integer, 0)),
      0,
      0,
      0
    from public.teams t
    where t.session_id = p_session_id;
  else
    insert into public.game_results(session_id, player_id, team_id, score, correct, total, accuracy)
    select
      p_session_id,
      p.id,
      p.team_id,
      p.score,
      p.correct_count,
      p.total_answers,
      case
        when p.total_answers = 0 then 0
        else round((p.correct_count::numeric / p.total_answers::numeric) * 100, 2)
      end
    from public.players p
    where p.session_id = p_session_id
      and p.removed = false;
  end if;

  update public.game_sessions
  set state = 'final_results', ended_at = now(), current_question = null
  where id = p_session_id;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.finalize_classplay_session(uuid) from public, anon;
grant execute on function public.finalize_classplay_session(uuid) to authenticated;
