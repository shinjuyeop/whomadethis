-- A shared database counter works across Vercel instances and all three proxies.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.naver_api_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  minute_start timestamptz not null,
  minute_count integer not null,
  day_start timestamptz not null,
  day_count integer not null
);
alter table private.naver_api_usage enable row level security;
revoke all on private.naver_api_usage from public, anon, authenticated;

create function public.consume_naver_api_quota()
returns table (allowed boolean, retry_after integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_now timestamptz := statement_timestamp();
  v_minute timestamptz := date_trunc('minute', v_now);
  v_day timestamptz := date_trunc('day', v_now at time zone 'UTC') at time zone 'UTC';
  v_usage private.naver_api_usage%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication is required' using errcode = '42501';
  end if;
  insert into private.naver_api_usage values (v_uid, v_minute, 1, v_day, 1)
  on conflict (user_id) do update set
    minute_start = v_minute,
    minute_count = case when naver_api_usage.minute_start = v_minute
      then least(naver_api_usage.minute_count + 1, 61) else 1 end,
    day_start = v_day,
    day_count = case when naver_api_usage.day_start = v_day
      then least(naver_api_usage.day_count + 1, 1001) else 1 end
  returning * into v_usage;
  allowed := v_usage.minute_count <= 60 and v_usage.day_count <= 1000;
  retry_after := case
    when v_usage.day_count > 1000 then greatest(1, ceil(extract(epoch from v_day + interval '1 day' - v_now))::integer)
    when v_usage.minute_count > 60 then greatest(1, ceil(extract(epoch from v_minute + interval '1 minute' - v_now))::integer)
    else 0 end;
  return next;
end;
$$;
revoke all on function public.consume_naver_api_quota() from public, anon;
grant execute on function public.consume_naver_api_quota() to authenticated;
