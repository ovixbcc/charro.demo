/* The Daily.co engine of the on-site classroom. An "engine" is the video company behind the classroom page; the rest of the
   site only ever talks to server/video.js, so another engine (see video-zoom.js) can take this one's place without touching
   anything else. Every engine has the same three things:
     name                          its short name, sent to the classroom page so it loads the right player
     enabled()                     true once its key is in Vercel
     open(room, who, host, exp, roomExp, opt)  -> { url, token }   a private room for one class and a pass for one person
   The key never leaves the server. */
const TF = require('../api/_fetch');
const enc = encodeURIComponent;
const API = 'https://api.daily.co/v1';
const ev = n => String(process.env[n] || '').trim().replace(/^["']|["']$/g, '').trim();
const fail = (status, code, extra) => Object.assign(new Error(code), { status, code, extra });
const enabled = () => !!ev('DAILY_API_KEY');

const daily = async (method, path, body) => {
  let r; try {
    r = await TF.timedFetch(API + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + ev('DAILY_API_KEY') }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  } catch (e) { throw fail(502, 'ROOM_FAILED'); }
  let j = null; try { j = await r.json(); } catch (e) { /* no body */ }
  if (r.status === 401 || r.status === 403) { console.error('daily key refused', r.status); throw fail(502, 'KEY_REFUSED'); }
  return { ok: r.ok, status: r.status, j };
};
/* the private room of one class: made the first time somebody enters, found again after that */
const roomFor = async (name, exp) => {
  const props = { exp, eject_at_room_exp: true, enable_chat: true, enable_screenshare: true, enable_prejoin_ui: true, enable_people_ui: true, enable_hand_raising: true, enable_network_ui: true };
  const got = await daily('GET', '/rooms/' + enc(name));
  if (got.ok && got.j && got.j.url) {
    /* the class was moved or made longer after the room was made */
    const have = Number(got.j.config && got.j.config.exp) || 0;
    if (have !== exp) { const u = await daily('POST', '/rooms/' + enc(name), { properties: { exp } }); if (!u.ok) throw fail(502, 'ROOM_FAILED'); }
    return got.j.url;
  }
  const made = await daily('POST', '/rooms', { name, privacy: 'private', properties: props });
  if (made.ok && made.j && made.j.url) return made.j.url;
  const again = await daily('GET', '/rooms/' + enc(name));      /* two people entered at the same moment: the other one made it */
  if (again.ok && again.j && again.j.url) return again.j.url;
  console.error('daily room failed', made.status, made.j && made.j.info);
  throw fail(502, 'ROOM_FAILED');
};
const pass = async (room, who, host, exp, opt) => {
  const quiet = opt && opt.quiet ? { start_video_off: true, start_audio_off: true } : {};   /* an audience member starts with camera and microphone off */
  const t = await daily('POST', '/meeting-tokens', { properties: Object.assign({ room_name: room, is_owner: !!host, user_name: String(who.name || who.user.name || 'Guest').slice(0, 60), user_id: String(who.user.id).slice(0, 36), exp, eject_at_token_exp: true }, quiet) });
  if (!t.ok || !t.j || !t.j.token) { console.error('daily token failed', t.status, t.j && t.j.info); throw fail(502, 'ROOM_FAILED'); }
  return t.j.token;
};

const open = async (room, who, host, exp, roomExp, opt) => { const url = await roomFor(room, roomExp || exp); return { url, token: await pass(room, who, host, exp, opt) }; };
module.exports = { name: 'daily', label: 'Daily.co', enabled, open };
