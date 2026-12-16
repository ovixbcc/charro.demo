/* থাম্বনেল আপলোড ও ইউটিউব ভিডিও লিংক: প্রোগ্রাম, কোর্স ও মেন্টর প্রোফাইলে ব্যবহৃত হয় */
(function () {
  const PX = window.PX, { T, esc } = PX, CHG = PX.CHG;
  const MAX = 1.5 * 1048576;
  /* থাম্বনেল ফিল্ড: ছবি বেছে নিলে লুকানো ইনপুটে সংরক্ষিত হয় (ডেমোতে ব্রাউজারের মেমরিতে) */
  PX.thumbField = (cur, label) => `<div class="fld full"><label>${label || T('থাম্বনেল ছবি', 'Thumbnail image')}</label>
    <div class="thf"><div class="thf-prev" data-thp>${cur ? `<img src="${cur}" alt="">` : T('১৬:৯ ছবি', '16:9 image')}</div>
      <div><label class="btn btn-o btn-sm upl">${PX.ic('upload')} ${T('ছবি বাছুন', 'Choose image')}<input type="file" accept="image/png,image/jpeg,image/webp" data-pc="thumbpick" hidden></label>
        ${cur ? ` <button type="button" class="btn btn-o btn-sm" data-pa="thumbclear">${T('সরান', 'Remove')}</button>` : ''}
        <small class="soft" style="display:block">${T('JPG/PNG/WebP, সর্বোচ্চ ১.৫ এমবি', 'JPG/PNG/WebP, max 1.5 MB')}</small><small class="err" data-the role="alert"></small>
        <input type="hidden" name="thumb" value="${cur ? esc(cur) : ''}"></div></div></div>`;
  CHG.thumbpick = el => {
    const f = el.files[0], box = el.closest('.thf'), er = box.querySelector('[data-the]'); if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type) || f.size > MAX) { el.value = ''; er.textContent = T('১.৫ এমবির মধ্যে JPG/PNG/WebP ছবি দিন', 'Choose a JPG/PNG/WebP under 1.5 MB'); return; }
    er.textContent = '';
    PX.shrink(f, { side: 960, limit: 360000 }).then(url => { box.querySelector('input[name=thumb]').value = url; box.querySelector('[data-thp]').innerHTML = `<img src="${url}" alt="">`; },
      () => { el.value = ''; er.textContent = T('ছবিটি পড়া যায়নি; অন্য ছবি দিন', 'Could not read this image; choose another'); });
  };
  /* resize a chosen picture so it can be saved quickly: at most `side` pixels wide or high and about `limit` characters.
     type 'image/jpeg' (default) puts a white background; 'image/webp' or 'image/png' keep transparency (logos, icons). */
  PX.shrink = (file, o) => new Promise((done, bad) => {
    const type = o.type || 'image/jpeg', r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); let k = Math.min(1, o.side / img.width, o.side / img.height), q = 0.82, url = '';
        for (let i = 0; i < 24; i++) {
          c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          const g = c.getContext('2d'); if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(img, 0, 0, c.width, c.height);
          url = c.toDataURL(type, q);
          if (url.length <= o.limit) break;
          if (q > 0.45 && !url.startsWith('data:image/png')) q -= 0.12; else k *= 0.8;
        }
        done(url);
      };
      img.onerror = bad; img.src = r.result;
    };
    r.onerror = bad; r.readAsDataURL(file);
  });
  PX.ACT.thumbclear = a => { const box = a.closest('.thf'); box.querySelector('input[name=thumb]').value = ''; box.querySelector('[data-thp]').textContent = T('১৬:৯ ছবি', '16:9 image'); a.remove(); };
  /* ---- the signed-in user's profile picture ----
     The Google account photo is shown by default; picking a file replaces it, and "Use Google photo" clears the
     upload so the Google one comes back. The picture is shrunk in the browser and saved on the profile row. */
  const PHOTO_MAX = 1.5 * 1048576;
  PX.photoBlock = () => {
    const A = window.CHAUTH; if (!A || !A.user) return '';
    const pic = A.photo ? A.photo() : '', own = !!A.user.photo && !A.user.photoLocked, locked = !!A.user.photoLocked;
    const face = pic
      ? `<img class="av av-img" style="--s:84px" src="${esc(pic)}" alt="" referrerpolicy="no-referrer">`
      : `<span class="av" style="--s:84px;--c:#8C52FF">${esc(String(A.user.name || 'U').charAt(0).toUpperCase())}</span>`;
    if (locked) return `<div class="pfoto">${face}<div class="pfoto-b"><small class="pfoto-n">${T('আপনি ভেরিফাইড মেন্টর, তাই আবেদনে দেওয়া ছবিটিই সব জায়গায় দেখাবে। এটি আর বদলানো যায় না।', 'You are a verified mentor, so the photo from your application is shown everywhere. It can no longer be changed.')}</small></div></div>`;
    return `<div class="pfoto">${face}<div class="pfoto-b">
      <label class="btn btn-o btn-sm upl">${PX.ic('upload')} ${T('ছবি বদলান', 'Change photo')}<input type="file" accept="image/png,image/jpeg,image/webp" data-pc="avatarpick" hidden></label>
      ${own ? `<button type="button" class="btn btn-o btn-sm" data-pa="avatarreset">${T('Google ছবি ব্যবহার করুন', 'Use Google photo')}</button>` : ''}
      <small class="pfoto-n">${T('JPG/PNG/WebP, সর্বোচ্চ ১.৫ এমবি। সেভ করার আগে ছবিটি ছোট করে নেওয়া হয়।', 'JPG/PNG/WebP, max 1.5 MB. It is shrunk before saving.')}</small>
      <small class="err" data-pfe role="alert"></small></div></div>`;
  };
  const photoErr = (el, msg) => { const e = el.closest('.pfoto') && el.closest('.pfoto').querySelector('[data-pfe]'); if (e) e.textContent = msg; };
  CHG.avatarpick = el => {
    const f = el.files[0]; if (!f) return;
    const A = window.CHAUTH; if (!A || !A.saveAvatar) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type) || f.size > PHOTO_MAX) { el.value = ''; photoErr(el, T('১.৫ এমবির মধ্যে JPG/PNG/WebP ছবি দিন', 'Choose a JPG/PNG/WebP under 1.5 MB')); return; }
    photoErr(el, '');
    PX.shrink(f, { side: 320, limit: 220000 }).then(async url => {
      const r = await A.saveAvatar(url);
      el.value = '';
      if (r.ok) { PX.refresh(); if (window.CHOK) CHOK(T('আপনার প্রোফাইল ছবি সফলভাবে আপলোড হয়েছে।', 'Your profile photo has been uploaded successfully.'), { title: T('ছবি আপলোড হয়েছে', 'Photo uploaded') }); else PX.toast(T('ছবি সংরক্ষিত হয়েছে', 'Photo saved')); }
      else photoErr(el, r.code === 'PHOTO_LOCKED' ? T('ভেরিফাইড মেন্টরের ছবি বদলানো যায় না', 'A verified mentor\'s photo cannot be changed') : r.code === 'BAD_IMAGE' ? T('ছবিটি নেওয়া যায়নি; অন্য ছবি দিন', 'That picture could not be used; try another') : T('সেভ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'));
    }, () => { el.value = ''; photoErr(el, T('ছবিটি পড়া যায়নি; অন্য ছবি দিন', 'Could not read this image; choose another')); });
  };
  PX.ACT.avatarreset = async a => {
    const A = window.CHAUTH; if (!A || !A.saveAvatar) return;
    a.disabled = true;
    const r = await A.saveAvatar('');
    a.disabled = false;
    if (r.ok) { PX.toast(T('Google ছবি ফিরিয়ে আনা হয়েছে', 'Google photo restored')); PX.refresh(); }
    else photoErr(a, T('সেভ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'));
  };

  /* "Switch account": shown at the bottom of the account page when the same login has both a student and a teacher side */
  PX.switchBlock = () => {
    const A = window.CHAUTH; if (!A || !A.canSwitch || !A.canSwitch()) return '';
    const toT = A.letter() !== 't';
    return PX.ui.card(T('অ্যাকাউন্ট বদলান', 'Switch account'), `<p class="soft">${toT
      ? T('এই লগইনে আপনার একটি মেন্টর অ্যাকাউন্টও আছে। সেখানে যেতে নিচের বাটনে চাপুন।', 'This login also has a mentor account. Use the button below to go there.')
      : T('এই লগইনে আপনার একটি স্টুডেন্ট অ্যাকাউন্টও আছে — কেনা কোর্স ও ক্লাস সেখানে। যেতে নিচের বাটনে চাপুন।', 'This login also has a student account, with your purchased courses and classes. Use the button below to go there.')}</p>
      <button type="button" class="btn btn-p swacct" data-act="switchacct">${PX.ic('repeat')} ${toT ? T('মেন্টর অ্যাকাউন্টে যান', 'Switch to mentor account') : T('স্টুডেন্ট অ্যাকাউন্টে যান', 'Switch to student account')}</button>`);
  };

  /* ইউটিউব লিংক ফিল্ড ও লাইভ প্রিভিউ */
  PX.ytField = (cur, label, name, req) => `<div class="fld full"><label>${label || T('ইউটিউব ভিডিও লিংক', 'YouTube video link')}${req ? '<b class="rq"> *</b>' : ''}</label>
    <input name="${name || 'video'}" value="${esc(cur || '')}" placeholder="https://www.youtube.com/watch?v=…" data-pi="ytprev" inputmode="url" autocomplete="off">
    <small class="soft">${T('ইউটিউব লিংক পেস্ট করুন; ভিডিওটি সাইটে প্লে হবে', 'Paste a YouTube link; the video will play on the site')}</small><small class="err" data-yte role="alert"></small>
    <div class="ytp" data-ytp>${CH_player(cur)}</div></div>`;
  const CH_player = u => (window.CH && CH.ytId(u) ? CH.player(u, '', '') : '');
  CHG.ytprev = el => { const box = el.closest('.fld'), v = el.value.trim(); box.querySelector('[data-ytp]').innerHTML = CH_player(v); box.querySelector('[data-yte]').textContent = !v || CH.ytId(v) ? '' : T('সঠিক ইউটিউব লিংক দিন', 'Enter a valid YouTube link'); };
  /* সাবমিটের সময় যাচাই: ফাঁকা হলে ঠিক আছে */
  /* the course form: the YouTube link may not be left empty */
  PX.ytReq = v => !(v || '').trim() ? T('কোর্সের ইউটিউব ভিডিও লিংক দিন (বাধ্যতামূলক)', 'Add the course’s YouTube video link (required)') : PX.ytCheck(v);
  PX.ytCheck = v => (!(v || '').trim() || CH.ytId(v)) ? '' : T('সঠিক ইউটিউব লিংক দিন (youtube.com বা youtu.be)', 'Enter a valid YouTube link (youtube.com or youtu.be)');
})();
