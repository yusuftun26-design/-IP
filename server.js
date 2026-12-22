'use strict';
/* Şıp sunucusu: bağımlılıksız Node 22+ (http + node:sqlite + SSE) */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = +process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUB = path.join(__dirname, 'public');
fs.mkdirSync(path.join(DATA, 'uploads'), { recursive: true });
const SECRET = process.env.SECRET || (() => {
  const f = path.join(DATA, 'secret.key');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'));
  return fs.readFileSync(f, 'utf8');
})();
const SMS_WEBHOOK = process.env.SMS_WEBHOOK_URL || '';
const IM = { key: process.env.ILETIMERKEZI_KEY || '', hash: process.env.ILETIMERKEZI_HASH || '', sender: process.env.ILETIMERKEZI_SENDER || '' };
const SMS_ON = !!SMS_WEBHOOK || !!(IM.key && IM.hash && IM.sender);
const WA = { token: process.env.WA_TOKEN || '', id: process.env.WA_PHONE_ID || '', tpl: process.env.WA_TEMPLATE || '', lang: process.env.WA_LANG || 'tr' };
const WA_ON = !!(WA.token && WA.id && WA.tpl);
const DEV_OTP = !(SMS_ON || WA_ON) || process.env.DEV_OTP === '1';
async function sendWa(phone, code) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${WA.id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + WA.token }, body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: phone.replace('+', ''), type: 'template', template: { name: WA.tpl, language: { code: WA.lang }, components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }, { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] }] } }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !(j.messages && j.messages.length)) { console.log('WhatsApp hatası', JSON.stringify(j).slice(0, 400)); throw new Error('wa'); }
}
async function sendCode(phone, code) {
  let err = null;
  if (WA_ON) { try { await sendWa(phone, code); return; } catch (e) { err = e; } }
  if (SMS_ON) { await sendSms(phone, `Şıp doğrulama kodun: ${code}`); return; }
  throw err || new Error('kanal yok');
}
async function sendSms(phone, text) {
  if (IM.key && IM.hash && IM.sender) {
    const r = await fetch('https://api.iletimerkezi.com/v1/send-sms/json', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ request: { authentication: { key: IM.key, hash: IM.hash }, order: { sender: IM.sender, iys: '0', message: { text, receipents: { number: [phone.replace('+', '')] } } } } }) });
    const j = await r.json().catch(() => ({}));
    if (!(j.response && j.response.status && j.response.status.code === 200)) { console.log('SMS hatası', JSON.stringify(j).slice(0, 300)); throw new Error('sms'); }
  } else await fetch(SMS_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone, text }) });
}
const OTP_IP = new Map();
const ADMIN_CODE = String(process.env.ADMIN_CODE || '');
const REVIEW_PHONES = (process.env.REVIEW_PHONES || '').split(',').map(x => x.trim()).filter(Boolean), REVIEW_CODE = String(process.env.REVIEW_CODE || '');
const ADMIN_PHONES = (process.env.ADMIN_PHONES || (DEV_OTP ? '+905550000000' : '')).split(',').map(s => s.trim()).filter(Boolean);
const TILE_URL = process.env.TILE_URL || 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const OSRM = process.env.OSRM_URL || 'https://router.project-osrm.org';
const NOMINATIM = process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org';
const ALLOW_SANDBOX_PAY = process.env.ALLOW_SANDBOX_PAY === '1';

const db = new DatabaseSync(path.join(DATA, 'sip.db'));
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, phone TEXT NOT NULL, role TEXT NOT NULL, name TEXT, ref_code TEXT, referred_by INTEGER, created INTEGER, UNIQUE(phone,role));
CREATE TABLE IF NOT EXISTS otps(phone TEXT PRIMARY KEY, hash TEXT, exp INTEGER, tries INTEGER DEFAULT 0, sent INTEGER DEFAULT 0, win INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS drivers(user_id INTEGER PRIMARY KEY, vehicle TEXT DEFAULT 'moto', plate TEXT, status TEXT DEFAULT 'draft', reject_reason TEXT, docs TEXT DEFAULT '{}', balance INTEGER DEFAULT 0, online INTEGER DEFAULT 0, lat REAL, lng REAL, loc_at INTEGER, pro INTEGER DEFAULT 0, rating_sum INTEGER DEFAULT 0, rating_cnt INTEGER DEFAULT 0, completed INTEGER DEFAULT 0, cancels INTEGER DEFAULT 0, approved_at INTEGER, submitted_at INTEGER);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, code TEXT, customer_id INTEGER, driver_id INTEGER, status TEXT, pickup_text TEXT, pickup_lat REAL, pickup_lng REAL, drop_text TEXT, drop_lat REAL, drop_lng REAL, veh TEXT, km REAL, fare INTEGER, pay TEXT, note TEXT, recv_name TEXT, recv_phone TEXT, pin TEXT, pro INTEGER DEFAULT 0, fee INTEGER DEFAULT 0, created INTEGER, accepted_at INTEGER, picked_at INTEGER, delivered_at INTEGER, rating INTEGER, review TEXT, cancel_by TEXT, district TEXT);
CREATE TABLE IF NOT EXISTS bids(id INTEGER PRIMARY KEY, order_id INTEGER, driver_id INTEGER, amount INTEGER, status TEXT DEFAULT 'pending', created INTEGER, UNIQUE(order_id,driver_id));
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, user_id INTEGER, kind TEXT, amount INTEGER, balance INTEGER, ref TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS topups(id INTEGER PRIMARY KEY, user_id INTEGER, amount INTEGER, method TEXT, status TEXT DEFAULT 'pending', note TEXT, created INTEGER, done INTEGER);
CREATE TABLE IF NOT EXISTS withdrawals(id INTEGER PRIMARY KEY, user_id INTEGER, amount INTEGER, iban TEXT, status TEXT DEFAULT 'pending', created INTEGER, done INTEGER);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, user_id INTEGER, kind TEXT, text TEXT, created INTEGER, read INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS claims(user_id INTEGER, key TEXT, created INTEGER, PRIMARY KEY(user_id,key));
CREATE TABLE IF NOT EXISTS support(id INTEGER PRIMARY KEY, user_id INTEGER, who TEXT, text TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE INDEX IF NOT EXISTS ix_orders_status ON orders(status); CREATE INDEX IF NOT EXISTS ix_orders_cust ON orders(customer_id); CREATE INDEX IF NOT EXISTS ix_orders_drv ON orders(driver_id);
`);

const one = (s, ...a) => db.prepare(s).get(...a);
const all = (s, ...a) => db.prepare(s).all(...a);
const run = (s, ...a) => db.prepare(s).run(...a);
const now = () => Date.now();
const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

/* ---------- Ayarlar ---------- */
const DEF = { fee_rate: 15, pro_mult: 1.8, welcome_bonus: 100, ref_bonus: 50, ref_share: 20, ref_share2: 30, ref_share3: 40, ref_n2: 10, ref_n3: 50, bid_pct: 30, pro_orders: 8, pro_days: 15, pro_min_rating: 4.5, istanbul_only: 1,
  p_moto_base: 60, p_moto_km: 9, p_moto_min: 90, p_van_base: 250, p_van_km: 22, p_van_min: 300, p_kam_base: 400, p_kam_km: 32, p_kam_min: 500,
  iban: '', iban_name: '', support_phone: '', co_name: '', co_addr: '', co_mail: '', co_tel: '', co_city: 'İstanbul', co_no: '', min_topup: 100, auto_cancel_min: 30 };
function S() { const o = { ...DEF }; for (const r of all('SELECT key,value FROM settings')) o[r.key] = typeof DEF[r.key] === 'number' ? +r.value : r.value; return o; }
const VEH = { moto: 'Motosiklet', van: 'Panelvan', kam: 'Kamyonet' };
const IST = { lat: [40.75, 41.62], lng: [27.95, 29.95] };
const DISTRICTS = { 'Kadıköy': [40.99, 29.03], 'Üsküdar': [41.025, 29.015], 'Beşiktaş': [41.043, 29.005], 'Şişli': [41.06, 28.987], 'Beyoğlu': [41.037, 28.977], 'Fatih': [41.015, 28.95], 'Bakırköy': [40.98, 28.87], 'Zeytinburnu': [41.0, 28.9], 'Bağcılar': [41.04, 28.857], 'Küçükçekmece': [41.0, 28.78], 'Avcılar': [40.98, 28.72], 'Beylikdüzü': [41.0, 28.64], 'Esenyurt': [41.03, 28.67], 'Başakşehir': [41.09, 28.8], 'Sarıyer': [41.17, 29.05], 'Maslak': [41.11, 29.02], 'Levent': [41.08, 29.01], 'Kağıthane': [41.08, 28.97], 'Ataşehir': [40.99, 29.12], 'Ümraniye': [41.02, 29.12], 'Maltepe': [40.935, 29.13], 'Kartal': [40.9, 29.19], 'Pendik': [40.88, 29.23], 'Çekmeköy': [41.03, 29.2], 'Sancaktepe': [41.0, 29.23], 'Gaziosmanpaşa': [41.06, 28.91] };

/* ---------- Yardımcılar ---------- */
const b64u = b => Buffer.from(b).toString('base64url');
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
const mkToken = (u, role) => { const p = b64u(JSON.stringify({ u, r: role, e: now() + 30 * 864e5 })); return p + '.' + sign(p); };
function readToken(t) { if (!t || t.indexOf('.') < 0) return null; const [p, s] = t.split('.'); const e = sign(p); if (s.length !== e.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null; try { const o = JSON.parse(Buffer.from(p, 'base64url')); return o.e > now() ? o : null; } catch { return null; } }
const hashOtp = (phone, code) => crypto.createHash('sha256').update(phone + code + SECRET).digest('hex');
function normPhone(p) { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = d.slice(2); if (d.startsWith('0') && d.length === 11) d = d.slice(1); return /^5\d{9}$/.test(d) ? '+90' + d : null; }
const hav = (a, b, c, d) => { const r = Math.PI / 180, dl = (c - a) * r, dg = (d - b) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(dg / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(h)); };
function nearest(lat, lng) { let best = 'İstanbul', bd = 1e9; for (const [k, v] of Object.entries(DISTRICTS)) { const d = hav(lat, lng, v[0], v[1]); if (d < bd) { bd = d; best = k; } } return best; }
const inIst = (la, ln) => la >= IST.lat[0] && la <= IST.lat[1] && ln >= IST.lng[0] && ln <= IST.lng[1];
class HttpErr extends Error { constructor(c, m) { super(m); this.code = c; } }
const bad = (m, c = 400) => { throw new HttpErr(c, m); };
const num = (v, lo, hi, name) => { v = +v; if (!isFinite(v) || v < lo || v > hi) bad((name || 'Değer') + ' geçersiz'); return v; };
const str = (v, max, name, req = true) => { v = String(v == null ? '' : v).trim(); if (req && !v) bad((name || 'Alan') + ' gerekli'); return v.slice(0, max); };

function fareFor(veh, km, pro, s) {
  const b = s['p_' + veh + '_base'], k = s['p_' + veh + '_km'], m = s['p_' + veh + '_min'];
  let f = Math.max(m, b + k * km); if (pro) f *= s.pro_mult; return Math.round(f / 5) * 5;
}
function addLedger(uid, kind, amount, ref) {
  const d = one('SELECT balance FROM drivers WHERE user_id=?', uid); if (!d) return;
  const nb = d.balance + amount; run('UPDATE drivers SET balance=? WHERE user_id=?', nb, uid);
  run('INSERT INTO ledger(user_id,kind,amount,balance,ref,created) VALUES(?,?,?,?,?,?)', uid, kind, amount, nb, ref || '', now());
}
function note(uid, kind, text) { run('INSERT INTO messages(user_id,kind,text,created) VALUES(?,?,?,?)', uid, kind, text, now()); emit([uid], { t: 'msg' }); }

/* ---------- Gerçek zamanlı (SSE) ---------- */
const clients = new Map();
function emit(uids, ev) { const d = 'data: ' + JSON.stringify(ev) + '\n\n'; for (const u of uids) for (const r of clients.get(u) || []) r.write(d); }
const adminIds = () => all("SELECT id FROM users WHERE role='admin'").map(r => r.id);
const driverIds = () => all("SELECT user_id id FROM drivers WHERE status='approved' AND online=1").map(r => r.id);

/* ---------- Sunum modelleri ---------- */
function driverPublic(did) {
  const d = one('SELECT d.*,u.name,u.phone FROM drivers d JOIN users u ON u.id=d.user_id WHERE d.user_id=?', did); if (!d) return null;
  return { id: d.user_id, name: d.name, plate: d.plate, vehicle: d.vehicle, rating: d.rating_cnt ? +(d.rating_sum / d.rating_cnt).toFixed(1) : null, completed: d.completed, pro: !!d.pro, lat: d.lat, lng: d.lng, loc_at: d.loc_at };
}
function orderView(o, role, uid) {
  const v = { id: o.id, code: o.code, status: o.status, pickup: { text: o.pickup_text, lat: o.pickup_lat, lng: o.pickup_lng }, drop: { text: o.drop_text, lat: o.drop_lat, lng: o.drop_lng }, veh: o.veh, km: o.km, fare: o.fare, pay: o.pay, note: o.note, pro: !!o.pro, created: o.created, accepted_at: o.accepted_at, picked_at: o.picked_at, delivered_at: o.delivered_at, rating: o.rating, review: o.review, district: o.district, recv_name: o.recv_name };
  if (role === 'customer' || role === 'admin') { v.pin = (role === 'admin' || o.status !== 'delivered') ? o.pin : null; v.recv_phone = o.recv_phone; }
  if (o.driver_id && (role !== 'driver' || o.driver_id === uid)) { v.driver = driverPublic(o.driver_id); if (role === 'customer' || role === 'admin') { const u = one('SELECT phone FROM users WHERE id=?', o.driver_id); v.driver.phone = u && u.phone; } }
  if (role === 'driver' && o.driver_id === uid) { v.fee = o.fee; const c = one('SELECT name,phone FROM users WHERE id=?', o.customer_id); v.customer = { name: c.name, phone: c.phone }; v.recv_phone = o.recv_phone; }
  if (role === 'admin') { v.fee = o.fee; v.customer_id = o.customer_id; v.driver_id = o.driver_id; }
  return v;
}
function driverStats(did) {
  const d = one('SELECT * FROM drivers WHERE user_id=?', did);
  const tot = d.completed + d.cancels, cancelRate = tot ? d.cancels / tot : 0, rating = d.rating_cnt ? d.rating_sum / d.rating_cnt : null;
  const perf = Math.max(0, Math.min(120, Math.round((100 + d.completed * 1.2 - d.cancels * 6 + (rating ? (rating - 4.5) * 10 : 0)) * 10) / 10));
  return { completed: d.completed, cancels: d.cancels, cancelRate, rating: rating && +rating.toFixed(2), rating_cnt: d.rating_cnt, perf };
}
function proProgress(did) {
  const s = S(), d = one('SELECT * FROM drivers WHERE user_id=?', did), st = driverStats(did);
  const days = d.approved_at ? Math.floor((now() - d.approved_at) / 864e5) : 0;
  const c = [
    { k: 'days', label: `Kayıt süresi ${s.pro_days} gün`, have: days, need: s.pro_days, ok: days >= s.pro_days },
    { k: 'orders', label: `Toplam ${s.pro_orders} sipariş tamamla`, have: st.completed, need: s.pro_orders, ok: st.completed >= s.pro_orders },
    { k: 'rating', label: `Puan ${s.pro_min_rating} ve üzeri`, have: st.rating || 0, need: s.pro_min_rating, ok: st.rating_cnt === 0 ? st.completed >= s.pro_orders : st.rating >= s.pro_min_rating },
    { k: 'cancel', label: 'İptal oranı %20’yi geçmemeli', have: Math.round(st.cancelRate * 100), need: 20, ok: st.cancelRate <= .2 }];
  return { pro: !!d.pro, ok: c.every(x => x.ok), conds: c };
}
const MISSIONS = [{ key: 'm1', title: 'İlk siparişi tamamla', need: 1, bonus: 10 }, { key: 'm3', title: '3 siparişi tamamla', need: 3, bonus: 35 }, { key: 'm10', title: '10 siparişi tamamla', need: 10, bonus: 120 }, { key: 'm25', title: '25 siparişi tamamla', need: 25, bonus: 350 }];

/* ---------- Dış servisler (önbellekli proxy) ---------- */
const cache = new Map(); let lastGeo = 0;
async function ext(url, ttl) {
  const c = cache.get(url); if (c && c.e > now()) return c.v;
  const wait = lastGeo + 1100 - now(); if (url.startsWith(NOMINATIM) && wait > 0) await new Promise(r => setTimeout(r, wait));
  if (url.startsWith(NOMINATIM)) lastGeo = now();
  const r = await fetch(url, { headers: { 'User-Agent': 'SipKurye/1.0 (support@sip.local)', 'Accept-Language': 'tr' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) bad('Harita servisi şu an yanıt vermiyor', 502);
  const v = await r.json(); cache.set(url, { v, e: now() + ttl }); if (cache.size > 800) cache.delete(cache.keys().next().value); return v;
}
async function aiText(system, user) {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-haiku-5-5', max_tokens: 300, system, messages: [{ role: 'user', content: user }] }), signal: AbortSignal.timeout(12000) });
    const j = await r.json(); return j.content && j.content[0] && j.content[0].text;
  } catch { return null; }
}
function ruleVehicle(t) {
  t = t.toLowerCase(); const n = parseInt((t.match(/(\d+)/) || [])[1] || '1', 10);
  if (/(ev taşı|palet|ton\b|inşaat|depo|çok sayıda|tadilat|beyaz eşya seti)/.test(t) || n >= 12) return ['kam', 'Yük büyük görünüyor, hacim ve ağırlık için geniş kasa gerekir.'];
  if (/(buzdolab|çamaşır|bulaşık|koltuk|kanepe|mobilya|dolap|yatak|masa|halı|koli|kutu|valiz|bavul|tv|televizyon)/.test(t) || n >= 4) return ['van', 'Koli ve eşya için kapalı kasa güvenli ve ekonomik.'];
  return ['moto', 'Küçük ve hafif; motosiklet en hızlı ve en uygun fiyatlı seçenek.'];
}

/* ---------- Rotalar ---------- */
const routes = [];
const R = (m, p, roles, fn) => routes.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), roles, fn });

R('GET', '/api/config', null, () => { const s = S(); return { name: 'Şıp', tile: TILE_URL, gmaps: process.env.GOOGLE_MAPS_KEY || '', dev_otp: DEV_OTP, sandbox_pay: ALLOW_SANDBOX_PAY, ist: IST, districts: DISTRICTS, veh: VEH, prices: ['moto', 'van', 'kam'].map(k => ({ k, name: VEH[k], base: s['p_' + k + '_base'], km: s['p_' + k + '_km'], min: s['p_' + k + '_min'] })), fee_rate: s.fee_rate, pro_mult: s.pro_mult, iban: s.iban, iban_name: s.iban_name, support_phone: s.support_phone, min_topup: s.min_topup, ai: !!process.env.ANTHROPIC_API_KEY }; });

/* --- Kimlik doğrulama --- */
R('POST', '/api/auth/otp', null, async ({ body, ip }) => {
  if (WA_ON || SMS_ON) { const t0 = now(), e = (OTP_IP.get(ip) || []).filter(x => x > t0 - 3600000); if (e.length >= 15) bad('Çok fazla istek. Bir saat sonra tekrar dene.', 429); e.push(t0); OTP_IP.set(ip, e); }
  const phone = normPhone(body.phone); if (!phone) bad('Geçerli bir cep telefonu gir (5xx xxx xx xx)');
  const o = one('SELECT * FROM otps WHERE phone=?', phone), t = now();
  if (o && o.win > t && o.sent >= 5) bad('Çok fazla deneme. Bir saat sonra tekrar dene.', 429);
  if (o && o.exp - 240000 > t) bad('Kod az önce gönderildi, 1 dakika bekle.', 429);
  const isRev = REVIEW_PHONES.includes(phone) && /^\d{6}$/.test(REVIEW_CODE), isAdm = ADMIN_PHONES.includes(phone) || isRev, demoAdm = !process.env.ADMIN_PHONES && DEV_OTP && phone === '+905550000000';
  const code = demoAdm ? '123456' : isRev ? REVIEW_CODE : (isAdm && /^\d{6}$/.test(ADMIN_CODE)) ? ADMIN_CODE : String(crypto.randomInt(100000, 1000000));
  const win = o && o.win > t ? o.win : t + 3600000, sent = o && o.win > t ? o.sent + 1 : 1;
  run('INSERT INTO otps(phone,hash,exp,tries,sent,win) VALUES(?,?,?,?,?,?) ON CONFLICT(phone) DO UPDATE SET hash=excluded.hash,exp=excluded.exp,tries=0,sent=excluded.sent,win=excluded.win', phone, hashOtp(phone, code), t + 300000, 0, sent, win);
  if ((WA_ON || SMS_ON) && !isRev) { try { await sendCode(phone, code); } catch { bad('Kod gönderilemedi, biraz sonra tekrar dene', 502); } }
  return { ok: true, phone, dev_code: DEV_OTP && (!isAdm || demoAdm) ? code : undefined };
});
R('POST', '/api/auth/verify', null, ({ body }) => {
  const phone = normPhone(body.phone), code = String(body.code || ''), role = body.role;
  if (!phone || !['customer', 'driver', 'admin'].includes(role)) bad('Geçersiz istek');
  if (role === 'admin' && !ADMIN_PHONES.includes(phone)) bad('Bu numara yönetici değil', 403);
  const o = one('SELECT * FROM otps WHERE phone=?', phone);
  if (!o || o.exp < now()) bad('Kodun süresi doldu, yeniden iste');
  if (o.tries >= 5) bad('Çok fazla hatalı deneme, yeni kod iste', 429);
  if (hashOtp(phone, code) !== o.hash) { run('UPDATE otps SET tries=tries+1 WHERE phone=?', phone); bad('Kod hatalı'); }
  run('DELETE FROM otps WHERE phone=?', phone);
  let u = one('SELECT * FROM users WHERE phone=? AND role=?', phone, role), isNew = false;
  if (!u) {
    isNew = true; const name = str(body.name, 60, 'Ad soyad', false) || null;
    const ref = crypto.randomBytes(3).toString('hex').toUpperCase(); let refBy = null;
    if (body.ref) { const r = one('SELECT u.id,u.phone FROM users u WHERE u.ref_code=?', String(body.ref).toUpperCase()); if (r && r.phone !== phone) refBy = r.id; }
    const id = run('INSERT INTO users(phone,role,name,ref_code,referred_by,created) VALUES(?,?,?,?,?,?)', phone, role, name, ref, refBy, now()).lastInsertRowid;
    if (role === 'driver') run('INSERT INTO drivers(user_id) VALUES(?)', id);
    u = one('SELECT * FROM users WHERE id=?', id);
    note(id, 'sys', 'Şıp’a hoş geldin! Hesabın oluşturuldu.');
  }
  return { token: mkToken(u.id, role), user: { id: u.id, name: u.name, phone: u.phone, role }, is_new: isNew };
});
R('GET', '/api/me', ['customer', 'driver', 'admin'], ({ user }) => {
  const u = one('SELECT id,name,phone,role,ref_code,created FROM users WHERE id=?', user.id);
  const r = { ...u, unread: one('SELECT COUNT(*) c FROM messages WHERE user_id=? AND read=0', u.id).c };
  if (u.role === 'driver') { const d = one('SELECT * FROM drivers WHERE user_id=?', u.id); r.driver = { vehicle: d.vehicle, plate: d.plate, status: d.status, reject_reason: d.reject_reason, docs: Object.keys(JSON.parse(d.docs)), balance: d.balance, online: !!d.online, pro: !!d.pro, ...driverStats(u.id) }; }
  return r;
});
R('PUT', '/api/me', ['customer', 'driver'], ({ user, body }) => { run('UPDATE users SET name=? WHERE id=?', str(body.name, 60, 'Ad soyad'), user.id); return { ok: true }; });

/* --- Sürücü başvurusu --- */
const DOCS = ['kimlik', 'ehliyet', 'ruhsat', 'selfie', 'sabika'];
R('PUT', '/api/driver/profile', ['driver'], ({ user, body }) => {
  const veh = body.vehicle; if (!VEH[veh]) bad('Araç tipi geçersiz');
  const plate = str(body.plate, 12, 'Plaka').toUpperCase().replace(/\s+/g, ' ');
  if (!/^\d{2} ?[A-Z]{1,3} ?\d{2,4}$/.test(plate)) bad('Plaka biçimi geçersiz (örn. 34 ABC 123)');
  const d = one('SELECT status FROM drivers WHERE user_id=?', user.id); if (d.status === 'approved') bad('Onaylı profil değiştirilemez');
  run('UPDATE users SET name=? WHERE id=?', str(body.name, 60, 'Ad soyad'), user.id);
  run('UPDATE drivers SET vehicle=?,plate=? WHERE user_id=?', veh, plate, user.id); return { ok: true };
});
R('POST', '/api/driver/doc', ['driver'], ({ user, body }) => {
  const type = body.type; if (!DOCS.includes(type)) bad('Belge türü geçersiz');
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(body.data || '')); if (!m) bad('Yalnızca JPG/PNG/WEBP fotoğraf yüklenebilir');
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > 4 * 1024 * 1024) bad('Dosya 4 MB’dan büyük olamaz', 413);
  const d = one('SELECT status,docs FROM drivers WHERE user_id=?', user.id); if (d.status === 'approved') bad('Onaylı profil değiştirilemez');
  const f = `${user.id}-${type}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`; fs.writeFileSync(path.join(DATA, 'uploads', f), buf);
  const docs = JSON.parse(d.docs); docs[type] = f; run('UPDATE drivers SET docs=? WHERE user_id=?', JSON.stringify(docs), user.id); return { ok: true, docs: Object.keys(docs) };
});
R('POST', '/api/driver/submit', ['driver'], ({ user }) => {
  const d = one('SELECT d.*,u.name FROM drivers d JOIN users u ON u.id=d.user_id WHERE d.user_id=?', user.id);
  if (d.status === 'approved') bad('Hesabın zaten onaylı'); if (!d.plate || !d.name) bad('Önce profil bilgilerini tamamla');
  const docs = JSON.parse(d.docs), miss = DOCS.filter(x => !docs[x]); if (miss.length) bad('Eksik belgeler: ' + miss.join(', '));
  run("UPDATE drivers SET status='pending',reject_reason=NULL,submitted_at=? WHERE user_id=?", now(), user.id);
  emit(adminIds(), { t: 'admin' }); return { ok: true };
});

/* --- Sürücü operasyon --- */
function needApproved(uid) { const d = one('SELECT * FROM drivers WHERE user_id=?', uid); if (d.status !== 'approved') bad('Hesabın henüz onaylanmadı', 403); return d; }
R('POST', '/api/driver/online', ['driver'], ({ user, body }) => { needApproved(user.id); run('UPDATE drivers SET online=? WHERE user_id=?', body.online ? 1 : 0, user.id); emit(adminIds(), { t: 'admin' }); return { ok: true }; });
R('POST', '/api/driver/location', ['driver'], ({ user, body }) => {
  const la = num(body.lat, -90, 90), ln = num(body.lng, -180, 180); run('UPDATE drivers SET lat=?,lng=?,loc_at=? WHERE user_id=?', la, ln, now(), user.id);
  const j = one("SELECT id,customer_id FROM orders WHERE driver_id=? AND status IN ('accepted','picked')", user.id);
  if (j) emit([j.customer_id], { t: 'loc', id: j.id, lat: la, lng: ln }); return { ok: true };
});
R('GET', '/api/driver/orders', ['driver'], ({ user, q }) => {
  const d = needApproved(user.id), lat = +q.lat || d.lat, lng = +q.lng || d.lng;
  const rows = all("SELECT * FROM orders WHERE status='open' ORDER BY created DESC LIMIT 80").map(o => {
    const v = orderView(o, 'driver', user.id); delete v.pin; v.dist_to_pickup = lat != null && lng != null ? +hav(lat, lng, o.pickup_lat, o.pickup_lng).toFixed(1) : null;
    v.locked = !!o.pro && !d.pro; v.wrong_vehicle = o.veh !== d.vehicle; const b = one('SELECT amount,status FROM bids WHERE order_id=? AND driver_id=?', o.id, user.id); v.my_bid = b || null; return v;
  });
  return { orders: rows, online: !!d.online, vehicle: d.vehicle, pro: !!d.pro };
});
R('GET', '/api/driver/job', ['driver'], ({ user }) => { const o = one("SELECT * FROM orders WHERE driver_id=? AND status IN ('accepted','picked') ORDER BY id DESC", user.id); return { job: o ? orderView(o, 'driver', user.id) : null }; });
R('GET', '/api/driver/history', ['driver'], ({ user }) => ({ orders: all('SELECT * FROM orders WHERE driver_id=? ORDER BY id DESC LIMIT 60', user.id).map(o => orderView(o, 'driver', user.id)) }));

function assign(o, did, fare) {
  const s = S(), d = one('SELECT * FROM drivers WHERE user_id=?', did);
  if (d.status !== 'approved') bad('Sürücü onaylı değil', 403);
  if (d.vehicle !== o.veh) bad(`Bu sipariş ${VEH[o.veh]} gerektiriyor`, 409);
  if (o.pro && !d.pro) bad('Bu bir Pro sipariş; Pro üyelik gerekir', 403);
  if (one("SELECT id FROM orders WHERE driver_id=? AND status IN ('accepted','picked')", did)) bad('Önce devam eden siparişini bitir', 409);
  const fee = Math.max(1, Math.round(fare * s.fee_rate / 100));
  if (d.balance < fee) bad(`Bakiye yetersiz. Teknik hizmet bedeli ${fee} TL, bakiyen ${d.balance} TL.`, 402);
  addLedger(did, 'fee', -fee, 'ŞP' + o.code);
  run("UPDATE orders SET status='accepted',driver_id=?,fare=?,fee=?,accepted_at=? WHERE id=? AND status='open'", did, fare, fee, now(), o.id);
  run("UPDATE bids SET status=CASE WHEN driver_id=? THEN 'accepted' ELSE 'rejected' END WHERE order_id=?", did, o.id);
  const u = one('SELECT name FROM users WHERE id=?', did);
  note(o.customer_id, 'ord', `${u.name || 'Sürücü'} siparişini kabul etti (${o.code}).`);
  emit([o.customer_id, did, ...driverIds(), ...adminIds()], { t: 'order', id: o.id }); emit(driverIds(), { t: 'orders' });
}
R('POST', '/api/orders/:id/accept', ['driver'], ({ user, p }) => tx(() => { const o = one('SELECT * FROM orders WHERE id=?', p.id); if (!o || o.status !== 'open') bad('Sipariş artık müsait değil', 409); const d = needApproved(user.id); if (!d.online) bad('Önce çevrimiçi ol', 409); assign(o, user.id, o.fare); return { ok: true }; }));
R('POST', '/api/orders/:id/bid', ['driver'], ({ user, p, body }) => {
  const o = one('SELECT * FROM orders WHERE id=?', p.id); if (!o || o.status !== 'open') bad('Sipariş artık müsait değil', 409); const d = needApproved(user.id);
  if (o.veh !== d.vehicle) bad('Aracın bu siparişe uygun değil', 409); if (o.pro && !d.pro) bad('Pro üyelik gerekir', 403);
  const s = S(), amt = Math.round(num(body.amount, 1, 100000, 'Teklif')), lo = Math.round(o.fare * (1 - s.bid_pct / 100)), hi = Math.round(o.fare * (1 + s.bid_pct / 100));
  if (amt < lo || amt > hi) bad(`Teklif ${lo}–${hi} TL arasında olmalı`);
  run("INSERT INTO bids(order_id,driver_id,amount,status,created) VALUES(?,?,?,'pending',?) ON CONFLICT(order_id,driver_id) DO UPDATE SET amount=excluded.amount,status='pending',created=excluded.created", o.id, user.id, amt, now());
  note(o.customer_id, 'ord', `Siparişin için ${amt} TL teklif geldi (${o.code}).`); emit([o.customer_id], { t: 'order', id: o.id }); return { ok: true };
});
R('POST', '/api/orders/:id/pickup', ['driver'], ({ user, p }) => { const o = one('SELECT * FROM orders WHERE id=? AND driver_id=?', p.id, user.id); if (!o || o.status !== 'accepted') bad('Sipariş uygun durumda değil', 409); run("UPDATE orders SET status='picked',picked_at=? WHERE id=?", now(), o.id); note(o.customer_id, 'ord', `Yükün alındı, yola çıkıldı (${o.code}).`); emit([o.customer_id, user.id, ...adminIds()], { t: 'order', id: o.id }); return { ok: true }; });
function refCustomers(id) { return one("SELECT COUNT(DISTINCT u.id) n FROM users u JOIN orders o ON o.customer_id=u.id AND o.status='delivered' WHERE u.referred_by=? AND u.role='customer'", id).n; }
function refTier(n, s) { return n >= s.ref_n3 ? s.ref_share3 : n >= s.ref_n2 ? s.ref_share2 : s.ref_share; }
function payRefShare(o, did) {
  const c = one('SELECT referred_by FROM users WHERE id=?', o.customer_id); if (!c || !c.referred_by || c.referred_by === did) return;
  const r = one("SELECT u.id FROM users u JOIN drivers d ON d.user_id=u.id WHERE u.id=? AND u.role='driver' AND d.status='approved'", c.referred_by); if (!r) return;
  const s = S(), amt = Math.round((o.fee || 0) * refTier(refCustomers(r.id), s) / 100); if (amt < 1) return;
  addLedger(r.id, 'passive', amt, 'ŞP' + o.code); note(r.id, 'dsc', `Davet gelirin: +${amt} TL. Getirdiğin müşteri sipariş verdi (${o.code}).`);
}
R('POST', '/api/orders/:id/deliver', ['driver'], ({ user, p, body }) => tx(() => {
  const o = one('SELECT * FROM orders WHERE id=? AND driver_id=?', p.id, user.id); if (!o || o.status !== 'picked') bad('Sipariş uygun durumda değil', 409);
  if (String(body.pin) !== o.pin) bad('PIN kodu hatalı');
  run("UPDATE orders SET status='delivered',delivered_at=? WHERE id=?", now(), o.id); run('UPDATE drivers SET completed=completed+1 WHERE user_id=?', user.id);
  const d = one('SELECT completed FROM drivers WHERE user_id=?', user.id), u = one('SELECT referred_by FROM users WHERE id=?', user.id);
  if (d.completed === 1 && u.referred_by) { const s = S(); if (!one('SELECT 1 FROM claims WHERE user_id=? AND key=?', u.referred_by, 'ref' + user.id)) { run('INSERT INTO claims VALUES(?,?,?)', u.referred_by, 'ref' + user.id, now()); const rb = one('SELECT role FROM users WHERE id=?', u.referred_by); if (rb.role === 'driver') { addLedger(u.referred_by, 'bonus', s.ref_bonus, 'Davet bonusu'); note(u.referred_by, 'dsc', `Davet bonusu: ${s.ref_bonus} TL bakiyene eklendi.`); } } }
  payRefShare(o, user.id);
  note(o.customer_id, 'ord', `Teslimat tamamlandı (${o.code}). Sürücüyü puanlamayı unutma.`); note(user.id, 'ord', `Teslimat tamamlandı: ${o.fare} TL (${o.code}).`);
  emit([o.customer_id, user.id, ...adminIds()], { t: 'order', id: o.id }); return { ok: true };
}));
R('POST', '/api/orders/:id/driver-cancel', ['driver'], ({ user, p }) => tx(() => {
  const o = one('SELECT * FROM orders WHERE id=? AND driver_id=?', p.id, user.id); if (!o || o.status !== 'accepted') bad('Yük alındıktan sonra iptal edilemez; destekle iletişime geç', 409);
  addLedger(user.id, 'refund', o.fee, 'İptal iadesi ' + o.code); run('UPDATE drivers SET cancels=cancels+1 WHERE user_id=?', user.id);
  run("UPDATE orders SET status='open',driver_id=NULL,fee=0,accepted_at=NULL WHERE id=?", o.id); run("UPDATE bids SET status='rejected' WHERE order_id=? AND driver_id=?", o.id, user.id);
  note(o.customer_id, 'ord', `Sürücü siparişi bıraktı, yeniden sürücü aranıyor (${o.code}).`); emit([o.customer_id, user.id, ...driverIds()], { t: 'order', id: o.id }); emit(driverIds(), { t: 'orders' }); return { ok: true };
}));

/* --- Müşteri siparişleri --- */
R('POST', '/api/quote', ['customer'], async ({ body }) => {
  const a = body.pickup || {}, b = body.drop || {}; const s = S();
  num(a.lat, -90, 90); num(a.lng, -180, 180); num(b.lat, -90, 90); num(b.lng, -180, 180);
  if (s.istanbul_only && (!inIst(a.lat, a.lng) || !inIst(b.lat, b.lng))) bad('Şimdilik yalnızca İstanbul içi taşıma yapıyoruz');
  const h = hav(a.lat, a.lng, b.lat, b.lng); let km = +body.km; if (!isFinite(km) || km < h * .95 || km > h * 3 + 2) km = h * 1.35; km = Math.max(1, +km.toFixed(1));
  return { km, items: ['moto', 'van', 'kam'].map(k => ({ k, name: VEH[k], fare: fareFor(k, km, false, s), pro_fare: fareFor(k, km, true, s), eta: Math.round(km / { moto: 28, van: 24, kam: 22 }[k] * 60) + 8 })) };
});
R('POST', '/api/orders', ['customer'], ({ user, body }) => {
  const s = S(), a = body.pickup || {}, b = body.drop || {}, veh = body.veh; if (!VEH[veh]) bad('Araç tipi geçersiz');
  const pl = num(a.lat, -90, 90), pg = num(a.lng, -180, 180), dl = num(b.lat, -90, 90), dg = num(b.lng, -180, 180);
  if (s.istanbul_only && (!inIst(pl, pg) || !inIst(dl, dg))) bad('Şimdilik yalnızca İstanbul içi taşıma yapıyoruz');
  const h = hav(pl, pg, dl, dg); if (h < .05) bad('Alış ve teslim noktası aynı olamaz');
  let km = +body.km; if (!isFinite(km) || km < h * .95 || km > h * 3 + 2) km = h * 1.35; km = Math.max(1, +km.toFixed(1));
  if (one("SELECT COUNT(*) c FROM orders WHERE customer_id=? AND status IN ('open','accepted','picked')", user.id).c >= 3) bad('En fazla 3 aktif siparişin olabilir', 409);
  const pro = body.pro ? 1 : 0, fare = fareFor(veh, km, pro, s), pay = 'cash'; /* Online kart ödemesi için ödeme altyapısı bağlanınca açılacak */
  const code = String(crypto.randomInt(100000, 999999)), pin = String(crypto.randomInt(1000, 10000));
  const id = run('INSERT INTO orders(code,customer_id,status,pickup_text,pickup_lat,pickup_lng,drop_text,drop_lat,drop_lng,veh,km,fare,pay,note,recv_name,recv_phone,pin,pro,created,district) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    code, user.id, 'open', str(a.text, 200, 'Alış adresi'), pl, pg, str(b.text, 200, 'Teslim adresi'), dl, dg, veh, km, fare, pay, str(body.note, 300, '', false), str(body.recv_name, 60, '', false), str(body.recv_phone, 20, '', false), pin, pro, now(), nearest(pl, pg)).lastInsertRowid;
  emit(driverIds(), { t: 'orders', new: id }); emit(adminIds(), { t: 'admin' }); return { id, code, fare };
});
R('GET', '/api/orders', ['customer'], ({ user }) => ({ orders: all('SELECT * FROM orders WHERE customer_id=? ORDER BY id DESC LIMIT 60', user.id).map(o => orderView(o, 'customer', user.id)) }));
R('GET', '/api/orders/:id', ['customer', 'driver', 'admin'], ({ user, p }) => {
  const o = one('SELECT * FROM orders WHERE id=?', p.id); if (!o) bad('Sipariş bulunamadı', 404);
  if (user.role === 'customer' && o.customer_id !== user.id) bad('Yetkisiz', 403);
  if (user.role === 'driver' && o.driver_id !== user.id && o.status !== 'open') bad('Yetkisiz', 403);
  const v = orderView(o, user.role, user.id);
  if (user.role === 'customer') v.bids = all("SELECT b.id,b.amount,b.driver_id FROM bids b WHERE b.order_id=? AND b.status='pending' ORDER BY b.amount", o.id).map(b => ({ id: b.id, amount: b.amount, driver: driverPublic(b.driver_id) }));
  if (user.role === 'driver' && o.status === 'open') { const d = one('SELECT * FROM drivers WHERE user_id=?', user.id); v.locked = !!o.pro && !d.pro; v.wrong_vehicle = o.veh !== d.vehicle; v.my_bid = one('SELECT amount,status FROM bids WHERE order_id=? AND driver_id=?', o.id, user.id) || null; delete v.pin; }
  return v;
});
R('POST', '/api/orders/:id/cancel', ['customer'], ({ user, p }) => tx(() => {
  const o = one('SELECT * FROM orders WHERE id=? AND customer_id=?', p.id, user.id); if (!o) bad('Sipariş bulunamadı', 404);
  if (!['open', 'accepted'].includes(o.status)) bad('Yük alındıktan sonra iptal edilemez', 409);
  if (o.driver_id) { addLedger(o.driver_id, 'refund', o.fee, 'Müşteri iptali ' + o.code); note(o.driver_id, 'ord', `Müşteri siparişi iptal etti (${o.code}). Hizmet bedeli iade edildi.`); }
  run("UPDATE orders SET status='cancelled',cancel_by='customer' WHERE id=?", o.id); emit([user.id, o.driver_id, ...driverIds(), ...adminIds()].filter(Boolean), { t: 'order', id: o.id }); emit(driverIds(), { t: 'orders' }); return { ok: true };
}));
R('POST', '/api/orders/:id/accept-bid/:bid', ['customer'], ({ user, p }) => tx(() => {
  const o = one('SELECT * FROM orders WHERE id=? AND customer_id=?', p.id, user.id); if (!o || o.status !== 'open') bad('Sipariş artık müsait değil', 409);
  const b = one("SELECT * FROM bids WHERE id=? AND order_id=? AND status='pending'", p.bid, o.id); if (!b) bad('Teklif geçerli değil', 404);
  const d = one('SELECT online FROM drivers WHERE user_id=?', b.driver_id); if (!d) bad('Sürücü bulunamadı', 404);
  try { assign(o, b.driver_id, b.amount); } catch (e) { if (e instanceof HttpErr && e.code === 402) { run("UPDATE bids SET status='rejected' WHERE id=?", b.id); bad('Bu sürücü şu an teklifi onaylayamıyor, başka teklif seç', 409); } throw e; }
  return { ok: true };
}));
R('POST', '/api/orders/:id/rate', ['customer'], ({ user, p, body }) => tx(() => {
  const o = one('SELECT * FROM orders WHERE id=? AND customer_id=?', p.id, user.id); if (!o || o.status !== 'delivered') bad('Sipariş teslim edilmedi', 409); if (o.rating) bad('Zaten puanladın', 409);
  const st = Math.round(num(body.stars, 1, 5, 'Puan')); run('UPDATE orders SET rating=?,review=? WHERE id=?', st, str(body.review, 300, '', false), o.id);
  run('UPDATE drivers SET rating_sum=rating_sum+?,rating_cnt=rating_cnt+1 WHERE user_id=?', st, o.driver_id); return { ok: true };
}));
R('POST', '/api/ai/suggest', ['customer'], async ({ body }) => {
  const t = str(body.text, 400, 'Yük açıklaması'); let [veh, why] = ruleVehicle(t);
  const r = await aiText('Sen İstanbul kurye/panelvan platformunun asistanısın. Yük tarifine göre sadece şu JSON ile yanıt ver: {"veh":"moto|van|kam","why":"tek kısa Türkçe cümle"}. moto: evrak/küçük paket (20 kg altı), van: koli/mobilya/küçük beyaz eşya (800 kg altı), kam: büyük/ağır/çok sayıda yük.', t);
  if (r) { try { const j = JSON.parse(r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1)); if (VEH[j.veh]) { veh = j.veh; why = String(j.why).slice(0, 200); } } catch { } }
  return { veh, why, ai: !!r };
});

/* --- Coğrafya proxy --- */
const HERE_KEY = process.env.HERE_API_KEY || '';
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function flexDecode(str) {
  let i = 0; const rd = () => { let r = 0, sh = 0, c; do { c = ABC.indexOf(str[i++]); if (c < 0) throw new Error('poly'); r |= (c & 31) << sh; sh += 5; } while (c & 32); return r; };
  const sg = v => (v & 1) ? ~(v >> 1) : (v >> 1);
  rd(); const hdr = rd(), prec = hdr & 15, third = (hdr >> 4) & 7, f = 10 ** prec; let la = 0, ln = 0; const out = [];
  while (i < str.length) { la += sg(rd()); ln += sg(rd()); if (third) rd(); out.push([la / f, ln / f]); }
  return out;
}
function hereText(a, label) {
  const t = [[a.street, a.houseNumber].filter(Boolean).join(' '), a.district || a.subdistrict, a.city].filter(Boolean).join(', ');
  return t || String(label || '').replace(/, Türkiye$/, '');
}
R('GET', '/api/geo/search', ['customer', 'driver', 'admin'], async ({ q }) => {
  const s = str(q.q, 100, 'Arama'); if (s.length < 3) return { results: [] };
  if (HERE_KEY) {
    try {
      const j = await ext(`https://geocode.search.hereapi.com/v1/geocode?q=${encodeURIComponent(s)}&in=countryCode:TUR&at=41.0082,28.9784&limit=8&lang=tr&apiKey=${HERE_KEY}`, 6 * 3600e3);
      const res = (j.items || []).filter(x => x.position && inIst(x.position.lat, x.position.lng)).slice(0, 6).map(x => ({ text: hereText(x.address || {}, x.title), full: (x.address && x.address.label) || x.title, lat: x.position.lat, lng: x.position.lng }));
      if (res.length) return { results: res };
    } catch { }
  }
  const j = await ext(`${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=tr&viewbox=${IST.lng[0]},${IST.lat[1]},${IST.lng[1]},${IST.lat[0]}&bounded=1&q=${encodeURIComponent(s)}`, 6 * 3600e3);
  return { results: j.map(r => ({ text: r.display_name.split(',').slice(0, 3).join(',').trim(), full: r.display_name, lat: +r.lat, lng: +r.lon })) };
});
R('GET', '/api/geo/reverse', ['customer', 'driver', 'admin'], async ({ q }) => {
  const la = num(q.lat, -90, 90), ln = num(q.lng, -180, 180);
  if (HERE_KEY) {
    try { const j = await ext(`https://revgeocode.search.hereapi.com/v1/revgeocode?at=${la.toFixed(5)},${ln.toFixed(5)}&lang=tr&limit=1&apiKey=${HERE_KEY}`, 24 * 3600e3); const x = j.items && j.items[0]; if (x) { const t = hereText(x.address || {}, x.title); if (t) return { text: t }; } } catch { }
  }
  try { const j = await ext(`${NOMINATIM}/reverse?format=jsonv2&zoom=18&lat=${la.toFixed(5)}&lon=${ln.toFixed(5)}`, 24 * 3600e3); const a = j.address || {}; const t = [[a.road, a.house_number].filter(Boolean).join(' '), a.suburb || a.neighbourhood, a.city_district || a.town].filter(Boolean).join(', '); return { text: t || (j.display_name || '').split(',').slice(0, 3).join(',') || `${nearest(la, ln)} (${la.toFixed(4)}, ${ln.toFixed(4)})` }; }
  catch { return { text: `${nearest(la, ln)} (${la.toFixed(4)}, ${ln.toFixed(4)})` }; }
});
R('GET', '/api/geo/route', ['customer', 'driver', 'admin'], async ({ q }) => {
  const a = [num(q.alat, -90, 90), num(q.alng, -180, 180)], b = [num(q.blat, -90, 90), num(q.blng, -180, 180)];
  if (HERE_KEY) {
    try { const j = await ext(`https://router.hereapi.com/v8/routes?transportMode=car&origin=${a[0]},${a[1]}&destination=${b[0]},${b[1]}&return=polyline,summary&apiKey=${HERE_KEY}`, 3600e3); const sec = j.routes && j.routes[0] && j.routes[0].sections && j.routes[0].sections[0]; if (sec) return { km: +(sec.summary.length / 1000).toFixed(1), min: Math.round(sec.summary.duration / 60), coords: flexDecode(sec.polyline) }; } catch { }
  }
  try { const j = await ext(`${OSRM}/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`, 3600e3); const r = j.routes && j.routes[0]; if (!r) throw 0; return { km: +(r.distance / 1000).toFixed(1), min: Math.round(r.duration / 60), coords: r.geometry.coordinates.map(c => [c[1], c[0]]) }; }
  catch { const h = hav(a[0], a[1], b[0], b[1]) * 1.35; return { km: +h.toFixed(1), min: Math.round(h / 28 * 60), coords: [a, b], approx: true }; }
});

R('POST', '/api/me/delete', ['customer', 'driver'], ({ user, body }) => {
  if (body.confirm !== true) bad('Onay gerekli');
  if (one("SELECT COUNT(*) n FROM orders WHERE (customer_id=? OR driver_id=?) AND status IN ('open','accepted','picked')", user.id, user.id).n) bad('Devam eden siparişin var. Önce onu tamamla veya iptal et.');
  const dr = one('SELECT balance FROM drivers WHERE user_id=?', user.id);
  if (dr && dr.balance > 0) bad(`Bakiyende ${dr.balance} ₺ var. Önce çekim talebi oluştur ya da destekle iletişime geç.`);
  if (one("SELECT COUNT(*) n FROM withdrawals WHERE user_id=? AND status='pending'", user.id).n || one("SELECT COUNT(*) n FROM topups WHERE user_id=? AND status='pending'", user.id).n) bad('Bekleyen bakiye işleminin var. Sonuçlanınca tekrar dene.');
  tx(() => {
    for (const f of fs.readdirSync(path.join(DATA, 'uploads'))) if (f.startsWith(user.id + '-')) { try { fs.unlinkSync(path.join(DATA, 'uploads', f)); } catch { } }
    run("UPDATE users SET name='Silinen hesap', phone=?, ref_code=NULL WHERE id=?", 'silindi-' + user.id, user.id);
    if (dr) run("UPDATE drivers SET plate='', docs='{}', status='deleted', online=0, lat=NULL, lng=NULL WHERE user_id=?", user.id);
    run('DELETE FROM messages WHERE user_id=?', user.id); run('DELETE FROM support WHERE user_id=?', user.id);
  });
  return { ok: true };
});
/* --- Cüzdan, bonus, mesaj --- */
R('GET', '/api/wallet', ['driver'], ({ user }) => {
  const d = one('SELECT balance FROM drivers WHERE user_id=?', user.id);
  return { balance: d.balance, ledger: all('SELECT kind,amount,balance,ref,created FROM ledger WHERE user_id=? ORDER BY id DESC LIMIT 50', user.id), topups: all('SELECT id,amount,method,status,created FROM topups WHERE user_id=? ORDER BY id DESC LIMIT 10', user.id), withdrawals: all('SELECT id,amount,status,created FROM withdrawals WHERE user_id=? ORDER BY id DESC LIMIT 10', user.id) };
});
R('POST', '/api/wallet/topup', ['driver'], ({ user, body }) => {
  needApproved(user.id); const s = S(), amt = Math.round(num(body.amount, s.min_topup, 50000, 'Tutar'));
  if (body.method === 'sandbox') { if (!ALLOW_SANDBOX_PAY) bad('Kart ile ödeme henüz aktif değil. Havale/EFT ile yükleyebilirsin.', 403); return tx(() => { run("INSERT INTO topups(user_id,amount,method,status,created,done) VALUES(?,?,?,?,?,?)", user.id, amt, 'sandbox', 'approved', now(), now()); addLedger(user.id, 'topup', amt, 'Test ödemesi'); return { ok: true, credited: true }; }); }
  const id = run("INSERT INTO topups(user_id,amount,method,status,note,created) VALUES(?,?,?,?,?,?)", user.id, amt, 'havale', 'pending', str(body.note, 100, '', false), now()).lastInsertRowid;
  emit(adminIds(), { t: 'admin' }); return { ok: true, id, credited: false };
});
R('POST', '/api/wallet/withdraw', ['driver'], ({ user, body }) => tx(() => {
  const d = needApproved(user.id), amt = Math.round(num(body.amount, 100, 100000, 'Tutar')), iban = str(body.iban, 40, 'IBAN').replace(/\s+/g, '').toUpperCase();
  if (!/^TR\d{24}$/.test(iban)) bad('IBAN geçersiz (TR ile başlayan 26 hane)'); if (amt > d.balance) bad('Bakiye yetersiz');
  addLedger(user.id, 'withdraw', -amt, 'Çekim talebi'); run("INSERT INTO withdrawals(user_id,amount,iban,created) VALUES(?,?,?,?)", user.id, amt, iban, now()); emit(adminIds(), { t: 'admin' }); return { ok: true };
}));
R('GET', '/api/bonus', ['driver'], ({ user }) => {
  const st = driverStats(user.id), claimed = new Set(all('SELECT key FROM claims WHERE user_id=?', user.id).map(r => r.key));
  const refs = all("SELECT u.id,u.name,d.completed FROM users u JOIN drivers d ON d.user_id=u.id WHERE u.referred_by=?", user.id);
  return { completed: st.completed, missions: MISSIONS.map(m => ({ ...m, claimed: claimed.has(m.key), ready: st.completed >= m.need && !claimed.has(m.key) })), invited: refs.length, ref_bonus: S().ref_bonus, ...(() => { const s = S(), n = refCustomers(user.id), t = refTier(n, s), nx = n < s.ref_n2 ? [s.ref_n2, s.ref_share2] : n < s.ref_n3 ? [s.ref_n3, s.ref_share3] : null; return { cust_active: n, cust_total: one("SELECT COUNT(*) n FROM users WHERE referred_by=? AND role='customer'", user.id).n, share: t, next_n: nx && nx[0], next_share: nx && nx[1], fee_rate: s.fee_rate, passive: one("SELECT COALESCE(SUM(amount),0) s FROM ledger WHERE user_id=? AND kind='passive'", user.id).s }; })(), earned: one("SELECT COALESCE(SUM(amount),0) s FROM ledger WHERE user_id=? AND kind='bonus'", user.id).s };
});
R('POST', '/api/bonus/claim', ['driver'], ({ user, body }) => tx(() => {
  const m = MISSIONS.find(x => x.key === body.key); if (!m) bad('Görev bulunamadı'); const st = driverStats(user.id);
  if (st.completed < m.need) bad('Görev henüz tamamlanmadı'); if (one('SELECT 1 FROM claims WHERE user_id=? AND key=?', user.id, m.key)) bad('Ödül zaten alındı', 409);
  run('INSERT INTO claims VALUES(?,?,?)', user.id, m.key, now()); addLedger(user.id, 'bonus', m.bonus, m.title); return { ok: true, bonus: m.bonus };
}));
R('POST', '/api/driver/pro', ['driver'], ({ user }) => { needApproved(user.id); const pp = proProgress(user.id); if (!pp.ok) bad('Pro koşulları henüz tamamlanmadı'); run('UPDATE drivers SET pro=1 WHERE user_id=?', user.id); note(user.id, 'sys', 'Pro üyeliğin aktif! Pro siparişleri alabilirsin.'); return { ok: true }; });
R('GET', '/api/driver/pro', ['driver'], ({ user }) => proProgress(user.id));
R('GET', '/api/heat', ['driver', 'admin'], () => {
  const rows = all('SELECT district d, COUNT(*) c, SUM(CASE WHEN status=\'open\' THEN 1 ELSE 0 END) o FROM orders WHERE created>? GROUP BY district', now() - 6 * 3600e3), m = {}; rows.forEach(r => m[r.d] = r.c + r.o * 2);
  const h = new Date().getUTCHours() + 3, peak = (h >= 7 && h <= 10) || (h >= 17 && h <= 20) ? 0.12 : 0, base = { 'Kadıköy': .7, 'Beşiktaş': .65, 'Şişli': .65, 'Levent': .7, 'Maslak': .55, 'Fatih': .5, 'Bakırköy': .45, 'Ataşehir': .45, 'Üsküdar': .4, 'Ümraniye': .35, 'Beyoğlu': .6, 'Esenyurt': .25 };
  const mx = Math.max(5, ...Object.values(m));
  return { zones: Object.entries(DISTRICTS).map(([k, v]) => ({ name: k, lat: v[0], lng: v[1], level: Math.min(1, (base[k] || .25) * .5 + peak + (m[k] || 0) / mx * .6), open: (rows.find(r => r.d === k) || {}).o || 0 })) };
});
R('GET', '/api/messages', ['customer', 'driver'], ({ user }) => { const r = all('SELECT id,kind,text,created,read FROM messages WHERE user_id=? ORDER BY id DESC LIMIT 60', user.id); run('UPDATE messages SET read=1 WHERE user_id=?', user.id); return { messages: r }; });
R('GET', '/api/support', ['customer', 'driver'], ({ user }) => ({ messages: all('SELECT who,text,created FROM support WHERE user_id=? ORDER BY id DESC LIMIT 40', user.id).reverse() }));
R('POST', '/api/support', ['customer', 'driver'], async ({ user, body }) => {
  const t = str(body.text, 500, 'Mesaj'); run('INSERT INTO support(user_id,who,text,created) VALUES(?,?,?,?)', user.id, 'user', t, now());
  const l = t.toLowerCase(), s = S(); let r;
  if (/bedel|komisyon|ücret|hizmet/.test(l)) r = `Teknik hizmet bedeli şu an %${s.fee_rate}. Sürücü siparişi kabul ettiğinde ücretten, bakiyesinden düşer.`;
  else if (/bakiye|yükle|havale|eft|iban/.test(l)) r = `Bakiye yüklemek için Hesabım › Bakiye bölümünden Havale/EFT talebi oluştur. Yönetim onaylayınca bakiyene eklenir.`;
  else if (/pro/.test(l)) r = `Pro üyelik için ${s.pro_orders} sipariş, ${s.pro_days} gün ve ${s.pro_min_rating}+ puan gerekir. Pro siparişlerde navlun %${Math.round((s.pro_mult - 1) * 100)} daha yüksektir.`;
  else if (/iptal/.test(l)) r = 'Yük alınmadan önce sipariş iptal edilebilir. Sürücü iptal ederse sipariş yeniden havuza düşer.';
  else if (/pin|teslim/.test(l)) r = 'Teslimatta müşterinin siparişte gördüğü 4 haneli PIN kodu sürücüye söylenir. Bu kod olmadan teslimat tamamlanmaz.';
  else r = null;
  const ai = r ? null : await aiText(`Sen Şıp (İstanbul kurye/panelvan taşıma platformu) müşteri destek asistanısın. Kısa, nazik, Türkçe yanıt ver. Bilmediğin şeyi uydurma, "destek ekibine ileteceğim" de. Teknik hizmet bedeli %${s.fee_rate}.`, t);
  const out = r || ai || 'Mesajını destek ekibine ilettim, en kısa sürede dönüş yapacağız.';
  run('INSERT INTO support(user_id,who,text,created) VALUES(?,?,?,?)', user.id, 'bot', out, now()); emit(adminIds(), { t: 'admin' }); return { reply: out };
});

/* --- Yönetim --- */
const ADM = ['admin'];
R('GET', '/api/admin/stats', ADM, () => {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); const t0 = d0.getTime();
  const days = []; for (let i = 6; i >= 0; i--) { const a = t0 - i * 864e5; days.push({ d: new Date(a).toLocaleDateString('tr-TR', { weekday: 'short' }), n: one('SELECT COUNT(*) c FROM orders WHERE created>=? AND created<?', a, a + 864e5).c, rev: one("SELECT COALESCE(SUM(fee),0) s FROM orders WHERE accepted_at>=? AND accepted_at<?", a, a + 864e5).s }); }
  return { orders_total: one('SELECT COUNT(*) c FROM orders').c, orders_today: one('SELECT COUNT(*) c FROM orders WHERE created>=?', t0).c, open: one("SELECT COUNT(*) c FROM orders WHERE status='open'").c, active: one("SELECT COUNT(*) c FROM orders WHERE status IN ('accepted','picked')").c, delivered: one("SELECT COUNT(*) c FROM orders WHERE status='delivered'").c,
    gmv: one("SELECT COALESCE(SUM(fare),0) s FROM orders WHERE status IN ('accepted','picked','delivered')").s, fee_total: one("SELECT COALESCE(SUM(fee),0) s FROM orders WHERE status IN ('accepted','picked','delivered')").s, fee_today: one('SELECT COALESCE(SUM(fee),0) s FROM orders WHERE accepted_at>=? AND status IN (\'accepted\',\'picked\',\'delivered\')', t0).s,
    drivers_online: one('SELECT COUNT(*) c FROM drivers WHERE online=1').c, drivers_total: one("SELECT COUNT(*) c FROM drivers WHERE status='approved'").c, drivers_pending: one("SELECT COUNT(*) c FROM drivers WHERE status='pending'").c, customers: one("SELECT COUNT(*) c FROM users WHERE role='customer'").c,
    topups_pending: one("SELECT COUNT(*) c FROM topups WHERE status='pending'").c, withdrawals_pending: one("SELECT COUNT(*) c FROM withdrawals WHERE status='pending'").c, balances: one('SELECT COALESCE(SUM(balance),0) s FROM drivers').s, days };
});
R('GET', '/api/admin/drivers', ADM, ({ q }) => ({ drivers: all('SELECT d.*,u.name,u.phone,u.created FROM drivers d JOIN users u ON u.id=d.user_id' + (q.status ? ' WHERE d.status=?' : '') + ' ORDER BY d.submitted_at DESC, u.created DESC LIMIT 200', ...(q.status ? [q.status] : [])).map(d => ({ id: d.user_id, name: d.name, phone: d.phone, vehicle: d.vehicle, plate: d.plate, status: d.status, reject_reason: d.reject_reason, docs: Object.keys(JSON.parse(d.docs)), balance: d.balance, online: !!d.online, pro: !!d.pro, completed: d.completed, rating: d.rating_cnt ? +(d.rating_sum / d.rating_cnt).toFixed(1) : null, lat: d.lat, lng: d.lng, loc_at: d.loc_at, submitted_at: d.submitted_at })) }));
R('POST', '/api/admin/drivers/:id/approve', ADM, ({ p }) => tx(() => { const d = one('SELECT * FROM drivers WHERE user_id=?', p.id); if (!d) bad('Bulunamadı', 404); const s = S(); run("UPDATE drivers SET status='approved',reject_reason=NULL,approved_at=? WHERE user_id=?", now(), p.id); if (!one('SELECT 1 FROM claims WHERE user_id=? AND key=?', p.id, 'welcome')) { run('INSERT INTO claims VALUES(?,?,?)', p.id, 'welcome', now()); if (s.welcome_bonus > 0) addLedger(+p.id, 'bonus', s.welcome_bonus, 'Hoş geldin bonusu'); } note(+p.id, 'sys', 'Gönderdiğin bilgiler onaylandı, hesabın aktif. Çevrimiçi olup sipariş alabilirsin.'); emit([+p.id], { t: 'me' }); return { ok: true }; }));
R('POST', '/api/admin/drivers/:id/reject', ADM, ({ p, body }) => { const r = str(body.reason, 200, 'Red nedeni'); run("UPDATE drivers SET status='rejected',reject_reason=?,online=0 WHERE user_id=?", r, p.id); note(+p.id, 'sys', 'Başvurun reddedildi: ' + r); emit([+p.id], { t: 'me' }); return { ok: true }; });
R('POST', '/api/admin/drivers/:id/pro', ADM, ({ p, body }) => { run('UPDATE drivers SET pro=? WHERE user_id=?', body.pro ? 1 : 0, p.id); return { ok: true }; });
R('POST', '/api/admin/drivers/:id/adjust', ADM, ({ p, body }) => tx(() => { const a = Math.round(num(body.amount, -100000, 100000, 'Tutar')); if (!a) bad('Tutar 0 olamaz'); addLedger(+p.id, 'adjust', a, str(body.reason, 100, 'Açıklama')); note(+p.id, 'sys', `Bakiyene ${a > 0 ? '+' : ''}${a} TL düzeltme yapıldı.`); return { ok: true }; }));
R('GET', '/api/admin/doc/:id/:type', ADM, ({ p }, res) => {
  const d = one('SELECT docs FROM drivers WHERE user_id=?', p.id); const f = d && JSON.parse(d.docs)[p.type]; if (!f) bad('Belge yok', 404);
  const buf = fs.readFileSync(path.join(DATA, 'uploads', path.basename(f))); res.writeHead(200, { 'Content-Type': 'image/' + (f.endsWith('png') ? 'png' : f.endsWith('webp') ? 'webp' : 'jpeg'), 'Cache-Control': 'private, max-age=300' }); res.end(buf); return null;
});
R('GET', '/api/admin/orders', ADM, ({ q }) => ({ orders: all('SELECT o.*,c.name cname,c.phone cphone FROM orders o JOIN users c ON c.id=o.customer_id' + (q.status ? ' WHERE o.status=?' : '') + ' ORDER BY o.id DESC LIMIT 150', ...(q.status ? [q.status] : [])).map(o => ({ ...orderView(o, 'admin'), customer: { name: o.cname, phone: o.cphone } })) }));
R('POST', '/api/admin/orders/:id/cancel', ADM, ({ p }) => tx(() => { const o = one('SELECT * FROM orders WHERE id=?', p.id); if (!o || !['open', 'accepted', 'picked'].includes(o.status)) bad('Sipariş iptal edilemez', 409); if (o.driver_id) { addLedger(o.driver_id, 'refund', o.fee, 'Yönetim iptali ' + o.code); note(o.driver_id, 'ord', `Sipariş yönetim tarafından iptal edildi (${o.code}).`); } run("UPDATE orders SET status='cancelled',cancel_by='admin' WHERE id=?", o.id); note(o.customer_id, 'ord', `Siparişin iptal edildi (${o.code}).`); emit([o.customer_id, o.driver_id].filter(Boolean), { t: 'order', id: o.id }); emit(driverIds(), { t: 'orders' }); return { ok: true }; }));
R('GET', '/api/admin/money', ADM, () => ({ topups: all("SELECT t.*,u.name,u.phone FROM topups t JOIN users u ON u.id=t.user_id ORDER BY (t.status='pending') DESC, t.id DESC LIMIT 80"), withdrawals: all("SELECT w.*,u.name,u.phone FROM withdrawals w JOIN users u ON u.id=w.user_id ORDER BY (w.status='pending') DESC, w.id DESC LIMIT 80") }));
R('POST', '/api/admin/topups/:id/:act', ADM, ({ p }) => tx(() => { const t = one("SELECT * FROM topups WHERE id=? AND status='pending'", p.id); if (!t) bad('Talep bulunamadı', 404); if (p.act === 'approve') { addLedger(t.user_id, 'topup', t.amount, 'Havale/EFT #' + t.id); run("UPDATE topups SET status='approved',done=? WHERE id=?", now(), t.id); note(t.user_id, 'sys', `${t.amount} TL bakiye yüklemen onaylandı.`); } else { run("UPDATE topups SET status='rejected',done=? WHERE id=?", now(), t.id); note(t.user_id, 'sys', `${t.amount} TL bakiye yükleme talebin reddedildi.`); } emit([t.user_id], { t: 'wallet' }); return { ok: true }; }));
R('POST', '/api/admin/withdrawals/:id/:act', ADM, ({ p }) => tx(() => { const w = one("SELECT * FROM withdrawals WHERE id=? AND status='pending'", p.id); if (!w) bad('Talep bulunamadı', 404); if (p.act === 'paid') { run("UPDATE withdrawals SET status='paid',done=? WHERE id=?", now(), w.id); note(w.user_id, 'sys', `${w.amount} TL çekimin hesabına gönderildi.`); } else { addLedger(w.user_id, 'refund', w.amount, 'Çekim reddi #' + w.id); run("UPDATE withdrawals SET status='rejected',done=? WHERE id=?", now(), w.id); note(w.user_id, 'sys', `${w.amount} TL çekim talebin reddedildi, tutar bakiyene iade edildi.`); } emit([w.user_id], { t: 'wallet' }); return { ok: true }; }));
R('GET', '/api/admin/users', ADM, () => ({ users: all("SELECT u.id,u.name,u.phone,u.role,u.created,(SELECT COUNT(*) FROM orders WHERE customer_id=u.id) orders FROM users u WHERE u.role='customer' ORDER BY u.id DESC LIMIT 200") }));
R('GET', '/api/admin/settings', ADM, () => ({ settings: S() }));
R('PUT', '/api/admin/settings', ADM, ({ body }) => { for (const [k, v] of Object.entries(body)) { if (!(k in DEF)) continue; const val = typeof DEF[k] === 'number' ? num(v, 0, 1e6, k) : String(v).slice(0, 120); run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, String(val)); } return { ok: true, settings: S() }; });
R('GET', '/api/admin/support', ADM, () => ({ threads: all("SELECT s.user_id,u.name,u.phone,u.role,s.text,s.who,s.created FROM support s JOIN users u ON u.id=s.user_id WHERE s.id IN (SELECT MAX(id) FROM support GROUP BY user_id) ORDER BY s.id DESC LIMIT 50") }));
R('GET', '/api/admin/support/:uid', ADM, ({ p }) => ({ messages: all('SELECT who,text,created FROM support WHERE user_id=? ORDER BY id', p.uid) }));
R('POST', '/api/admin/support/:uid', ADM, ({ p, body }) => { run('INSERT INTO support(user_id,who,text,created) VALUES(?,?,?,?)', p.uid, 'admin', str(body.text, 500, 'Mesaj'), now()); note(+p.uid, 'sys', 'Destek ekibi yanıtladı: ' + str(body.text, 500, 'Mesaj')); return { ok: true }; });

/* ---------- Sunucu ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
function readBody(req) { return new Promise((res, rej) => { let n = 0; const c = []; req.on('data', d => { n += d.length; if (n > 7 * 1024 * 1024) { rej(new HttpErr(413, 'İstek çok büyük')); req.destroy(); } else c.push(d); }); req.on('end', () => { try { res(c.length ? JSON.parse(Buffer.concat(c).toString()) : {}); } catch { rej(new HttpErr(400, 'Geçersiz JSON')); } }); }); }
const sec = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), pth = u.pathname;
  try {
    if (pth.startsWith('/api/')) {
      const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...sec }); res.end(JSON.stringify(obj)); };
      const q = Object.fromEntries(u.searchParams);
      const auth = req.headers.authorization, tk = readToken(auth && auth.startsWith('Bearer ') ? auth.slice(7) : q.t);
      if (pth === '/api/stream') {
        if (!tk) return send(401, { error: 'Oturum gerekli' });
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); res.write('retry: 3000\n\n');
        let set = clients.get(tk.u); if (!set) clients.set(tk.u, set = new Set()); set.add(res);
        const ka = setInterval(() => res.write(': ka\n\n'), 25000); req.on('close', () => { clearInterval(ka); set.delete(res); if (!set.size) clients.delete(tk.u); }); return;
      }
      const r = routes.find(x => x.m === req.method && x.re.test(pth)); if (!r) return send(404, { error: 'Bulunamadı' });
      let user = null; if (r.roles) { if (!tk || !r.roles.includes(tk.r)) return send(tk ? 403 : 401, { error: tk ? 'Yetkisiz' : 'Oturum gerekli' }); const row = one('SELECT id,role,phone FROM users WHERE id=?', tk.u); if (!row || String(row.phone).startsWith('silindi-')) return send(401, { error: 'Oturum geçersiz' }); user = { id: row.id, role: row.role }; }
      const body = req.method === 'GET' ? {} : await readBody(req);
      const out = await r.fn({ user, body, q, ip: String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), p: r.re.exec(pth).groups || {} }, res); if (out === null) return; return send(200, out);
    }
    let f = pth === '/' ? '/index.html' : pth; f = path.normalize(path.join(PUB, f));
    if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(PUB, 'index.html');
    if (f.includes(path.sep + 'yasal' + path.sep) && f.endsWith('.html')) {
      const st = S(), esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const map = { '[ŞİRKET / İŞLETME UNVANI]': st.co_name, '[ADRES]': st.co_addr, '[E-POSTA]': st.co_mail, '[TELEFON]': st.co_tel || st.support_phone, '[ŞEHİR]': st.co_city, '[NUMARA]': st.co_no };
      let h = fs.readFileSync(f, 'utf8'); for (const [k, v] of Object.entries(map)) if (v) h = h.split(k).join(esc(v));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ...sec }); return res.end(h);
    }
    const ext = path.extname(f); res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=86400', ...sec }); fs.createReadStream(f).pipe(res);
  } catch (e) {
    const code = e instanceof HttpErr ? e.code : 500; if (code === 500) console.error(e);
    if (!res.headersSent) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: code === 500 ? 'Sunucu hatası' : e.message })); }
  }
});
/* Süresi geçen açık siparişleri iptal et */
setInterval(() => { const s = S(); const rows = all("SELECT * FROM orders WHERE status='open' AND created<?", now() - s.auto_cancel_min * 60000); for (const o of rows) { run("UPDATE orders SET status='cancelled',cancel_by='timeout' WHERE id=?", o.id); note(o.customer_id, 'ord', `Sürücü bulunamadığı için siparişin iptal edildi (${o.code}). Tekrar deneyebilirsin.`); emit([o.customer_id], { t: 'order', id: o.id }); } if (rows.length) emit(driverIds(), { t: 'orders' }); }, 60000);
if (require.main === module) server.listen(PORT, () => console.log(`Şıp sunucusu hazır: http://localhost:${PORT}  (OTP: ${DEV_OTP ? 'GELİŞTİRME modu, kod ekranda gösterilir' : 'SMS'}; yönetici: ${ADMIN_PHONES.join(', ') || '-'})`));
module.exports = { server, db };
