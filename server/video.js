/* Class video: WHERE a class happens, decided in one place.
   Two questions, both answered by the super admin on the "Class video" page (collection video_settings, row main):
     1) per kind of class (1-to-1 course, group course, webinar): 'room' = the ছাত্র.com classroom inside this website,
        or 'link' = the mentor's own link (Google Meet / Zoom), the way it always worked;
     2) which engine runs the classroom: 'daily' today, 'zoom' once video-zoom.js is built.
   Mentors and students never see the engine: the button is always "Start class" / "Join class" and the address is always
   /classroom, so changing the engine changes nothing for them.
   One course can be told to differ (course data "video": 'room' | 'link').
   Nothing is rewritten in class_sessions: a mentor's saved link stays saved, and the answer is worked out when the classes
   are listed. So the admin can switch either way at any time and nothing is lost. */
const SB = require('../api/_sb');
const SEC = require('./sections');
const ENGINES = { daily: require('./video-daily'), zoom: require('./video-zoom') };
const enc = encodeURIComponent;
const fail = (status, code, extra) => Object.assign(new Error(code), { status, code, extra });
const SET = 'video_settings';
const DEF = { one: 'link', group: 'room', webinar: 'room', engine: 'daily' };
const MODES = ['room', 'link'];
const key = 'admin_records?collection=eq.' + SET + '&id=eq.main';

const clean = d => ({
  one: MODES.includes(d && d.one) ? d.one : DEF.one,
  group: MODES.includes(d && d.group) ? d.group : DEF.group,
  webinar: MODES.includes(d && d.webinar) ? d.webinar : DEF.webinar,
  engine: Object.prototype.hasOwnProperty.call(ENGINES, d && d.engine) ? d.engine : DEF.engine,
});
/* never throws: when the settings cannot be read the defaults apply, and a class is never lost over it */
const settings = async () => {
  let r = null; try { r = await SB.rest(key + '&deleted_at=is.null&select=data&limit=1'); } catch (e) { r = null; }
  return clean(Array.isArray(r) && r[0] ? r[0].data : null);
};
const saveSettings = async (raw, by) => {
  const b = raw || {};
  for (const k of ['one', 'group', 'webinar']) if (!MODES.includes(b[k])) throw fail(400, 'BAD_MODE');
  if (!Object.prototype.hasOwnProperty.call(ENGINES, b.engine)) throw fail(400, 'BAD_ENGINE');
  if (!ENGINES[b.engine].enabled()) throw fail(400, 'ENGINE_OFF');   /* an engine with no key cannot be picked: every class would fail */
  const d = clean(b), stamp = { updated_by: by || null, updated_at: new Date().toISOString() };
  const cur = await SB.rest(key + '&select=version&limit=1');
  if (cur === null) throw fail(503, 'DB_ERROR');
  const w = cur.length
    ? await SB.write('PATCH', key, Object.assign({ data: d, deleted_at: null, version: (cur[0].version || 0) + 1 }, stamp))
    : await SB.write('POST', 'admin_records', Object.assign({ collection: SET, id: 'main', data: d }, stamp));
  if (!w || !w.ok) throw fail(503, 'DB_ERROR');
  return d;
};

const engineOf = pol => ENGINES[(pol && pol.engine) || DEF.engine] || ENGINES[DEF.engine];
/* without settings in hand: is the default engine usable at all (the key is in Vercel)? */
const ready = pol => engineOf(pol).enabled();
const engines = () => Object.keys(ENGINES).map(k => ({ id: k, label: ENGINES[k].label, on: ENGINES[k].enabled() }));

const isOne = c => SEC.capacity(c) === 1;
/* 'room' or 'link' for one course. A course's own choice wins; otherwise its kind decides. With no working engine it is always 'link'. */
const modeOf = (c, pol) => {
  if (!ready(pol)) return 'link';
  const own = c && c.video;
  if (MODES.includes(own)) return own;
  return isOne(c) ? pol.one : pol.group;
};
/* with no settings in hand (pol missing) a webinar stays on its own link */
const webinarMode = pol => (pol && ready(pol) && pol.webinar === 'room') ? 'room' : 'link';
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

module.exports = { DEF, settings, saveSettings, engineOf, ready, engines, isOne, modeOf, webinarMode, webinarRoom, origin, roomPath, isRoomUrl, inRoom, apply, setCourse, fail };
