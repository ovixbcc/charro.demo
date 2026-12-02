/* ব্রাউজারের জন্য পাবলিক Supabase সেটিং (URL + anon key)। anon key পাবলিক; সিক্রেট নয়। */
const ev = n => String(process.env[n] || '').trim().replace(/^["']|["']$/g, '').trim();
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const url = ev('SUPABASE_URL'), key = ev('SUPABASE_ANON_KEY');
  const prod = ev('VERCEL_ENV') === 'production', sandbox = ev('EPS_SANDBOX').toLowerCase() === 'true';
  /* payBlocked: the live site must never take (or count) sandbox payments */
  const px = ev('NEXT_PUBLIC_META_PIXEL_ID');   /* Meta Pixel: set for Production only in Vercel; empty = the pixel is off */
  const gt = ev('NEXT_PUBLIC_GTM_ID');   /* Google Tag Manager (carries Google Analytics 4): Production only, empty = off */
  res.status(200).json({ gtmId: /^GTM-[A-Z0-9]{4,10}$/.test(gt) ? gt : null, metaPixelId: /^\d{6,20}$/.test(px) ? px : null, ok: !!(url && key), url: url || null, anonKey: key || null, env: ev('VERCEL_ENV') || 'unknown', payBlocked: prod && sandbox });
};
