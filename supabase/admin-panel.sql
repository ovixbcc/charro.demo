-- Chaatro admin panel storage. Additive only; safe to run more than once.
-- Creates 2 NEW tables. Does NOT change profiles, orders, the form tables or storage.
-- RLS is ON with NO policies: browsers cannot read or write. Only the website server (service role) can.

create table if not exists public.admin_records (
  collection  text not null check (collection ~ '^[a-z][a-z0-9_]{1,39}$'),      -- which menu, e.g. 'courses', 'blogs'
  id          text not null check (char_length(id) between 1 and 80),
  data        jsonb not null default '{}'::jsonb check (octet_length(data::text) <= 1500000),
  version     integer not null default 1,                                       -- stops two admins overwriting each other
  last_reason text,
  deleted_at  timestamptz,                                                      -- deleted items are only hidden, so they can be restored
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id) on delete set null,
  primary key (collection, id)
);

create table if not exists public.admin_history (
  id         bigint generated always as identity primary key,
  collection text not null,
  record_id  text not null,
  action     text not null check (action in ('create','update','delete','restore')),
  data       jsonb,
  reason     text,
  by_user    uuid references auth.users (id) on delete set null,
  at         timestamptz not null default now()
);
create index if not exists admin_history_at_idx on public.admin_history (at desc);

-- every save is written to the history automatically (the "decision log")
create or replace function public.log_admin_record() returns trigger
language plpgsql set search_path = public as $$
declare act text;
begin
  if tg_op = 'INSERT' then act := 'create';
  elsif new.deleted_at is not null and old.deleted_at is null then act := 'delete';
  elsif new.deleted_at is null and old.deleted_at is not null then act := 'restore';
  else act := 'update';
  end if;
  insert into public.admin_history (collection, record_id, action, data, reason, by_user)
  values (new.collection, new.id, act, new.data, new.last_reason, new.updated_by);
  return new;
end $$;

drop trigger if exists log_admin_record on public.admin_records;
create trigger log_admin_record after insert or update on public.admin_records
  for each row execute function public.log_admin_record();

alter table public.admin_records enable row level security;
alter table public.admin_history enable row level security;
revoke all on public.admin_records, public.admin_history from anon, authenticated;
-- only the website server may use these tables (no delete; history can never be edited)
grant select, insert, update on public.admin_records to service_role;
grant select, insert on public.admin_history to service_role;
-- (intentionally no policies)
