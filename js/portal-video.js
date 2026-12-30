/* Admin panel → Class settings: where classes happen.
   One list: every class type (1-to-1, group, the types added later) and webinars, each with three choices: the ছাত্র.com
   classroom inside this website (Daily.co), Zoom (the company account), or the mentor's own link (the way it always worked).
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
    ENGINE_OFF: ['এই প্ল্যাটফর্মটি এখনো যুক্ত হয়নি, তাই বেছে নেওয়া যাবে না।', 'That platform is not connected yet, so it cannot be chosen.'],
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
  const pick = (name, val, cur, title, text, off) => `<label class="vid-opt${cur === val ? ' on' : ''}${off ? ' off' : ''}"><input type="radio" name="${name}" value="${val}"${cur === val ? ' checked' : ''}${off ? ' disabled' : ''}><span><b>${title}</b><small>${text}</small></span></label>`;

  PX.videoAdmin = () => {
    const ttl = T('ক্লাস সেটিংস', 'Class settings');
    if (!D.loaded && !D.err) { load(); return UI.card(ttl, `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`); }
    if (D.err) return UI.card(ttl, `<p class="err">${esc(D.err)}</p><button type="button" class="btn btn-o btn-sm" data-vid="reload">${T('আবার চেষ্টা করুন', 'Try again')}</button>`);
    const s = D.d.settings, can = !!D.d.canSave, eng = D.d.engines || [], isOn = id => id === 'link' || !!(eng.find(e => e.id === id) || {}).on;
    const state = e => `<li><b>${esc(e.label)}</b>: ${e.on ? T('যুক্ত আছে', 'connected') : T('এখনো যুক্ত হয়নি (key Vercel-এ নেই)', 'not connected yet (its keys are not in Vercel)')}</li>`;
    const top = `<div class="alert ${eng.every(e => e.on) ? 'ok' : 'warn'}"><div><b>${T('ভিডিও প্ল্যাটফর্ম', 'Video platforms')}</b><ul class="cl-pts">${eng.map(state).join('')}</ul><p>${T('যেটি যুক্ত নেই সেটি বেছে নেওয়া যায় না। আগে থেকে বাছা থাকলে সেই ক্লাসগুলো মেন্টরের নিজের লিংকে চলে।', 'One that is not connected cannot be picked. Where it was already chosen, those classes run on the mentor\'s own link.')}</p></div></div>`;
    const row = (name, title, hint, cur, web) => `<fieldset class="vid-row" data-vid-row="${esc(name)}"><legend><b>${title}</b><small>${hint}</small></legend><div class="vid-opts three">
        ${pick(name, 'daily', cur, 'Daily.co', T('ক্লাস এই ওয়েবসাইটের ভেতরে। মেন্টরকে কিছু সেট করতে হয় না।', 'The class runs inside this website. The mentor sets nothing.'), !can || (!isOn('daily') && cur !== 'daily'))}
        ${pick(name, 'zoom', cur, 'Zoom', T('কোম্পানির Zoom অ্যাকাউন্ট থেকে মিটিং তৈরি হয়; “Join class” চাপলে Zoom খোলে।', 'A meeting is made from the company Zoom account; “Join class” opens Zoom.'), !can || (!isOn('zoom') && cur !== 'zoom'))}
        ${pick(name, 'link', cur, T('মেন্টরের নিজের লিংক', 'Mentor\'s own link'), web ? T('ওয়েবিনারের কার্ডে Google Meet / Zoom লিংক বসাতে হয়।', 'A Google Meet / Zoom link is pasted on the webinar card.') : T('আগের মতোই: মেন্টর নিজের Google Meet / Zoom লিংক বসান।', 'As before: the mentor pastes a Google Meet / Zoom link.'), !can)}
      </div></fieldset>`;
    const types = (D.d.types || []).map(x => row('v_t_' + x.id, esc(T(x.bn, x.en)), x.seats === 1 ? T('একজন মেন্টর, একজন স্টুডেন্ট।', 'One mentor, one student.') : T('একজন মেন্টর, সর্বোচ্চ ' + (window.CH ? CH.num(x.seats) : x.seats) + ' জন স্টুডেন্ট।', 'One mentor, up to ' + x.seats + ' students.'), x.choice, false)).join('');
    const form = `<form data-vid-form>${types}${row('v_webinar', T('ওয়েবিনার', 'Webinars'), T('সবার জন্য খোলা লাইভ সেশন।', 'Live sessions open to everyone.'), s.webinar, true)}
        ${can ? `<p class="soft">${T('সতর্কতা: “মেন্টরের নিজের লিংক”-এ ফিরলে লিংক নিজে থেকে তৈরি হয় না। আগে সেভ করা লিংক থাকলে সেটিই চলবে; না থাকলে মেন্টরকে বসাতে হবে। তাই ক্লাসের ঠিক আগে বদলাবেন না।', 'Note: going back to “Mentor\'s own link” does not create links. A link saved earlier is used again; where there is none the mentor must paste one. So do not switch just before a class.')}</p>
        <button class="btn btn-p" type="submit"${D.busy ? ' disabled' : ''}>${D.busy ? T('সেভ হচ্ছে…', 'Saving…') : T('সেভ করুন', 'Save')}</button>` : `<p class="soft">${T('এই সেটিং শুধু সুপার অ্যাডমিন বদলাতে পারেন।', 'Only a super admin can change this setting.')}</p>`}
        ${D.note ? `<p class="${D.note.bad ? 'err' : 'ok-t'}" role="status" data-vid-note>${esc(D.note.t)}</p>` : ''}</form>`;
    const more = `<ul class="soft cl-pts"><li>${T('একটি নির্দিষ্ট কোর্সকে আলাদা রাখতে: “সেট ক্লাস লিংক” পাতায় মেন্টর ও কোর্স বেছে “এই কোর্সের জন্য” থেকে ঠিক করুন।', 'To make one course differ: on “Set class link”, pick the mentor and the course and use “For this course”.')}</li><li>${T('Zoom: এক Zoom ইউজার সাধারণত একসাথে একটি মিটিংই চালাতে পারে, আর ফ্রি প্ল্যানে ৪০ মিনিটের সীমা আছে।', 'Zoom: one Zoom user can generally run one meeting at a time, and the free plan stops at 40 minutes.')}</li><li>${T('কোনো লিংক মোছা হয় না। যেকোনো সময় আগের অবস্থায় ফেরা যায়।', 'No link is ever deleted. You can go back at any time.')}</li></ul>`
      + (D.d.test ? `<p><a class="btn btn-o btn-sm" href="/classroom?c=test" target="_blank" rel="noopener">${T('টেস্ট রুম খুলুন', 'Open the test room')}</a></p>` : '');
    return top + UI.card(T('কোন ক্লাস কোথায় হবে', 'Where each class type happens'), form) + UI.card(T('জেনে রাখুন', 'Good to know'), more);
  };

  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-vid="reload"]'); if (!b) return; D.err = ''; D.loaded = false; PX.refresh(); });
  document.addEventListener('change', e => { const f = e.target.closest && e.target.closest('[data-vid-form]'); if (!f) return; f.querySelectorAll('.vid-opt').forEach(l => l.classList.toggle('on', !!l.querySelector('input:checked'))); });
  document.addEventListener('submit', async e => {
    const f = e.target.closest && e.target.closest('[data-vid-form]'); if (!f) return;
    e.preventDefault(); if (D.busy) return;
    const v = n => { const x = f.querySelector('input[name="' + n + '"]:checked'); return x ? x.value : ''; };
    const types = {}; (D.d.types || []).forEach(x => { types[x.id] = v('v_t_' + x.id); });
    D.busy = true; D.note = null; PX.refresh();
    const r = await call('/api/admin/video', { op: 'save', types, webinar: v('v_webinar') });
    D.busy = false;
    if (r.status === 200 && r.j && r.j.ok) { D.d.settings = r.j.settings; (D.d.types || []).forEach(x => { x.choice = r.j.settings.types[x.id] || x.choice; }); D.note = { t: T('সেভ হয়েছে। এরপর যে ক্লাসগুলো খোলা হবে সেগুলো নতুন নিয়মে চলবে।', 'Saved. Classes opened from now on follow the new setting.') }; }
    else D.note = { bad: true, t: errText(r.j && r.j.code) };
    if (here()) PX.refresh();
  });
})();
