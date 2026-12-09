/* Social links a mentor may add to the web profile. Every one is optional and only a link on the network's own site
   is accepted (https only), so nothing else - a script, a tracker, another site - can be published as a "social" link.
   A link typed without https:// is fixed up; anything that is not a real link on that network is dropped. */
'use strict';
const NETS = ['facebook', 'linkedin', 'youtube', 'tiktok', 'instagram'];
const HOST = {
  facebook: /^(www\.|m\.|web\.)?(facebook\.com|fb\.com|fb\.me)$/i,
  linkedin: /^(www\.|[a-z]{2}\.)?linkedin\.com$/i,
  youtube: /^(www\.|m\.)?(youtube\.com|youtu\.be)$/i,
  tiktok: /^(www\.|m\.|vm\.)?tiktok\.com$/i,
  instagram: /^(www\.)?(instagram\.com|instagr\.am)$/i,
};
/* the cleaned link, or '' when there is none or it is not a link on that network */
const one = (net, raw) => {
  let s = String(raw == null ? '' : raw).replace(/[\u0000-\u001F\u007F\s]/g, '').slice(0, 300);
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) { if (/^[a-z]+:/i.test(s)) return ''; s = 'https://' + s; }
  let u; try { u = new URL(s); } catch (e) { return ''; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
  if (u.username || u.password || !HOST[net].test(u.hostname)) return '';
  if (u.pathname.length < 2 && !u.search) return '';   /* the bare home page of the site is not a profile */
  u.protocol = 'https:';
  const out = u.toString(); return out.length <= 300 ? out : '';
};
/* {facebook:'…', …} -> only the networks with a valid link */
const clean = raw => { const out = {}; if (raw && typeof raw === 'object') NETS.forEach(n => { const v = one(n, raw[n]); if (v) out[n] = v; }); return out; };
/* networks that were filled in but are not valid, so the form can say which one to fix */
const bad = raw => NETS.filter(n => raw && String(raw[n] == null ? '' : raw[n]).trim() && !one(n, raw[n]));
module.exports = { NETS, one, clean, bad };
