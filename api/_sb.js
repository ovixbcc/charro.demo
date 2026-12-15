/* Supabase সার্ভার-সাইড হেল্পার (REST). SUPABASE_SERVICE_ROLE_KEY শুধু Vercel Environment Variables-এ থাকে।
   কী না থাকলে চুপচাপ বাদ যায়, যাতে পেমেন্ট ফ্লো না ভাঙে। */
const TF = require('./_fetch');
const ev = n => String(process.env[n] || '').trim().replace(/^["']|["']$/g, '').trim();
const skey = () => ev('SUPABASE_SERVICE_ROLE_KEY') || ev('SUPABASE_SERVICE_KEY');
const on = () => !!(ev('SUPABASE_URL') && skey());
const call = async (method, path, body, prefer) => {
  if (!on()) return null;
  try {
    const r = await TF.timedFetch(ev('SUPABASE_URL').replace(/\/$/, '') + '/rest/v1/' + path, { method, headers: { apikey: skey(), Authorization: 'Bearer ' + skey(), 'Content-Type': 'application/json', Prefer: prefer || 'return=minimal' }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) console.error('Supabase', method, path, r.status, (await r.text()).slice(0, 200));
    return r.ok;
  } catch (e) { console.error('Supabase error', String(e.message || e)); return false; }
};
const EXTRA = ['kind', 'cid', 'fmt', 'plan'];
/* kind/cid/fmt/plan need the 4 new columns; if the SQL has not been applied yet, save the order without them so payments never break */
const insertOrder = async row => {
  let ok = await call('POST', 'orders', row);
  /* the attribution column may not exist yet: save the order without it rather than lose it (or the newer order columns below) */
  if (ok === false && 'attribution' in row) { row = Object.assign({}, row); delete row.attribution; ok = await call('POST', 'orders', row); }
  if (ok === false && EXTRA.some(k => k in row)) { const r2 = Object.assign({}, row); EXTRA.forEach(k => delete r2[k]); return call('POST', 'orders', r2); }
  return ok;
};
const updateOrder = (txn, patch) => call('PATCH', 'orders?txn=eq.' + encodeURIComponent(txn), Object.assign({ updated_at: new Date().toISOString() }, patch));
/* ব্রাউজারের পাঠানো access token Supabase-এ যাচাই করে আসল ব্যবহারকারী ফেরত দেয়। ব্রাউজারের পাঠানো কোনো user id বিশ্বাস করা হয় না। */
const verifyUser = async token => {
  if (!token || !ev('SUPABASE_URL')) return null;
  if (/^va1\./.test(token)) return require('./_viewas').open(token);   /* a super admin's "view as" pass (api/_viewas.js) */
  try {
    const r = await TF.timedFetch(ev('SUPABASE_URL').replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: ev('SUPABASE_ANON_KEY') || skey(), Authorization: 'Bearer ' + token } });
    if (!r.ok) return null;
    const u = await r.json();
    return u && /^[0-9a-f-]{36}$/i.test(u.id || '') ? { id: u.id, email: u.email || '', name: (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || '', avatar: (u.user_metadata && (u.user_metadata.avatar_url || u.user_metadata.picture)) || '' } : null;
  } catch (e) { return null; }
};
/* Plain insert that reports success (true/false); null when Supabase is not configured. Used by /api/forms. */
const insertRow = (table, row) => call('POST', table, row);
/* Create a one-time signed upload URL in the private bucket (browser uploads the file directly; nothing large passes through Vercel). */
const signUpload = async (bucket, path) => {
  if (!on()) return null;
  try {
    const base = ev('SUPABASE_URL').replace(/\/$/, '');
    const r = await TF.timedFetch(base + '/storage/v1/object/upload/sign/' + bucket + '/' + path, { method: 'POST', headers: { apikey: skey(), Authorization: 'Bearer ' + skey(), 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) { console.error('Supabase sign', r.status, (await r.text()).slice(0, 200)); return null; }
    const j = await r.json(); if (!j || !j.url) return null;
    return base + '/storage/v1' + (j.url.startsWith('/') ? j.url : '/' + j.url);
  } catch (e) { console.error('Supabase sign error', String(e.message || e)); return null; }
};
/* Put a file into a private bucket, replacing the one already at that path (service key). true on success. */
const putObject = async (bucket, path, buf, type) => {
  if (!on()) return null;
  try {
    const base = ev('SUPABASE_URL').replace(/\/$/, '');
    const r = await TF.timedFetch(base + '/storage/v1/object/' + bucket + '/' + path, { method: 'POST', headers: { apikey: skey(), Authorization: 'Bearer ' + skey(), 'Content-Type': type || 'application/octet-stream', 'x-upsert': 'true', 'Cache-Control': 'max-age=60' }, body: buf }, 10000);
    if (!r.ok) { console.error('Supabase put', r.status, (await r.text()).slice(0, 200)); return false; }
    return true;
  } catch (e) { console.error('Supabase put error', String(e.message || e)); return false; }
};
/* GET helper (service key): returns parsed JSON, or null when not configured / on error. */
const rest = async path => {
  if (!on()) return null;
  try {
    const r = await TF.timedFetch(ev('SUPABASE_URL').replace(/\/$/, '') + '/rest/v1/' + path, { headers: { apikey: skey(), Authorization: 'Bearer ' + skey() } });
    if (!r.ok) { console.error('Supabase GET', path, r.status, (await r.text()).slice(0, 200)); return null; }
    return await r.json();
  } catch (e) { console.error('Supabase GET error', String(e.message || e)); return null; }
};
/* One page of rows plus the exact total (Prefer: count=exact + Range). -> { rows, total } or null on error. */
const restPage = async (path, from, to) => {
  if (!on()) return null;
  try {
    const r = await TF.timedFetch(ev('SUPABASE_URL').replace(/\/$/, '') + '/rest/v1/' + path, { headers: { apikey: skey(), Authorization: 'Bearer ' + skey(), Prefer: 'count=exact', 'Range-Unit': 'items', Range: from + '-' + to } });
    if (!r.ok && r.status !== 206) { console.error('Supabase page', path, r.status, (await r.text()).slice(0, 200)); return null; }
    const m = /\/(\d+|\*)$/.exec(r.headers.get('content-range') || '');
    const rows = await r.json();
    return { rows, total: m && m[1] !== '*' ? Number(m[1]) : rows.length };
  } catch (e) { console.error('Supabase page error', String(e.message || e)); return null; }
};
/* Short-lived download link for a private storage object (service key stays on the server). */
const signDownload = async (bucket, path, secs) => {
  if (!on()) return null;
  try {
    const base = ev('SUPABASE_URL').replace(/\/$/, '');
    const r = await TF.timedFetch(base + '/storage/v1/object/sign/' + bucket + '/' + path, { method: 'POST', headers: { apikey: skey(), Authorization: 'Bearer ' + skey(), 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: secs || 60 }) });
    if (!r.ok) { console.error('Supabase sign download', r.status, (await r.text()).slice(0, 200)); return null; }
    const j = await r.json(); const u = j && (j.signedURL || j.signedUrl); if (!u) return null;
    return base + '/storage/v1' + (u.startsWith('/') ? u : '/' + u);
  } catch (e) { console.error('Supabase sign download error', String(e.message || e)); return null; }
};
/* Update rows (service key). true / false / null (not configured). */
const patchRows = (path, patch) => call('PATCH', path, patch);
/* Insert/update that reports what happened and returns the written rows (used for version checks). -> { ok, status, rows } */
const write = async (method, path, body) => {
  if (!on()) return { ok: false, status: 0, rows: [] };
  try {
    const r = await TF.timedFetch(ev('SUPABASE_URL').replace(/\/$/, '') + '/rest/v1/' + path, { method, headers: { apikey: skey(), Authorization: 'Bearer ' + skey(), 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(body) });
    if (!r.ok) { console.error('Supabase', method, path, r.status, (await r.text()).slice(0, 200)); return { ok: false, status: r.status, rows: [] }; }
    const rows = await r.json();
    return { ok: true, status: r.status, rows: Array.isArray(rows) ? rows : [] };
  } catch (e) { console.error('Supabase write error', String(e.message || e)); return { ok: false, status: 0, rows: [] }; }
};
module.exports = { putObject, write, patchRows, rest, restPage, signDownload, on, insertOrder, updateOrder, verifyUser, insertRow, signUpload, ev };
