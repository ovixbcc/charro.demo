/* The Zoom engine of the on-site classroom: NOT BUILT YET. This file keeps its place, so the day the owner moves from
   Daily.co to Zoom only this file and the player in js/classroom.js need writing; settings, rules, buttons and links stay.
   To build it: a Zoom app (Meeting SDK or Video SDK), its keys in Vercel (ZOOM_SDK_KEY / ZOOM_SDK_SECRET), then
     enabled()  -> true when those keys are set
     open(room, who, host, exp, roomExp) -> { url, token }   the meeting to join and a signed pass for this one person
   Until then it reports "not connected", and the admin page shows Zoom as not available. */
const fail = (status, code) => Object.assign(new Error(code), { status, code });
module.exports = { name: 'zoom', label: 'Zoom', enabled: () => false, open: async () => { throw fail(503, 'NOT_SET_UP'); } };
