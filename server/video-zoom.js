/* The Zoom platform: one COMPANY Zoom account makes a meeting for each class. "Start class" / "Join class" goes through
   /classroom (which checks who may enter and when) and then on to Zoom. Nothing is made until somebody enters.
   Keys (Vercel environment variables, never in the code), from a "Server-to-Server OAuth" app in the Zoom App Marketplace:
     ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET
     ZOOM_HOST_EMAIL   the Zoom user of the company account who owns the meetings
   Scopes the app needs: meeting:write:meeting:admin and meeting:read:meeting:admin.
   The mentor of the class gets the meeting's host link; everybody else gets the join link.
   A meeting is remembered in admin_records collection 'zoom_meetings', id = the room name of the class. */
const SB = require('../api/_sb');
const TF = require('../api/_fetch');
const enc = encodeURIComponent;
const API = 'https://api.zoom.us/v2';
const COL = 'zoom_meetings';
const ev = n => String(process.env[n] || '').trim().replace(/^["']|["']$/g, '').trim();
const fail = (status, code, extra) => Object.assign(new Error(code), { status, code, extra });
const enabled = () => !!(ev('ZOOM_ACCOUNT_ID') && ev('ZOOM_CLIENT_ID') && ev('ZOOM_CLIENT_SECRET') && ev('ZOOM_HOST_EMAIL'));

let TOKEN = { v: '', until: 0, for: '' };
const token = async () => {
  const id = ev('ZOOM_CLIENT_ID') + '|' + ev('ZOOM_ACCOUNT_ID');
  if (TOKEN.v && TOKEN.for === id && Date.now() < TOKEN.until) return TOKEN.v;
  const basic = Buffer.from(ev('ZOOM_CLIENT_ID') + ':' + ev('ZOOM_CLIENT_SECRET')).toString('base64');
  let r; try { r = await TF.timedFetch('https://zoom.us/oauth/token?grant_type=account_credentials&account_id=' + enc(ev('ZOOM_ACCOUNT_ID')), { method: 'POST', headers: { Authorization: 'Basic ' + basic } }); }
  catch (e) { throw fail(502, 'ROOM_FAILED'); }
  let j = null; try { j = await r.json(); } catch (e) { /* no body */ }
  if (!r.ok || !j || !j.access_token) { console.error('zoom key refused', r.status); throw fail(502, 'ZOOM_KEY_REFUSED'); }
  TOKEN = { v: j.access_token, for: id, until: Date.now() + Math.max(60, (Number(j.expires_in) || 3600) - 120) * 1000 };
  return TOKEN.v;
};
const zoom = async (method, path, body) => {
  const tk = await token();
  let r; try { r = await TF.timedFetch(API + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + tk }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { throw fail(502, 'ROOM_FAILED'); }
  let j = null; try { j = await r.json(); } catch (e) { /* no body */ }
  return { ok: r.ok, status: r.status, j };
};

const rowKey = id => 'admin_records?collection=eq.' + COL + '&id=eq.' + enc(id);
const saved = async room => {
  const r = await SB.rest(rowKey(room) + '&deleted_at=is.null&select=data&limit=1');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r[0] && r[0].data && r[0].data.join ? r[0].data : null;
};
/* the meeting of one class: made the first time somebody enters, found again after that */
const meetingFor = async (room, opt) => {
  const have = await saved(room); if (have) return have;
  const made = await zoom('POST', '/users/' + enc(ev('ZOOM_HOST_EMAIL')) + '/meetings', {
    topic: String(opt.topic || 'Class').slice(0, 200), type: 2, start_time: new Date(opt.start || Date.now()).toISOString().slice(0, 19) + 'Z', duration: opt.minutes || 60, timezone: 'Asia/Dhaka',
    settings: { join_before_host: true, waiting_room: false, mute_upon_entry: true, approval_type: 2 },
  });
  if (!made.ok || !made.j || !/^https:\/\//.test(made.j.join_url || '')) { console.error('zoom meeting failed', made.status, made.j && made.j.message); throw fail(502, 'ROOM_FAILED'); }
  const data = { mid: String(made.j.id), join: made.j.join_url, at: new Date().toISOString() };
  const w = await SB.write('POST', 'admin_records', { collection: COL, id: room, data });
  if (w && w.ok) return data;
  const first = await saved(room);        /* two people entered at the same moment: the other one's meeting is used */
  if (first) return first;
  throw fail(503, 'DB_ERROR');
};
/* opt: { topic, start (ms), minutes, mentor (true for the mentor of this class) } -> { redirect } */
const open = async (room, who, host, exp, roomExp, opt) => {
  const o = opt || {}, m = await meetingFor(room, o);
  if (o.mentor) {
    /* a fresh host link each time: the one given at creation goes stale */
    try { const g = await zoom('GET', '/meetings/' + enc(m.mid)); if (g.ok && g.j && /^https:\/\//.test(g.j.start_url || '')) return { redirect: g.j.start_url }; } catch (e) { /* the join link still works */ }
  }
  return { redirect: m.join };
};
module.exports = { name: 'zoom', label: 'Zoom', enabled, open };
