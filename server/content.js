/* Public / panel content saved by the admin panel (table admin_records), read with the server key and served
   read-only to the website and the student & teacher panels through api/public.js. Only collections that are
   safe for everyone (or for logged-in students / teachers) to see are read here, and only their safe fields.
   Nothing in this file ever writes. Secrets never live in these collections: the gateway record, for example,
   holds only the on/off switches and display names — the EPS keys and passwords stay in server env vars.

   This file grows one collection at a time as each public surface is connected. Right now it serves:
   - site   : the website settings (brand, top bar, nav, texts, slides), assembled in the browser. */
const SB = require('../api/_sb');
const fail = (status, code) => Object.assign(new Error(code), { status, code });

/* every saved (not deleted, not tombstoned) record of one collection -> array of its data objects.
   null from the database is an error, never silently an empty list. */
const records = async name => {
  const out = [];
  for (let from = 0; from < 5000; from += 1000) {
    const r = await SB.restPage('admin_records?collection=eq.' + name + '&deleted_at=is.null&select=id,data&order=created_at.asc', from, from + 999);
    if (!r) throw fail(503, 'DB_ERROR');
    r.rows.forEach(x => { if (x && x.data && typeof x.data === 'object' && !x.data.removed) out.push(x.data); });
    if (r.rows.length < 1000) break;
  }
  return out;
};

/* the website settings as the admin saved them: one record per part (brand, bar, nav, texts, slide_*).
   Served raw; js/site-config.js assembles them into the shape the site reads. No secrets here. */
/* the Cadet page record: a saved picture is served as a real image (/api/public?thumb=site.cadet) instead of being sent inside every page */
const cadetPublic = d => {
  if (!d || typeof d !== 'object' || d.id !== 'cadet') return d;
  const img = typeof d.img === 'string' ? d.img : '';
  return Object.assign({}, d, { img: /^data:image\//.test(img) ? '/api/public?thumb=site.cadet&v=' + require('./catalog').picHash(img) : img });
};
const site = async () => (await records('site')).map(cadetPublic);
/* just the Cadet page record, or null (also when the database cannot be read: the page then shows its built-in text) */
const cadetPart = async () => {
  try {
    const r = await SB.rest('admin_records?collection=eq.site&deleted_at=is.null&data->>id=eq.cadet&select=data&limit=1');
    const d = Array.isArray(r) && r[0] && r[0].data;
    return d && !d.removed ? cadetPublic(d) : null;
  } catch (e) { return null; }
};
const holidays = () => records('holidays');

/* the blog posts the admin has published (and only those), with only the fields the website shows */
const blogs = async () => (await records('blog_posts')).filter(p => p && p.status === 'published' && p.title).map(p => ({ id: p.id, date: p.date || '', title: p.title, topic: p.topic || '', cat: p.cat || 'other', cover: p.cover || '', author: p.author || '', by: p.by || 'a', tid: p.by === 't' && typeof p.uid === 'string' ? p.uid : '', blocks: Array.isArray(p.blocks) ? p.blocks : [] })).reverse();

/* The newest student reviews worth showing on the home page: a real student's star rating and comment for a class
   they attended (table session_reviews), with the course and the teacher it belongs to. Only reviews that carry a
   written comment and 4 or 5 stars are shown, newest first. Nothing identifying is sent: the student appears by
   first name only, never their full name, e-mail, phone or account id. */
/* The home page's review row, under the mentors.
   Three rules, all enforced here on the server rather than in the browser:
     - an admin has approved it.  If the review_status column is not there yet (the SQL has not been run),
       nothing is shown at all — an unapproved review must never slip out;
     - it is a five-star review.  The home page is where someone decides whether to trust us, so it carries
       the best of what students actually wrote.  Every rating still shows on the teacher and course pages,
       so nothing is hidden, only ordered;
     - it is one of the newest, and one per student per course, so a single happy student cannot fill the row.
   If there are fewer than the row wants, fewer are shown; the section hides itself when there are none. */
const studentReviews = async (take, courses) => {
  const rv = await SB.rest('session_reviews?review_status=eq.approved&rating=eq.5&text=not.is.null&select=session_id,student_id,rating,text,created_at&order=created_at.desc&limit=300');
  if (!Array.isArray(rv) || !rv.length) return [];
  const withText = rv.filter(r => String(r.text || '').trim().length > 2);
  if (!withText.length) return [];
  const sids = [...new Set(withText.map(r => r.session_id))].filter(x => /^[0-9a-f-]{36}$/i.test(x || '')).slice(0, 120);
  if (!sids.length) return [];
  const ss = await SB.rest('class_sessions?id=in.(' + sids.join(',') + ')&select=id,course_id');
  const byS = {}; (Array.isArray(ss) ? ss : []).forEach(x => { byS[x.id] = x.course_id; });
  const byC = {}; courses.forEach(c => { if (c && c.id) byC[c.id] = c; });
  const uids = [...new Set(withText.map(r => r.student_id))].filter(x => /^[0-9a-f-]{36}$/i.test(x || '')).slice(0, 120);
  const names = {}, pics = {};
  const googlePic = v => typeof v === 'string' && v.length <= 400 && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/[A-Za-z0-9._\-=\/~%?&+]*$/i.test(v);
  for (let i = 0; i < uids.length; i += 100) {
    const ids = uids.slice(i, i + 100).join(',');
    const pr = await SB.rest('profiles?id=in.(' + ids + ')&select=id,full_name,avatar_url');
    (Array.isArray(pr) ? pr : []).forEach(x => { names[x.id] = String(x.full_name || '').trim().split(/\s+/)[0] || ''; if (googlePic(x.avatar_url)) pics[x.id] = x.avatar_url; });   /* first name only; the Google photo is the default picture */
    /* a student who uploaded a picture of their own: only the ids come back */
    const up = await SB.rest('profiles?id=in.(' + ids + ')&avatar=not.is.null&select=id');
    (Array.isArray(up) ? up : []).forEach(x => { pics[x.id] = '/api/public?avatar=' + x.id; });
  }
  const out = [], seen = new Set();
  for (const r of withText) {
    const cid = byS[r.session_id], c = cid ? byC[cid] : null;
    if (!c || c.state === 'off') continue;
    if (seen.has(r.student_id + '|' + cid)) continue;   /* one review per student per course on the home page */
    seen.add(r.student_id + '|' + cid);
    out.push({ rating: 5, text: String(r.text).trim().slice(0, 400), name: names[r.student_id] || '', photo: pics[r.student_id] || '', course: cid, teacher: c.teacher || '', date: String(r.created_at || '').slice(0, 10) });
    if (out.length >= take) break;
  }
  return out;
};

/* Reviews the admin has typed in (admin panel → Reviews → Add review): real words of a student or guardian collected outside
   the site. All star ratings are sent (the home page itself shows five stars only). They never change a course's or a
   mentor's star average, which comes from class reviews alone. */
const adminReviews = async courses => {
  const off = new Set(courses.filter(c => c && c.state === 'off').map(c => c.id));
  const txt = v => String((v && (v.bn || v.en)) || '').trim();
  const pic = x => /^data:image\//.test(x.photo || '') && /^[A-Za-z0-9_-]{1,80}$/.test(String(x.id || '')) ? '/api/public?thumb=reviews.' + x.id + '&v=' + require('./catalog').picHash(x.photo) : '';
  return (await records('reviews')).filter(x => x && x.by === 'a' && x.teacher && txt(x.text) && !off.has(x.course)).reverse()
    .map(x => ({ rating: Math.min(5, Math.max(1, Math.round(+x.rating) || 0)), text: txt(x.text).slice(0, 600), name: txt(x.name), from: txt(x.from), photo: pic(x), course: x.course || '', teacher: x.teacher, date: String(x.date || '').slice(0, 10) }));
};
const publicReviews = async (limit) => {
  const take = Math.min(80, Math.max(1, limit || 60)), courses = await records('courses');
  const [own, students] = await Promise.all([adminReviews(courses), studentReviews(take, courses)]);
  return own.concat(students).sort((a, b) => b.date.localeCompare(a.date)).slice(0, take);
};

/* everything the public endpoint serves in one shot (cached briefly upstream) */
const publicContent = async () => {
  const [siteRows, holRows] = await Promise.all([site(), holidays()]);
  return { site: siteRows, holidays: holRows };
};

/* a short-lived signed URL for an approved teacher's onboarding photo (private "form-files" bucket).
   Served through GET /api/public?tphoto=<user id> as a redirect, so the public catalog can show the photo. */
const UUID = /^[0-9a-fA-F-]{36}$/;
const teacherPhotoUrl = async tid => {
  if (!UUID.test(String(tid || ''))) return null;
  const r = await SB.rest('teacher_applications?user_id=eq.' + tid + '&review_status=eq.approved&select=files&order=created_at.desc&limit=1');
  const a = r && r[0]; if (!a || !Array.isArray(a.files)) return null;
  const ph = a.files.find(f => f && f.key === 'photo' && f.path); if (!ph) return null;
  return await SB.signDownload('form-files', ph.path, 600);
};

module.exports = { cadetPart, blogs, publicReviews, publicContent, records, teacherPhotoUrl, fail };
