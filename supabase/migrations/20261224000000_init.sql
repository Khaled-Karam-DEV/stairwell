-- Stairwell. Nobody writes to a table directly: every change goes through a function below, and the rules that
-- cost money are held by constraints, so a mistake in a function can't break them either.

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

create table houses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  landlord_name text not null check (length(btrim(landlord_name)) between 1 and 80)
);
create table flats (
  house_id uuid not null references houses on delete cascade,
  code text not null check (code ~ '^[1-4][AB]$'),
  tenant_name text not null check (length(btrim(tenant_name)) between 1 and 80),
  kind text not null check (kind in ('bath', 'kitchen', 'living', 'bed')),
  primary key (house_id, code)
);
create table fixers (
  house_id uuid not null references houses on delete cascade,
  code text not null check (code ~ '^[a-z]{1,30}$'),
  name text not null check (length(btrim(name)) between 1 and 80),
  trade text not null,
  does text[] not null check (does <@ array['water', 'heating', 'light', 'window']),
  price integer not null check (price between 0 and 9999999),
  primary key (house_id, code)
);
-- Who a signed-in phone belongs to.
create table members (
  user_id uuid not null references auth.users on delete cascade,
  house_id uuid not null references houses on delete cascade,
  role text not null check (role in ('landlord', 'tenant', 'fixer')),
  flat text, fixer text,
  primary key (user_id),
  foreign key (house_id, flat) references flats (house_id, code) on delete cascade,
  foreign key (house_id, fixer) references fixers (house_id, code) on delete cascade,
  check ((role = 'tenant') = (flat is not null) and (role = 'fixer') = (fixer is not null))
);
create unique index one_phone_per_flat on members (house_id, flat) where flat is not null;
create unique index one_phone_per_fixer on members (house_id, fixer) where fixer is not null;
-- Only a fingerprint of each link is kept, so reading this table opens nothing.
create table links (
  hash text primary key,
  house_id uuid not null references houses on delete cascade,
  role text not null check (role in ('landlord', 'tenant', 'fixer')),
  flat text, fixer text,
  made_at timestamptz not null default now(),
  foreign key (house_id, flat) references flats (house_id, code) on delete cascade,
  foreign key (house_id, fixer) references fixers (house_id, code) on delete cascade,
  check ((role = 'tenant') = (flat is not null) and (role = 'fixer') = (fixer is not null))
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null,
  flat text not null,
  thing text not null check (thing in ('water', 'heating', 'light', 'window')),
  note text not null default '' check (length(note) <= 300),
  made_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (id, house_id),
  foreign key (house_id, flat) references flats (house_id, code) on delete cascade
);
-- The same broken thing can't be on the list twice.
create unique index one_open_job on jobs (house_id, flat, thing) where closed_at is null;

create table visits (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null,
  house_id uuid not null,
  fixer text not null,
  at timestamptz not null,
  price integer not null check (price between 0 and 9999999),
  made_at timestamptz not null default clock_timestamp(),
  here_at timestamptz, done_at timestamptz,
  answer text check (answer in ('yes', 'no')),
  answered_at timestamptz, answered_by uuid,
  said text check (length(said) <= 300),
  paid_at timestamptz,
  foreign key (job_id, house_id) references jobs (id, house_id) on delete cascade,
  foreign key (house_id, fixer) references fixers (house_id, code),
  check (done_at is null or here_at is not null),
  check (answer is null or done_at is not null),
  check ((answer is null) = (answered_at is null) and (answer is null) = (answered_by is null)),
  -- No fix, no fee.
  constraint paid_only_when_fixed check (paid_at is null or answer is not distinct from 'yes'),
  -- A visit takes an hour, so nobody is sent to two places in the same hour.
  constraint one_place_at_a_time exclude using gist (house_id with =, fixer with =,
    tsrange(at at time zone 'UTC', (at at time zone 'UTC') + interval '1 hour') with &&) where (done_at is null)
);
-- One person on a job at a time, and nobody is in two flats at once.
create unique index one_visit_at_a_time on visits (job_id) where answer is null;
create unique index one_yes on visits (job_id) where answer = 'yes';
create unique index here_once on visits (house_id, fixer) where here_at is not null and done_at is null;
create index on visits (house_id);

-- Only the person who lives there can say it's fixed, whoever is asking and whichever way they came in.
create function tenant_answers() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.answer is not null and new.answer is distinct from old.answer then raise exception 'taken'; end if;
  if new.answer is not null and (tg_op = 'INSERT' or old.answer is null) and not exists (
    select from public.members m join public.jobs j on j.house_id = m.house_id and j.flat = m.flat
    where m.user_id = new.answered_by and j.id = new.job_id) then raise exception 'not-yours'; end if;
  if tg_op = 'UPDATE' and old.paid_at is not null and (new.paid_at, new.price) is distinct from (old.paid_at, old.price) then raise exception 'taken'; end if;
  return new;
end $$;
create trigger tenant_answers before insert or update on visits for each row execute function tenant_answers();
create function closed_by_yes() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.closed_at is not null and not exists (select from public.visits where job_id = new.id and answer = 'yes') then raise exception 'not-fixed'; end if;
  return new;
end $$;
create trigger closed_by_yes before insert or update on jobs for each row execute function closed_by_yes();

-- Who may read what. A tenant sees their own flat and nobody else's.
alter table houses enable row level security; alter table flats enable row level security; alter table fixers enable row level security;
alter table members enable row level security; alter table links enable row level security;
alter table jobs enable row level security; alter table visits enable row level security;
revoke all on all tables in schema public from anon, authenticated;
grant select on houses, flats, fixers, members, jobs, visits to authenticated;

create function me() returns members language sql stable security definer set search_path = '' as $$ select * from public.members where user_id = (select auth.uid()) $$;
create function sees(house uuid, f text, job uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from public.members m where m.user_id = (select auth.uid()) and m.house_id = house and (
    m.role = 'landlord' or (m.role = 'tenant' and m.flat = f) or
    (m.role = 'fixer' and exists (select from public.visits v where v.fixer = m.fixer and v.house_id = house and (v.job_id = job or
      (job is null and exists (select from public.jobs j where j.id = v.job_id and j.flat = f)))))))
$$;
create policy mine on members for select to authenticated using (user_id = (select auth.uid()));
create policy mine on houses for select to authenticated using (id = ((select me())).house_id);
create policy mine on fixers for select to authenticated using (house_id = ((select me())).house_id);
create policy mine on flats for select to authenticated using (sees(house_id, code, null));
create policy mine on jobs for select to authenticated using (sees(house_id, flat, id));
-- A fixer reads their own visits only, never the next person's price.
create policy mine on visits for select to authenticated using (sees(house_id, (select j.flat from jobs j where j.id = job_id), job_id)
  and (((select me())).role <> 'fixer' or fixer = ((select me())).fixer));

-- What people can do.
create function must_be(what text) returns members language plpgsql stable security definer set search_path = '' as $$
declare m public.members := public.me();
begin if m.role is distinct from what then raise exception 'not-yours'; end if; return m; end $$;

create function report(thing text, note text) returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.members := public.must_be('tenant'); made uuid;
begin
  insert into public.jobs (house_id, flat, thing, note) values (m.house_id, m.flat, report.thing, left(btrim(coalesce(report.note, '')), 300)) returning id into made;
  return made;
exception when unique_violation then raise exception 'already'; end $$;

create function send(job uuid, fixer text, at timestamptz, price integer) returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.members := public.must_be('landlord'); j public.jobs; made uuid;
begin
  select * into j from public.jobs where id = job and house_id = m.house_id for update;
  if j.id is null then raise exception 'gone'; end if;
  if j.closed_at is not null then raise exception 'taken'; end if;
  if send.at < now() then raise exception 'past'; end if;
  insert into public.visits (job_id, house_id, fixer, at, price) values (j.id, j.house_id, send.fixer, send.at, send.price) returning id into made;
  return made;
exception when unique_violation then raise exception 'taken'; when exclusion_violation then raise exception 'busy';
end $$;
-- For someone who never came, or isn't needed. Once they are in the flat it's too late.
create function cancel_visit(visit uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.members := public.must_be('landlord');
begin
  delete from public.visits where id = visit and house_id = m.house_id and here_at is null;
  if found then return; end if;
  if exists (select from public.visits where id = visit and house_id = m.house_id) then raise exception 'taken'; end if;
  raise exception 'gone';
end $$;

create function arrive(visit uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.members := public.must_be('fixer');
begin
  update public.visits set here_at = coalesce(here_at, now()) where id = visit and house_id = m.house_id and visits.fixer = m.fixer;
  if not found then raise exception 'gone'; end if;
exception when unique_violation then raise exception 'away';
end $$;
create function finish(visit uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.members := public.must_be('fixer');
begin
  update public.visits set here_at = coalesce(here_at, now()), done_at = coalesce(done_at, now()) where id = visit and house_id = m.house_id and visits.fixer = m.fixer;
  if not found then raise exception 'gone'; end if;
end $$;

create function answer(visit uuid, fixed boolean, said text) returns void language plpgsql security definer set search_path = '' as $$
declare m public.members := public.must_be('tenant'); v public.visits;
begin
  select x.* into v from public.visits x join public.jobs j on j.id = x.job_id where x.id = visit and j.house_id = m.house_id and j.flat = m.flat for update of x, j;
  if v.id is null then raise exception 'gone'; end if;
  if v.done_at is null then raise exception 'not-fixed'; end if;
  if v.answer is not null then
    if (v.answer = 'yes') = fixed then return; end if; -- the same tap, sent twice
    raise exception 'taken';
  end if;
  update public.visits x set answer = case when fixed then 'yes' else 'no' end, answered_at = now(), answered_by = m.user_id, said = nullif(left(btrim(coalesce(answer.said, '')), 300), '') where x.id = v.id;
  if fixed then update public.jobs set closed_at = now() where id = v.job_id; end if;
end $$;

create function pay(visit uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.members := public.must_be('landlord'); v public.visits;
begin
  select * into v from public.visits where id = visit and house_id = m.house_id for update;
  if v.id is null then raise exception 'gone'; end if;
  if v.answer is distinct from 'yes' then raise exception 'not-fixed'; end if;
  if v.paid_at is null then update public.visits set paid_at = now() where id = visit; end if;
end $$;

create function fingerprint(code text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(code, 'UTF8')), 'hex') $$;
-- A new link for a flat or a fixer. The phone that had the old one stops working.
-- With neither, a spare for the landlord, to keep for a lost phone. It switches nothing off until it's used.
create function make_link(for_flat text, for_fixer text) returns text language plpgsql security definer set search_path = '' as $$
declare m public.members := public.must_be('landlord'); code text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if for_flat is not null and for_fixer is not null then raise exception 'gone'; end if;
  delete from public.links l where l.house_id = m.house_id and (l.flat = for_flat or l.fixer = for_fixer or (for_flat is null and for_fixer is null and l.role = 'landlord'));
  delete from public.members x where x.house_id = m.house_id and (x.flat = for_flat or x.fixer = for_fixer);
  insert into public.links (hash, house_id, role, flat, fixer) values (public.fingerprint(code), m.house_id, case when for_flat is not null then 'tenant' when for_fixer is not null then 'fixer' else 'landlord' end, for_flat, for_fixer);
  return code;
exception when foreign_key_violation then raise exception 'gone'; end $$;
create function join_house(code text) returns void language plpgsql security definer set search_path = '' as $$
declare l public.links;
begin
  if auth.uid() is null then raise exception 'not-yours'; end if;
  -- A landlord who opens a tenant's link would hand their own house away. The link stays good for the tenant.
  if (public.me()).role = 'landlord' then raise exception 'landlord'; end if;
  delete from public.links where hash = public.fingerprint(code) returning * into l;
  if l.hash is null then raise exception 'not-yours'; end if;
  if l.role = 'landlord' then delete from public.members where house_id = l.house_id and role = 'landlord'; end if; -- the lost phone
  insert into public.members (user_id, house_id, role, flat, fixer) values (auth.uid(), l.house_id, l.role, l.flat, l.fixer)
  on conflict (user_id) do update set house_id = excluded.house_id, role = excluded.role, flat = excluded.flat, fixer = excluded.fixer;
end $$;

revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function me, sees, report, send, cancel_visit, arrive, finish, answer, pay, make_link, join_house to authenticated;
alter publication supabase_realtime add table jobs, visits;
