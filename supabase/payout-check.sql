-- Payout check (read-only): which teachers have been paid MORE than they earned from course sales?
-- Same rule as the site: earned = (successful gateway sales + confirmed manual payments) x (100 - company share) %.
-- Company share: the teacher's own rate (Teachers CRM) -> the rate in Settings -> 35 %.
-- Referral cash-outs are left out. Cancelled (voided) payouts are left out. Run in the Supabase SQL editor; it changes nothing.
-- (Small refunds recorded in orders.refunded_amount are not subtracted here; the site does subtract them, so treat the
--  result as "at least this much", and open the teacher in the admin Payouts page for the exact figure.)
with def as (select coalesce((select (data->>'share')::numeric from admin_records where collection='settings' and id='general' and deleted_at is null), 35) as pct),
own as (select id, (data->>'share')::numeric as pct from admin_records where collection='teacher_flags' and deleted_at is null and data->>'share' ~ '^[0-9.]+$'),
c as (select id as cid, data->>'teacher' as tid from admin_records where collection='courses' and deleted_at is null),
gw as (select c.tid, sum(o.amount) as amt from orders o join c on c.cid = o.cid where o.status = 'SUCCESS' and coalesce(o.sandbox, false) = false group by c.tid),
mn as (select c.tid, sum((m.data->>'amount')::numeric) as amt from admin_records m join c on c.cid = m.data->>'cid' where m.collection='manual_payments' and m.deleted_at is null and m.data->>'status' = 'confirmed' group by c.tid),
refreq as (select id from admin_records where collection='payout_requests' and deleted_at is null and data->>'note' like '[REF]%'),
paid as (select p.data->>'tid' as tid, sum((p.data->>'amount')::numeric) as amt from admin_records p
         where p.collection='payouts' and p.deleted_at is null and coalesce((p.data->>'voided')::boolean, false) = false
           and coalesce(p.data->>'reqId', '') not in (select id from refreq) group by 1)
select pr.full_name as teacher, paid.tid as teacher_id,
       coalesce(gw.amt, 0) + coalesce(mn.amt, 0) as gross_sales,
       coalesce(own.pct, def.pct) as company_share_pct,
       round((coalesce(gw.amt, 0) + coalesce(mn.amt, 0)) * (100 - coalesce(own.pct, def.pct)) / 100) as earned,
       paid.amt as paid,
       paid.amt - round((coalesce(gw.amt, 0) + coalesce(mn.amt, 0)) * (100 - coalesce(own.pct, def.pct)) / 100) as paid_more_than_earned
from paid
left join gw on gw.tid = paid.tid left join mn on mn.tid = paid.tid left join own on own.id = paid.tid
left join profiles pr on pr.id::text = paid.tid cross join def
where paid.amt > round((coalesce(gw.amt, 0) + coalesce(mn.amt, 0)) * (100 - coalesce(own.pct, def.pct)) / 100)
order by paid_more_than_earned desc;
