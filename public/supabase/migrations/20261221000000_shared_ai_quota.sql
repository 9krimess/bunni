-- OPTIONAL, NOT APPLIED. Run on your Supabase project before deploying the function.
-- Fixed windows begin at the first reservation. Match src/usage.mjs if changing policy.
create table if not exists public.sugar_ai_quota (
  key_id text primary key,
  short_start timestamptz not null default now(),
  week_start timestamptz not null default now(),
  short_used bigint not null default 0,
  week_used bigint not null default 0,
  short_reserved bigint not null default 0,
  week_reserved bigint not null default 0,
  short_estimated boolean not null default false,
  week_estimated boolean not null default false
);
create table if not exists public.sugar_ai_reservations (
  id uuid primary key default gen_random_uuid(),
  key_id text not null references public.sugar_ai_quota(key_id) on delete cascade,
  tokens bigint not null,
  short_start timestamptz not null,
  week_start timestamptz not null,
  expires_at timestamptz not null default (now() + interval '3 minutes')
);
create index if not exists sugar_ai_reservations_key_idx on public.sugar_ai_reservations(key_id);
alter table public.sugar_ai_quota enable row level security;
alter table public.sugar_ai_reservations enable row level security;
revoke all on public.sugar_ai_quota, public.sugar_ai_reservations from anon, authenticated;

create or replace function public.sugar_ai_quota_status(p_key text)
returns jsonb language sql security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'short', jsonb_build_object('remaining', greatest(0,50000-short_used-short_reserved),
      'resetAt', extract(epoch from (short_start+interval '5 hours'))*1000),
    'week', jsonb_build_object('remaining', greatest(0,300000-week_used-week_reserved),
      'resetAt', extract(epoch from (week_start+interval '7 days'))*1000),
    'estimated', short_estimated or week_estimated)
  from public.sugar_ai_quota where key_id=p_key;
$$;

create or replace function public.sugar_ai_quota_reserve(p_key text, p_tokens bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q public.sugar_ai_quota%rowtype;
  expired public.sugar_ai_reservations%rowtype;
  reservation uuid;
begin
  if p_tokens < 1 then raise exception 'Invalid reservation'; end if;
  insert into public.sugar_ai_quota(key_id) values(p_key) on conflict do nothing;
  select * into q from public.sugar_ai_quota where key_id=p_key for update;
  -- A crashed function must not hold quota forever. Unknown usage is charged
  -- conservatively, rather than refunded, so crashes cannot bypass the cap.
  for expired in select * from public.sugar_ai_reservations where key_id=p_key and expires_at<now() loop
    if expired.short_start=q.short_start then
      q.short_reserved:=greatest(0,q.short_reserved-expired.tokens);
      q.short_used:=q.short_used+expired.tokens; q.short_estimated:=true;
    end if;
    if expired.week_start=q.week_start then
      q.week_reserved:=greatest(0,q.week_reserved-expired.tokens);
      q.week_used:=q.week_used+expired.tokens; q.week_estimated:=true;
    end if;
    delete from public.sugar_ai_reservations where id=expired.id;
  end loop;
  if now()>=q.short_start+interval '5 hours' then
    q.short_start:=now(); q.short_used:=0; q.short_reserved:=0; q.short_estimated:=false;
  end if;
  if now()>=q.week_start+interval '7 days' then
    q.week_start:=now(); q.week_used:=0; q.week_reserved:=0; q.week_estimated:=false;
  end if;
  if q.short_used+q.short_reserved+p_tokens<=50000 and q.week_used+q.week_reserved+p_tokens<=300000 then
    insert into public.sugar_ai_reservations(key_id,tokens,short_start,week_start)
      values(p_key,p_tokens,q.short_start,q.week_start) returning id into reservation;
    q.short_reserved:=q.short_reserved+p_tokens; q.week_reserved:=q.week_reserved+p_tokens;
  end if;
  update public.sugar_ai_quota set short_start=q.short_start,week_start=q.week_start,
    short_used=q.short_used,week_used=q.week_used,short_reserved=q.short_reserved,
    week_reserved=q.week_reserved,short_estimated=q.short_estimated,week_estimated=q.week_estimated
    where key_id=p_key;
  return jsonb_build_object('allowed',reservation is not null,'reservation',reservation,
    'quota',public.sugar_ai_quota_status(p_key));
end;
$$;

create or replace function public.sugar_ai_quota_finish(p_key text,p_reservation uuid,p_actual bigint,p_estimated boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare q public.sugar_ai_quota%rowtype; r public.sugar_ai_reservations%rowtype;
begin
  select * into q from public.sugar_ai_quota where key_id=p_key for update;
  select * into r from public.sugar_ai_reservations where id=p_reservation and key_id=p_key;
  if not found then return public.sugar_ai_quota_status(p_key); end if;
  if r.short_start=q.short_start then
    q.short_reserved:=greatest(0,q.short_reserved-r.tokens);
    q.short_used:=q.short_used+greatest(0,p_actual);
    q.short_estimated:=q.short_estimated or p_estimated;
  end if;
  if r.week_start=q.week_start then
    q.week_reserved:=greatest(0,q.week_reserved-r.tokens);
    q.week_used:=q.week_used+greatest(0,p_actual);
    q.week_estimated:=q.week_estimated or p_estimated;
  end if;
  update public.sugar_ai_quota set short_used=q.short_used,week_used=q.week_used,
    short_reserved=q.short_reserved,week_reserved=q.week_reserved,
    short_estimated=q.short_estimated,week_estimated=q.week_estimated where key_id=p_key;
  delete from public.sugar_ai_reservations where id=p_reservation;
  return public.sugar_ai_quota_status(p_key);
end;
$$;
revoke all on function public.sugar_ai_quota_status(text) from public, anon, authenticated;
revoke all on function public.sugar_ai_quota_reserve(text,bigint) from public, anon, authenticated;
revoke all on function public.sugar_ai_quota_finish(text,uuid,bigint,boolean) from public, anon, authenticated;
grant execute on function public.sugar_ai_quota_status(text) to service_role;
grant execute on function public.sugar_ai_quota_reserve(text,bigint) to service_role;
grant execute on function public.sugar_ai_quota_finish(text,uuid,bigint,boolean) to service_role;
