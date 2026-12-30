/* Class settings: WHERE a class happens, decided in one place.
   The super admin picks one of three platforms for EVERY class type (1-to-1, group, and each type added later) and for
   webinars, on the "Class settings" page (collection video_settings, row main):
     'daily' = the ছাত্র.com classroom inside this website (Daily.co),
     'zoom'  = a meeting made from the company's Zoom account; "Join class" opens Zoom,
     'link'  = the mentor's own link (Google Meet / Zoom), the way it always worked.
   For 'daily' and 'zoom' the button leads to /classroom, which checks who may enter and when (server/classroom.js), so
   mentors and students press the same "Start class" / "Join class" button whatever is chosen.
   One course can be told to differ (course data "video": 'room' | 'link').
   Nothing is rewritten in class_sessions: a mentor's saved link stays saved, and the answer is worked out when the classes
   are listed. So the admin can switch at any time and nothing is lost. */
const SB = require('../api/_sb');
const SEC = require('./sections');
const ENGINES = { daily: require('./video-daily'), zoom: require('./video-zoom') };
const enc = encodeURIComponent;
const fail = (status, code, extra) => Object.assign(new Error(code), { status, code, extra });
const SET = 'video_settings';
const DEF = { types: { one: 'link', group: 'daily' }, webinar: 'daily' };
const CHOICES = ['daily', 'zoom', 'link'];
const MODES = ['room', 'link'];          /* one course's own choice */
const TID = /^[A-Za-z0-9_-]{1,40}$/;     /* a class type id */
const BUILTIN = [{ id: 'one', bn: '১-টু-১', en: '1-to-1', seats: 1 }, { id: 'group', bn: 'গ্রুপ অফ ৭', en: 'Group of 7', seats: 7 }];
const key = 'admin_records?collection=eq.' + SET + '&id=eq.main';

/* the saved row -> { types: { <class type id>: choice }, webinar: choice }. The earlier shape
   ({ one, group, webinar: 'room'|'link', engine }) is still understood. */
const clean = d => {
  d = d || {};
  const read = v => v === 'room' ? (d.engine === 'zoom' ? 'zoom' : 'daily') : (CHOICES.includes(v) ? v : '');
  const src = d.types && typeof d.types === 'object' ? d.types : { one: d.one, group: d.group };
  const types = {};
  Object.keys(src).forEach(k => { const v = read(src[k]); if (TID.test(k) && v) types[k] = v; });
  if (!types.one) types.one = DEF.types.one;
  if (!types.group) types.group = DEF.types.group;
  return { types, webinar: read(d.webinar) || DEF.webinar };
};
/* never throws: when the settings cannot be read the defaults apply, and a class is never lost over it */
const settings = async () => {
  let r = null; try { r = await SB.rest(key + '&deleted_at=is.null&select=data&limit=1'); } catch (e) { r = null; }
  return clean(Array.isArray(r) && r[0] ? r[0].data : null);
};
/* is this choice usable right now? (the mentor's own link always is) */
const on = c => c === 'link' || (Object.prototype.hasOwnProperty.call(ENGINES, c) && ENGINES[c].enabled());
const saveSettings = async (raw, by) => {
  const b = raw || {}, t = b.types;
  if (!t || typeof t !== 'object' || !t.one || !t.group || Object.keys(t).length > 50) throw fail(400, 'BAD_MODE');
  if (Object.keys(t).some(k => !TID.test(k) || !CHOICES.includes(t[k])) || !CHOICES.includes(b.webinar)) throw fail(400, 'BAD_MODE');
  /* a platform that is not connected cannot be newly picked: every class of that type would fail */
  const old = await settings();
  if (Object.keys(t).some(k => t[k] !== old.types[k] && !on(t[k])) || (b.webinar !== old.webinar && !on(b.webinar))) throw fail(400, 'ENGINE_OFF');
  const d = clean(b), stamp = { updated_by: by || null, updated_at: new Date().toISOString() };
  const cur = await SB.rest(key + '&select=version&limit=1');
  if (cur === null) throw fail(503, 'DB_ERROR');
  const w = cur.length
    ? await SB.write('PATCH', key, Object.assign({ data: d, deleted_at: null, version: (cur[0].version || 0) + 1 }, stamp))
    : await SB.write('POST', 'admin_records', Object.assign({ collection: SET, id: 'main', data: d }, stamp));
  if (!w || !w.ok) throw fail(503, 'DB_ERROR');
  return d;
};
/* every class type, with the ones the admin added, and the choice that applies to each now */
const typeList = async pol => {
  let r = null; try { r = await SB.rest('admin_records?collection=eq.course_types&deleted_at=is.null&select=id,data&limit=200'); } catch (e) { r = null; }
  const m = new Map(BUILTIN.map(x => [x.id, x]));
  (Array.isArray(r) ? r : []).forEach(x => { const d = x.data || {}; if (d.id && TID.test(d.id) && !d.removed) m.set(d.id, Object.assign({}, m.get(d.id) || {}, d)); });
  return [...m.values()].map(x => ({ id: x.id, bn: String(x.bn || x.en || x.id), en: String(x.en || x.bn || x.id), seats: Number(x.seats) || 0,
    choice: pol.types[x.id] || pol.types[Number(x.seats) === 1 ? 'one' : 'group'] }));
};

const engineOf = name => ENGINES[name] || ENGINES.daily;
/* is any platform of our own connected? */
const ready = () => Object.keys(ENGINES).some(k => ENGINES[k].enabled());
const engines = () => Object.keys(ENGINES).map(k => ({ id: k, label: ENGINES[k].label, on: ENGINES[k].enabled() }));

const isOne = c => SEC.capacity(c) === 1;
const typeOf = c => String((c && Array.isArray(c.formats) && c.formats[0]) || '');
/* 'daily', 'zoom' or 'link' for one course. A course's own choice wins; otherwise its class type decides.
   A platform that is not connected falls back to the mentor's link. */
const choiceOf = (c, pol) => {
  const p = pol || DEF, own = c && c.video;
  const ch = own === 'link' ? 'link' : own === 'room' ? 'daily' : (p.types[typeOf(c)] || p.types[isOne(c) ? 'one' : 'group']);
  return on(ch) ? ch : 'link';
};
/* 'room' = through this site's /classroom page (Daily.co or Zoom), 'link' = the mentor's own link */
const modeOf = (c, pol) => choiceOf(c, pol) === 'link' ? 'link' : 'room';
/* which platform opens a course's class on /classroom (a saved classroom link on a 'link' course means Daily.co) */
const engineFor = (c, pol) => { const ch = choiceOf(c, pol); return engineOf(ch === 'link' ? (on('daily') ? 'daily' : 'zoom') : ch); };
/* with no settings in hand (pol missing) a webinar stays on its own link */
const webinarChoice = pol => (pol && on(pol.webinar)) ? pol.webinar : 'link';
const webinarMode = pol => webinarChoice(pol) === 'link' ? 'link' : 'room';
/* the address people are e-mailed: the live site, or the staging site on a preview deployment */
const origin = () => String(process.env.VERCEL_ENV || '').trim() === 'production' ? 'https://www.chaatro.com' : 'https://staging.chaatro.com';
const webinarRoom = wid => origin() + '/classroom?w=' + enc(wid);

const roomPath = cid => '/classroom?c=' + enc(cid);
/* a saved link that is this site's own classroom (the earlier per-course switch saved the full address) */
const isRoomUrl = (url, cid) => { const m = /^(?:https:\/\/[^/?#]+)?\/classroom\?c=([A-Za-z0-9_-]{1,80})$/.exec(String(url || '')); return !!m && (!cid || m[1] === cid); };
/* does this class of this course run in the classroom? */
const inRoom = (row, c, pol) => isRoomUrl(row && row.join_url, row && row.course_id) || modeOf(c, pol) === 'room';
/* class rows as the people will see them: a class that runs in the classroom gets the classroom's address and source 'room';
   the saved link of every other class is left as it is. cmap: course id -> course data. Returns new rows. */
const apply = (rows, cmap, pol) => (rows || []).map(r => {
  if (!r || r.status === 'cancelled') return r;
  if (!inRoom(r, (cmap || {})[r.course_id], pol)) return r;
  return Object.assign({}, r, { join_url: roomPath(r.course_id), join_source: 'room' });
});

/* one course's own choice, set by an admin: 'room', 'link' or '' (follow the site setting) */
const setCourse = async (cid, video, by) => {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,60}$/.test(String(cid || ''))) throw fail(400, 'BAD_COURSE');
  if (video !== '' && !MODES.includes(video)) throw fail(400, 'BAD_MODE');
  const k = 'admin_records?collection=eq.courses&id=eq.' + enc(cid);
  const cur = await SB.rest(k + '&deleted_at=is.null&select=data,version&limit=1');
  if (cur === null) throw fail(503, 'DB_ERROR');
  if (!cur[0]) throw fail(404, 'NOT_FOUND');
  const data = Object.assign({}, cur[0].data || {});
  if (video) data.video = video; else delete data.video;
  const w = await SB.write('PATCH', k + '&version=eq.' + cur[0].version, { data, version: (cur[0].version || 0) + 1, updated_by: by || null, updated_at: new Date().toISOString() });
  if (!w || !w.ok) throw fail(503, 'DB_ERROR');
  if (!w.rows || !w.rows.length) throw fail(409, 'CONFLICT');   /* somebody else saved the course at the same moment */
  return { id: cid, video: video || '' };
};

module.exports = { DEF, BUILTIN, settings, saveSettings, typeList, engineOf, engineFor, on, ready, engines, isOne, typeOf, choiceOf, modeOf, webinarChoice, webinarMode, webinarRoom, origin, roomPath, isRoomUrl, inRoom, apply, setCourse, fail };
