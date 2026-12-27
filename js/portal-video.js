/* Admin panel → Class video: where classes happen.
   One page, two questions: (1) for 1-to-1 courses, group courses and webinars — the ছাত্র.com classroom inside this website,
   or the mentor's own link (the way it always worked); (2) which video engine runs the classroom (Daily.co today, Zoom later).
   Mentors and students never see the engine, so changing it changes nothing for them.
   Server: /api/admin/video (read: super and academic; save: super only). Rules in server/video.js. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX) return;
  const PX = window.PX, UI = PX.ui;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const here = () => /^#a-video/.test(location.hash);
  const call = async (path, body) => {
    try {
      const tk = await A.token(); if (!tk) return { status: 401, j: null };
      const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tk }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
      return { status: r.status, j: await r.json().catch(() => null) };
    } catch (e) { return { status: 0, j: null }; }
  };
  const ERR = {
    ENGINE_OFF: ['এই ভিডিও ইঞ্জিনটি এখনো যুক্ত হয়নি, তাই বেছে নেওয়া যাবে না।', 'That video engine is not connected yet, so it cannot be chosen.'],
    FORBIDDEN: ['এই সেটিং শুধু সুপার অ্যাডমিন বদলাতে পারেন।', 'Only a super admin can change this setting.'],
    VIEW_ONLY: ['“View as” অবস্থায় কিছু বদলানো যায় না।', 'Nothing can be changed while viewing as someone else.'],
  };
  const errText = c => (ERR[c] ? T(ERR[c][0], ERR[c][1]) : T('সেভ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'));
  const D = { loaded: false, loading: false, err: '', d: null, note: null, busy: false };
  const load = async () => {
    if (D.loading) return; D.loading = true; D.err = '';
    const r = await call('/api/admin/video'); D.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { D.d = r.j; D.loaded = true; }
    else D.err = r.status === 403 ? T('এই অংশে প্রবেশাধিকার নেই।', 'No access to this section.') : T('লোড করা যায়নি।', 'Could not load.');
    if (here()) PX.refresh();
  };
  const KINDS = [
    ['one', T('১-টু-১ কোর্স', '1-to-1 courses'), T('একজন মেন্টর, একজন স্টুডেন্ট।', 'One mentor, one student.')],
    ['group', T('গ্রুপ কোর্স', 'Group courses'), T('একজন মেন্টর, কয়েকজন স্টুডেন্ট (যেমন ১-টু-৭)। ইন্ট্রো ক্লাসও কোর্সের ধরন মেনে চলে।', 'One mentor, several students (such as 1-to-7).')],
    ['webinar', T('ওয়েবিনার', 'Webinars'), T('সবার জন্য খোলা লাইভ সেশন।', 'Live sessions open to everyone.')],
  ];
  const pick = (name, val, cur, title, text, off) => `<label class="vid-opt${cur === val ? ' on' : ''}${off ? ' off' : ''}"><input type="radio" name="${name}" value="${val}"${cur === val ? ' checked' : ''}${off ? ' disabled' : ''}><span><b>${title}</b><small>${text}</small></span></label>`;

  PX.videoAdmin = () => {
    const ttl = T('ক্লাস ভিডিও', 'Class video');
    if (!D.loaded && !D.err) { load(); return UI.card(ttl, `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`); }
    if (D.err) return UI.card(ttl, `<p class="err">${esc(D.err)}</p><button type="button" class="btn btn-o btn-sm" data-vid="reload">${T('আবার চেষ্টা করুন', 'Try again')}</button>`);
    const s = D.d.settings, can = !!D.d.canSave, eng = D.d.engines || [], cur = eng.find(e => e.id === s.engine) || {};
    const top = D.d.ready
      ? `<div class="alert ok"><div><b>${T('ছাত্র.com ক্লাসরুম চালু আছে', 'The ছাত্র.com classroom is on')}</b><p>${T('ভিডিও ইঞ্জিন: ', 'Video engine: ')}${esc(cur.label || s.engine)}. ${T('মেন্টর ও স্টুডেন্টরা শুধু “Start class” / “Join class” বাটন দেখেন; ইঞ্জিনের নাম কোথাও দেখানো হয় না।', 'Mentors and students only see the “Start class” / “Join class” button; the engine is never named to them.')}</p></div></div>`
      : `<div class="alert warn"><div><b>${T('ছাত্র.com ক্লাসরুম এখনো চালু নেই', 'The ছাত্র.com classroom is not on yet')}</b><p>${T('ভিডিও ইঞ্জিনের key Vercel-এ বসানো নেই। ততক্ষণ সব ক্লাস মেন্টরের নিজের লিংকে চলবে, নিচে যা-ই বাছা থাকুক।', 'The video engine\'s key is not in Vercel. Until it is, every class runs on the mentor\'s own link, whatever is chosen below.')}</p></div></div>`;
    const kinds = KINDS.map(k => `<fieldset class="vid-row"><legend><b>${k[1]}</b><small>${k[2]}</small></legend><div class="vid-opts">
        ${pick('v_' + k[0], 'room', s[k[0]], T('ছাত্র.com ক্লাসরুম', 'ছাত্র.com classroom'), T('ক্লাস এই ওয়েবসাইটের ভেতরে। মেন্টরকে কিছু সেট করতে হয় না।', 'The class runs inside this website. The mentor sets nothing.'), !can)}
        ${pick('v_' + k[0], 'link', s[k[0]], T('মেন্টরের নিজের লিংক', 'Mentor\'s own link'), k[0] === 'webinar' ? T('ওয়েবিনারের কার্ডে Google Meet / Zoom লিংক বসাতে হয়।', 'A Google Meet / Zoom link is pasted on the webinar card.') : T('মেন্টর নিজের Google Meet / Zoom লিংক একবার বসান।', 'The mentor pastes a Google Meet / Zoom link once.'), !can)}
      </div></fieldset>`).join('');
    const engs = `<fieldset class="vid-row"><legend><b>${T('ক্লাসরুমের ভিডিও ইঞ্জিন', 'Video engine of the classroom')}</b><small>${T('বদলালে এরপর যে ক্লাস শুরু হবে সেটি নতুন ইঞ্জিনে চলবে। চলমান ক্লাস কাটবে না; বাটন ও ঠিকানা একই থাকে।', 'After a change, classes that start next run on the new engine. A class in progress is not cut off; the button and the address stay the same.')}</small></legend><div class="vid-opts">
        ${eng.map(e => pick('v_engine', e.id, s.engine, esc(e.label), e.on ? T('যুক্ত আছে', 'Connected') : T('এখনো যুক্ত হয়নি', 'Not connected yet'), !can || !e.on)).join('')}
      </div></fieldset>`;
    const form = `<form data-vid-form>${kinds}${engs}
        ${can ? `<p class="soft">${T('সতর্কতা: “মেন্টরের নিজের লিংক”-এ ফিরলে লিংক নিজে থেকে তৈরি হয় না। আগে সেভ করা লিংক থাকলে সেটিই চলবে; না থাকলে মেন্টরকে বসাতে হবে। তাই ক্লাসের ঠিক আগে বদলাবেন না।', 'Note: going back to “Mentor\'s own link” does not create links. A link saved earlier is used again; where there is none the mentor must paste one. So do not switch just before a class.')}</p>
        <button class="btn btn-p" type="submit"${D.busy ? ' disabled' : ''}>${D.busy ? T('সেভ হচ্ছে…', 'Saving…') : T('সেভ করুন', 'Save')}</button>` : `<p class="soft">${T('এই সেটিং শুধু সুপার অ্যাডমিন বদলাতে পারেন।', 'Only a super admin can change this setting.')}</p>`}
        ${D.note ? `<p class="${D.note.bad ? 'err' : 'ok-t'}" role="status" data-vid-note>${esc(D.note.t)}</p>` : ''}</form>`;
    const more = `<ul class="soft cl-pts"><li>${T('একটি নির্দিষ্ট কোর্সকে আলাদা রাখতে: “সেট ক্লাস লিংক” পাতায় মেন্টর ও কোর্স বেছে “এই কোর্সের জন্য” থেকে ঠিক করুন।', 'To make one course differ: on “Set class link”, pick the mentor and the course and use “For this course”.')}</li><li>${T('কোনো লিংক মোছা হয় না। যেকোনো সময় আগের অবস্থায় ফেরা যায়।', 'No link is ever deleted. You can go back at any time.')}</li></ul>`
      + (D.d.test ? `<p><a class="btn btn-o btn-sm" href="/classroom?c=test" target="_blank" rel="noopener">${T('টেস্ট রুম খুলুন', 'Open the test room')}</a></p>` : '');
    return top + UI.card(T('কোন ক্লাস কোথায় হবে', 'Where each kind of class happens'), form) + UI.card(T('জেনে রাখুন', 'Good to know'), more);
  };

  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-vid="reload"]'); if (!b) return; D.err = ''; D.loaded = false; PX.refresh(); });
  document.addEventListener('change', e => { const f = e.target.closest && e.target.closest('[data-vid-form]'); if (!f) return; f.querySelectorAll('.vid-opt').forEach(l => l.classList.toggle('on', !!l.querySelector('input:checked'))); });
  document.addEventListener('submit', async e => {
    const f = e.target.closest && e.target.closest('[data-vid-form]'); if (!f) return;
    e.preventDefault(); if (D.busy) return;
    const v = n => { const x = f.querySelector('input[name="v_' + n + '"]:checked'); return x ? x.value : ''; };
    D.busy = true; D.note = null; PX.refresh();
    const r = await call('/api/admin/video', { op: 'save', one: v('one'), group: v('group'), webinar: v('webinar'), engine: v('engine') });
    D.busy = false;
    if (r.status === 200 && r.j && r.j.ok) { D.d.settings = r.j.settings; D.note = { t: T('সেভ হয়েছে। এরপর যে ক্লাসগুলো খোলা হবে সেগুলো নতুন নিয়মে চলবে।', 'Saved. Classes opened from now on follow the new setting.') }; }
    else D.note = { bad: true, t: errText(r.j && r.j.code) };
    if (here()) PX.refresh();
  });
})();
