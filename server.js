const express = require('express');
const path = require('path');
const crypto = require('crypto');
const cron = require('node-cron');
const webpush = require('web-push');
const { Pool } = require('pg');

const app = express();
app.use(express.json({ limit: '256kb' }));
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('render.com') ? { rejectUnauthorized: false } : undefined });
const port = process.env.PORT || 10000;
const vapidReady = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
if (vapidReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS bloom_push_subscriptions (
    device_id TEXT PRIMARY KEY, subscription JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS bloom_reminders (
    id TEXT NOT NULL, device_id TEXT NOT NULL REFERENCES bloom_push_subscriptions(device_id) ON DELETE CASCADE,
    title TEXT NOT NULL, body TEXT NOT NULL DEFAULT 'It is time for your scheduled wellness reminder.',
    schedule_date DATE, schedule_time TIME NOT NULL, repeat_type TEXT NOT NULL CHECK (repeat_type IN ('once','daily')),
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata', enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_sent_key TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(device_id,id)
  )`);
  await pool.query('CREATE INDEX IF NOT EXISTS bloom_reminders_enabled_idx ON bloom_reminders(enabled, schedule_time)');
}
function validDevice(v) { return typeof v === 'string' && /^[a-zA-Z0-9_-]{8,100}$/.test(v); }
function validTimezone(v) { try { new Intl.DateTimeFormat('en-US', { timeZone: v || 'Asia/Kolkata' }); return v || 'Asia/Kolkata'; } catch { return 'Asia/Kolkata'; } }
function localParts(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
app.get('/api/health', (_req,res) => res.json({ ok:true, service:'BLOOM Push Server', vapidConfigured:vapidReady }));
app.get('/api/push/public-key', (_req,res) => {
  if (!vapidReady) return res.status(503).json({ error:'Push keys are not configured on the server.' });
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});
app.post('/api/push/subscribe', async (req,res) => {
  try {
    const { deviceId, subscription } = req.body || {};
    if (!validDevice(deviceId) || !subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) return res.status(400).json({ error:'Invalid device or push subscription.' });
    await pool.query(`INSERT INTO bloom_push_subscriptions(device_id,subscription) VALUES($1,$2::jsonb)
      ON CONFLICT(device_id) DO UPDATE SET subscription=EXCLUDED.subscription,updated_at=NOW()`, [deviceId, JSON.stringify(subscription)]);
    res.json({ ok:true });
  } catch(e) { console.error(e); res.status(500).json({ error:'Could not save push subscription.' }); }
});
app.post('/api/reminders/sync', async (req,res) => {
  const client = await pool.connect();
  try {
    const { deviceId, reminders, timezone } = req.body || {};
    if (!validDevice(deviceId) || !Array.isArray(reminders) || reminders.length > 100) return res.status(400).json({ error:'Invalid reminder sync payload.' });
    const tz = validTimezone(timezone);
    await client.query('BEGIN');
    await client.query('DELETE FROM bloom_reminders WHERE device_id=$1', [deviceId]);
    for (const r of reminders) {
      if (!r || typeof r.id !== 'string' || typeof r.title !== 'string' || !/^\d{2}:\d{2}$/.test(r.time || '') || !['once','daily'].includes(r.repeat)) continue;
      const date = r.repeat === 'once' && /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') ? r.date : null;
      await client.query(`INSERT INTO bloom_reminders(id,device_id,title,body,schedule_date,schedule_time,repeat_type,timezone,enabled)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [r.id,deviceId,r.title.slice(0,160),r.body || 'It is time for your scheduled wellness reminder.',date,r.time,r.repeat,tz,r.enabled !== false]);
    }
    await client.query('COMMIT'); res.json({ ok:true, synced:reminders.length });
  } catch(e) { await client.query('ROLLBACK'); console.error(e); res.status(500).json({ error:'Could not sync reminders.' }); }
  finally { client.release(); }
});
app.post('/api/push/test', async (req,res) => {
  try {
    const { deviceId } = req.body || {};
    if (!validDevice(deviceId)) return res.status(400).json({ error:'Invalid device.' });
    const found = await pool.query('SELECT subscription FROM bloom_push_subscriptions WHERE device_id=$1', [deviceId]);
    if (!found.rowCount) return res.status(404).json({ error:'Enable notifications on this device first.' });
    if (!vapidReady) return res.status(503).json({ error:'Push keys are not configured.' });
    await webpush.sendNotification(found.rows[0].subscription, JSON.stringify({ title:'BLOOM test notification', body:'Great! Mobile push notifications are connected.', url:'/index.html' }));
    res.json({ ok:true });
  } catch(e) { console.error(e); res.status(500).json({ error:'Test push could not be sent.' }); }
});
async function sendDueReminders() {
  if (!vapidReady) return;
  const { rows } = await pool.query(`SELECT r.*,s.subscription FROM bloom_reminders r JOIN bloom_push_subscriptions s USING(device_id) WHERE r.enabled=TRUE`);
  const now = new Date();
  for (const r of rows) {
    const local = localParts(now, r.timezone);
    const dueDate = r.schedule_date ? String(r.schedule_date).slice(0,10) : null;
    if (local.time !== String(r.schedule_time).slice(0,5) || (r.repeat_type === 'once' && dueDate !== local.date)) continue;
    const key = r.repeat_type === 'daily' ? local.date : `once:${dueDate}`;
    if (r.last_sent_key === key) continue;
    try {
      await webpush.sendNotification(r.subscription, JSON.stringify({ title:`BLOOM · ${r.title}`, body:r.body, url:'/index.html' }));
      await pool.query('UPDATE bloom_reminders SET last_sent_key=$3, enabled=CASE WHEN repeat_type=\'once\' THEN FALSE ELSE enabled END WHERE device_id=$1 AND id=$2', [r.device_id,r.id,key]);
    } catch(e) {
      if (e.statusCode === 404 || e.statusCode === 410) await pool.query('DELETE FROM bloom_push_subscriptions WHERE device_id=$1', [r.device_id]);
      else console.error('Push send failed:', e.message);
    }
  }
}
app.use(express.static(path.join(__dirname)));
app.get('*', (req,res) => res.sendFile(path.join(__dirname,'index.html')));
initDb().then(() => {
  cron.schedule('* * * * *', () => sendDueReminders().catch(e => console.error('Reminder scheduler:',e)));
  app.listen(port, () => console.log(`BLOOM server listening on ${port}`));
}).catch(e => { console.error('Database initialization failed:',e); process.exit(1); });
