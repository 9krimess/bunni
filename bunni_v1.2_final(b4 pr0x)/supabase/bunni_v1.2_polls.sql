-- =====================================================================
--  Bunni v1.2 update · polls in chat
--  Paste the whole file into Supabase → SQL Editor → Run.
--  Run it AFTER supabase/bunni_v5_moderation.sql (it uses that file's
--  roles and ban checks). Safe to run more than once.
--
--  What it adds
--   1. bunni_polls       one row per poll (question, 2-10 options, settings)
--   2. bunni_poll_votes  one row per vote
--   3. Rules: you only see polls from chats you can see (channels: everyone
--      signed in; DMs: the two people; group chats: the members; owner and
--      admins: everything). Nobody can vote twice, vote on a closed poll, or
--      see who voted in an anonymous poll. Chat-banned people can't make
--      polls or vote.
--   4. Functions the site calls: bunni_poll_vote, bunni_poll_close,
--      bunni_poll_results
--   5. Live updates, so results move as people vote.
--  It never deletes your tables or messages.
-- =====================================================================

set client_min_messages = warning;

-- 0. Needs the v1.2 moderation setup first
do $$
begin
  if to_regprocedure('public.bunni_is_staff()') is null
     or to_regprocedure('public.bunni_banned(uuid, text)') is null
     or to_regprocedure('public.bunni_in_group(text)') is null then
    raise exception 'Run supabase/bunni_v5_moderation.sql first, then run this file again.';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------
create or replace function public.bunni_poll_options_ok(opts jsonb) returns boolean
language sql immutable as $$
  select jsonb_typeof(opts) = 'array'
     and jsonb_array_length(opts) between 2 and 10
     and not exists (
       select 1 from jsonb_array_elements(opts) o
       where jsonb_typeof(o) <> 'string' or char_length(btrim(o #>> '{}')) not between 1 and 100)
$$;

create table if not exists public.bunni_polls (
  id            uuid primary key default gen_random_uuid(),
  created_by    uuid not null default auth.uid(),
  question      text not null check (char_length(btrim(question)) between 1 and 300),
  options       jsonb not null check (public.bunni_poll_options_ok(options)),
  multi         boolean not null default false,       -- people can pick more than one answer
  anonymous     boolean not null default false,       -- hide who voted for what
  scope         text not null default 'channel' check (scope in ('channel', 'dm', 'group')),
  recipient_id  uuid,                                  -- scope 'dm': the other person
  group_id      text,                                  -- scope 'group': the group chat
  server_id     text,                                  -- scope 'channel': the server (may be empty)
  channel       text,
  closes_at     timestamptz,                           -- null = open until closed by hand
  closed_at     timestamptz,
  vote_count    int not null default 0,                -- how many people voted
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists bunni_polls_creator_idx on public.bunni_polls (created_by);

create table if not exists public.bunni_poll_votes (
  poll_id     uuid not null references public.bunni_polls (id) on delete cascade,
  user_id     uuid not null default auth.uid(),
  option_idx  int not null check (option_idx between 0 and 9),
  created_at  timestamptz not null default now(),
  primary key (poll_id, user_id, option_idx)
);
create index if not exists bunni_poll_votes_poll_idx on public.bunni_poll_votes (poll_id);

-- ---------------------------------------------------------------------
-- 2. Who can see a poll (same people who can see the chat it's in)
-- ---------------------------------------------------------------------
create or replace function public.bunni_poll_can_see(p_creator uuid, p_scope text, p_recipient uuid, p_group text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
         public.bunni_is_staff()
      or p_creator = auth.uid()
      or p_scope = 'channel'
      or (p_scope = 'dm' and p_recipient = auth.uid())
      or (p_scope = 'group' and public.bunni_in_group(p_group)))
$$;

alter table public.bunni_polls enable row level security;
drop policy if exists bunni_polls_read on public.bunni_polls;
create policy bunni_polls_read on public.bunni_polls for select to authenticated
  using (public.bunni_poll_can_see(created_by, scope, recipient_id, group_id)
         and not public.bunni_banned((select auth.uid()), 'site'));
drop policy if exists bunni_polls_make on public.bunni_polls;
create policy bunni_polls_make on public.bunni_polls for insert to authenticated
  with check (created_by = (select auth.uid())
              and not public.bunni_banned((select auth.uid()), 'chat')
              and closed_at is null and vote_count = 0
              and (scope <> 'dm' or recipient_id is not null)
              and (scope <> 'group' or public.bunni_in_group(group_id)));
drop policy if exists bunni_polls_delete on public.bunni_polls;
create policy bunni_polls_delete on public.bunni_polls for delete to authenticated
  using (created_by = (select auth.uid()) or (select public.bunni_is_mod()));
-- no update policy: closing and counting go through the functions below

alter table public.bunni_poll_votes enable row level security;
drop policy if exists bunni_poll_votes_read on public.bunni_poll_votes;
create policy bunni_poll_votes_read on public.bunni_poll_votes for select to authenticated
  using (user_id = (select auth.uid()) or (select public.bunni_is_staff()));
-- no insert/delete policy: voting goes through bunni_poll_vote()

-- ---------------------------------------------------------------------
-- 3. Functions the site calls
-- ---------------------------------------------------------------------

-- Results for a list of polls (only the ones you can see).
-- voters per option are left out for anonymous polls.
create or replace function public.bunni_poll_results(ids uuid[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'question', p.question, 'options', p.options, 'multi', p.multi, 'anonymous', p.anonymous,
    'created_by', p.created_by, 'closes_at', p.closes_at,
    'closed', p.closed_at is not null or (p.closes_at is not null and p.closes_at <= now()),
    'voters', (select count(distinct v.user_id) from public.bunni_poll_votes v where v.poll_id = p.id),
    'counts', (select jsonb_agg((select count(*) from public.bunni_poll_votes v where v.poll_id = p.id and v.option_idx = i) order by i)
               from generate_series(0, jsonb_array_length(p.options) - 1) i),
    'mine', (select coalesce(jsonb_agg(v.option_idx order by v.option_idx), '[]'::jsonb)
             from public.bunni_poll_votes v where v.poll_id = p.id and v.user_id = auth.uid()),
    'who', case when p.anonymous then null else
             (select jsonb_agg((select coalesce(jsonb_agg(x.user_id), '[]'::jsonb)
                                 from (select v.user_id from public.bunni_poll_votes v
                                        where v.poll_id = p.id and v.option_idx = i order by v.created_at limit 50) x) order by i)
                from generate_series(0, jsonb_array_length(p.options) - 1) i) end
  )), '[]'::jsonb)
  from public.bunni_polls p
  where p.id = any(ids)
    and public.bunni_poll_can_see(p.created_by, p.scope, p.recipient_id, p.group_id)
    and not public.bunni_banned(auth.uid(), 'site')
$$;

-- Vote. Single-answer polls: picking another answer moves your vote, picking
-- your current answer again takes it back. Multi-answer polls: each answer toggles.
create or replace function public.bunni_poll_vote(pid uuid, idx int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.bunni_polls; had boolean;
begin
  if auth.uid() is null then raise exception 'Sign in to vote.' using errcode = '42501'; end if;
  if public.bunni_banned(auth.uid(), 'chat') then raise exception 'You are banned from chat.' using errcode = '42501'; end if;
  select * into p from public.bunni_polls where id = pid for update;
  if not found or not public.bunni_poll_can_see(p.created_by, p.scope, p.recipient_id, p.group_id) then
    raise exception 'Poll not found.';
  end if;
  if p.closed_at is not null or (p.closes_at is not null and p.closes_at <= now()) then
    raise exception 'This poll is closed.';
  end if;
  if idx is null or idx < 0 or idx >= jsonb_array_length(p.options) then raise exception 'That answer doesn''t exist.'; end if;

  had := exists (select 1 from public.bunni_poll_votes where poll_id = pid and user_id = auth.uid() and option_idx = idx);
  if had then
    delete from public.bunni_poll_votes where poll_id = pid and user_id = auth.uid() and option_idx = idx;
  else
    if not p.multi then
      delete from public.bunni_poll_votes where poll_id = pid and user_id = auth.uid();
    end if;
    insert into public.bunni_poll_votes (poll_id, user_id, option_idx) values (pid, auth.uid(), idx);
  end if;

  -- touching the poll row tells everyone watching (live updates) to refresh
  update public.bunni_polls
     set vote_count = (select count(distinct user_id) from public.bunni_poll_votes where poll_id = pid),
         updated_at = now()
   where id = pid;
  return public.bunni_poll_results(array[pid]) -> 0;
end $$;

-- Close a poll (whoever made it, or mods / admins / the owner)
create or replace function public.bunni_poll_close(pid uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.bunni_polls;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into p from public.bunni_polls where id = pid;
  if not found then raise exception 'Poll not found.'; end if;
  if p.created_by <> auth.uid() and not public.bunni_is_mod() then
    raise exception 'Only the person who made the poll (or a mod) can close it.' using errcode = '42501';
  end if;
  update public.bunni_polls set closed_at = coalesce(closed_at, now()), updated_at = now() where id = pid;
  return public.bunni_poll_results(array[pid]) -> 0;
end $$;

-- ---------------------------------------------------------------------
-- 4. Permissions for the website's roles
-- ---------------------------------------------------------------------
revoke all on public.bunni_polls, public.bunni_poll_votes from anon;
grant select, insert, delete on public.bunni_polls to authenticated;
grant select on public.bunni_poll_votes to authenticated;
revoke all on function public.bunni_poll_vote(uuid, int), public.bunni_poll_close(uuid), public.bunni_poll_results(uuid[]) from public, anon;
grant execute on function public.bunni_poll_vote(uuid, int), public.bunni_poll_close(uuid),
  public.bunni_poll_results(uuid[]), public.bunni_poll_can_see(uuid, text, uuid, text), public.bunni_poll_options_ok(jsonb)
  to authenticated;

-- ---------------------------------------------------------------------
-- 5. Live updates (realtime)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bunni_polls') then
    execute 'alter publication supabase_realtime add table public.bunni_polls';
  end if;
end $$;

-- refresh the API's cache so the site sees the new tables straight away
notify pgrst, 'reload schema';

select 'Bunni polls setup done' as result,
       (select count(*) from public.bunni_polls) as polls;
