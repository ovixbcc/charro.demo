/* One serverless function for the admin endpoints students, teachers, orders and file
   (/api/admin/students, /api/admin/teachers, /api/admin/orders, /api/admin/file keep their URLs).
   Vercel counts every file in api/ as a function (the free plan allows 12), so the code lives in server/admin/ and this file only hands the request over.
   /api/admin/data comes through here too (op = 'data'), so it costs no function of its own. */
const H = {
  students: require('../../server/admin/students'),
  teachers: require('../../server/admin/teachers'),
  orders: require('../../server/admin/orders'),
  file: require('../../server/admin/file'),
  analytics: require('../../server/admin/analytics'),
  sessions: require('../../server/admin/sessions'),
  data: require('../../server/admin/data'),
  sections: require('../../server/admin/sections'),
  viewas: require('../../server/admin/viewas'),
  account: require('../../server/admin/account'),   /* an admin corrects an account's phone number or picture */
  mail: require('../../server/admin/email'),   /* an admin writes to one student or mentor */
  mailgroup: require('../../server/admin/mailgroup'),   /* one message to every mentor in a group */
  sources: require('../../server/admin/sources'),   /* where sign-ups, applications and payments came from */
  affiliates: require('../../server/admin/affiliates'),
  webinars: require('../../server/admin/webinars'),   /* webinars: the cards, who registered, sending the link */
  professionals: require('../../server/admin/professionals'),   /* professional services: applications, settings */   /* affiliate partners: applications, commission, settings */
  video: require('../../server/admin/video'),   /* where classes happen: the site's classroom or the mentor's own link, and the video engine */
  demo: require('../../server/admin/demo'),   /* the admin's list of free introductory classes */
  mailcron: require('../../server/admin/mailcron'),   /* the daily instalment reminders (Vercel cron) */
};
module.exports = (req, res) => {
  const op = String((req.query && req.query.op) || '');
  if (!Object.prototype.hasOwnProperty.call(H, op)) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).json({ ok: false, code: 'NOT_FOUND' }); }
  return H[op](req, res);
};
