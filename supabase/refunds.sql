-- Refunds: an admin can mark a paid order as REFUNDED with a reason, a reference ID and a note.
-- A refunded order no longer counts as revenue, a seat, an enrollment or a teacher's earning
-- (all of those only read orders whose status is SUCCESS).
-- Run once on STAGING, then once on LIVE. Safe to run again.
alter table public.orders add column if not exists refunded_amount numeric(12,2) not null default 0;
alter table public.orders add column if not exists refunded_at timestamptz;
alter table public.orders add column if not exists refund_reason text;
alter table public.orders add column if not exists refund_ref text;
alter table public.orders add column if not exists refund_note text;
alter table public.orders add column if not exists refunded_by uuid;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('PENDING','SUCCESS','FAILED','CANCEL','UNKNOWN','REFUNDED'));
