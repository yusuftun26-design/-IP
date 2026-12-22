'use strict';
/* ===== Şıp çekirdek: yardımcılar, API, yönlendirme, harita, kimlik doğrulama ===== */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TL = n => Math.round(n || 0).toLocaleString('tr-TR') + ' ₺';
const tm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const dt = t => { const d = new Date(t); return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' }) + ' ' + tm(t); };
const ago = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'şimdi' : s < 3600 ? Math.floor(s / 60) + ' dk önce' : s < 86400 ? Math.floor(s / 3600) + ' sa önce' : dt(t); };
const ICON = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>', package: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  truck: '<path d="M1 6h13v10H1zM14 9h4l3 3v4h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', moto: '<circle cx="5" cy="17" r="3"/><circle cx="19" cy="17" r="3"/><path d="M5 17l4-7h5l3 7M9 10L7 7H4M14 10l1-3h3"/>',
  van: '<path d="M2 7h12v9H2zM14 10h4l4 3v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l3-3h12M16 14h2"/>', gift: '<path d="M3 9h18v4H3zM5 13v8h14v-8M12 9v12"/><path d="M12 9c-3 0-4-4-1-4 2 0 1 4 1 4zM12 9c3 0 4-4 1-4-2 0-1 4-1 4z"/>',
  msg: '<path d="M4 5h16v11H9l-5 4z"/>', bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>', pin: '<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  nav: '<path d="M3 11l18-8-8 18-2-8z"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="M5 12l5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  right: '<path d="M9 6l6 6-6 6"/>', left: '<path d="M15 6l-6 6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3l-2 6 5 12 5-12-2-6"/>', flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 2 2 2 0-3-1-5 1-8z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  logout: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>', moon: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  spark: '<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM19 15l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>', card: '<path d="M3 6h18v12H3zM3 10h18M6 15h4"/>', cash: '<path d="M3 7h18v10H3z"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10h.01M18 14h.01"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>', upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z"/>', locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>', map: '<path d="M9 4l-6 2v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5 7-5s7 1.5 7 5M17 4.5a3.5 3.5 0 0 1 0 7M22 20c0-3-2-4.5-4-4.9"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>', refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v5H5a1 1 0 0 1-1-1zM20 14h-3v5h2a1 1 0 0 0 1-1z"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>', copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>', book: '<path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4z"/>'
};
const I = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24">${ICON[n] || ''}</svg>`;
const VICON = { moto: 'moto', van: 'van', kam: 'truck' };
const VNAME = { moto: 'Motosiklet', van: 'Panelvan', kam: 'Kamyonet' };
const VCAP = { moto: 'Evrak, küçük paket · 20 kg', van: 'Koli, eşya · 800 kg', kam: 'Büyük yük · 1,5 ton' };
const STAT = { open: ['Sürücü aranıyor', 'warn'], accepted: ['Sürücü yolda', 'brand'], picked: ['Yükün yolda', 'brand'], delivered: ['Teslim edildi', 'ok'], cancelled: ['İptal edildi', 'bad'] };

/* ---------- Durum ---------- */
const ST = { token: null, me: null, cfg: null, pos: null };
try { ST.token = localStorage.getItem('sip_t'); } catch { }
let FORM = {};
function toast(t, err) { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; document.body.appendChild(e); } e.className = 'toast ' + (err ? 'e ' : '') + 's'; e.textContent = t; clearTimeout(toast._t); toast._t = setTimeout(() => e.classList.remove('s'), 2600); }
async function api(method, url, body) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...(ST.token ? { Authorization: 'Bearer ' + ST.token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch { }
  if (r.status === 401 && ST.token) { logout(true); throw new Error('Oturum süresi doldu'); }
  if (!r.ok) throw new Error(j.error || 'Bir hata oluştu');
  return j;
}
const GET = u => api('GET', u), POST = (u, b) => api('POST', u, b || {}), PUT = (u, b) => api('PUT', u, b || {});
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const back = () => { if (history.length > 1) history.back(); else go('#/'); };
async function act(fn, okMsg) { try { const r = await fn(); if (okMsg) toast(okMsg); return r; } catch (e) { toast(e.message, true); return null; } }
function setDark(d) { document.body.classList.toggle('dark', d); try { localStorage.setItem('sip_dark', d ? '1' : '0'); } catch { } const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = d ? '#0B0C1F' : '#F5F6FC'; }
try { const s = localStorage.getItem('sip_dark'); setDark(s == null ? matchMedia('(prefers-color-scheme:dark)').matches : s === '1'); } catch { }

/* ---------- Harita ---------- */
const M = {
  map: null, g: null, ready: false, onTap: null,
  init() {
    if (this.map || typeof L === 'undefined') return; const c = ST.cfg || {};
    this.map = L.map('map', { zoomControl: false, attributionControl: true, tap: true }).setView([41.03, 29.0], 11);
    L.tileLayer(c.tile || 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 19, attribution: '© OpenStreetMap · © CARTO' }).addTo(this.map);
    this.g = L.layerGroup().addTo(this.map); this.map.on('click', e => this.onTap && this.onTap(e.latlng)); this.ready = true;
  },
  show(on) { const e = $('#map'); e.classList.toggle('off', !on); if (on) { this.init(); setTimeout(() => this.map && this.map.invalidateSize(), 60); } },
  clear() { if (this.g) this.g.clearLayers(); this.car = null; this.me = null; this.onTap = null; },
  pin(lat, lng, color, label) { if (!this.g) return; return L.marker([lat, lng], { icon: L.divIcon({ className: '', html: `<div class="mk" style="background:${color}"><i>${label || ''}</i></div>`, iconSize: [34, 34], iconAnchor: [17, 41] }) }).addTo(this.g); },
  carIcon(v) { return L.divIcon({ className: '', html: `<div class="mkc">${I(VICON[v] || 'truck')}</div>`, iconSize: [40, 40], iconAnchor: [20, 20] }); },
  setCar(lat, lng, v) { if (!this.g) return; if (this.car) this.car.setLatLng([lat, lng]); else this.car = L.marker([lat, lng], { icon: this.carIcon(v), zIndexOffset: 900 }).addTo(this.g); },
  setMe(lat, lng) { if (!this.g) return; if (this.me) this.me.setLatLng([lat, lng]); else this.me = L.marker([lat, lng], { icon: L.divIcon({ className: '', html: '<div class="pulse"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 800 }).addTo(this.g); },
  line(coords) { if (this.g && coords.length > 1) { L.polyline(coords, { color: '#fff', weight: 9, opacity: .9 }).addTo(this.g); L.polyline(coords, { color: '#5B5BF0', weight: 5, opacity: 1, lineCap: 'round' }).addTo(this.g); } },
  fit(pts, bottom) { if (!this.map || !pts.length) return; this.map.invalidateSize(); if (pts.length === 1) { this.map.setView(pts[0], 15); return; } this.map.fitBounds(pts, { paddingTopLeft: [36, 96], paddingBottomRight: [36, bottom || 300], maxZoom: 16 }); },
  center(lat, lng, z) { if (this.map) this.map.setView([lat, lng], z || 15); },
  circle(lat, lng, r, color, fo) { if (this.g) L.circle([lat, lng], { radius: r, color, weight: 0, fillColor: color, fillOpacity: fo }).addTo(this.g); },
  label(lat, lng, html) { if (this.g) L.marker([lat, lng], { icon: L.divIcon({ className: '', html, iconSize: [0, 0] }) }).addTo(this.g); },
  carMarker(lat, lng, v, tip) { if (this.g) L.marker([lat, lng], { icon: this.carIcon(v) }).bindTooltip(tip || '').addTo(this.g); }
};
async function myPos(force) {
  if (ST.pos && !force && Date.now() - ST.pos.t < 30000) return ST.pos;
  return new Promise(res => { if (!navigator.geolocation) return res(null); navigator.geolocation.getCurrentPosition(p => { ST.pos = { lat: p.coords.latitude, lng: p.coords.longitude, t: Date.now() }; res(ST.pos); }, () => res(null), { enableHighAccuracy: true, timeout: 9000, maximumAge: 20000 }); });
}
let geoSearch = q => GET('/api/geo/search?q=' + encodeURIComponent(q)).then(r => r.results);
let geoRev = (lat, lng) => GET(`/api/geo/reverse?lat=${lat}&lng=${lng}`).then(r => r.text);
let geoRoute = (a, b) => GET(`/api/geo/route?alat=${a.lat}&alng=${a.lng}&blat=${b.lat}&blng=${b.lng}`);
const navLinks = (lat, lng) => `<a class="btn soft" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving">${I('nav')} Google Haritalar</a><a class="btn soft" target="_blank" rel="noopener" href="https://yandex.com.tr/maps/?rtext=~${lat},${lng}&rtt=auto">${I('nav')} Yandex Haritalar</a>`;

/* ---------- Gerçek zamanlı ---------- */
let es = null, beepCtx = null;
function beep() { try { navigator.vibrate && navigator.vibrate([120, 60, 120]); beepCtx = beepCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = beepCtx.createOscillator(), g = beepCtx.createGain(); o.connect(g); g.connect(beepCtx.destination); o.frequency.value = 880; g.gain.setValueAtTime(.12, beepCtx.currentTime); g.gain.exponentialRampToValueAtTime(.001, beepCtx.currentTime + .35); o.start(); o.stop(beepCtx.currentTime + .36); } catch { } }
function startStream() {
  if (es) es.close(); if (!ST.token) return; es = new EventSource('/api/stream?t=' + encodeURIComponent(ST.token));
  es.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } onEvent(d); };
}
let rt = null; const refresh = (ms = 250) => { clearTimeout(rt); rt = setTimeout(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $('#view').contains(a)) { rt = setTimeout(() => refresh(0), 1500); return; } render(true); }, ms); };
function onEvent(d) {
  const h = location.hash;
  if (d.t === 'loc') { if (CUR.orderId == d.id && M.ready) { M.setCar(d.lat, d.lng, CUR.veh); } return; }
  if (d.t === 'msg') { loadMe().then(() => { updateTab(); if (/msgs$/.test(h)) refresh(); }); return; }
  if (d.t === 'me') { loadMe().then(() => render(true)); return; }
  if (d.t === 'orders') { if (ST.me && ST.me.role === 'driver' && d.new && ST.me.driver.online && /d\/feed/.test(h)) beep(); if (/d\/feed|d\/heat/.test(h)) refresh(); return; }
  if (d.t === 'order') { if (/orders?(\/|$)|job|c\/home|d\/feed|a\/dash/.test(h)) refresh(); return; }
  if (d.t === 'wallet') { loadMe().then(() => /wallet/.test(h) && refresh()); return; }
  if (d.t === 'admin') { if (/a\//.test(h)) refresh(600); }
}
async function loadMe() { try { ST.me = await GET('/api/me'); } catch (e) { } return ST.me; }
const CUR = {};

/* ---------- Sürücü konum izleme ---------- */
let watchId = null, lastSent = 0;
function syncWatch() {
  const on = ST.me && ST.me.role === 'driver' && ST.me.driver && ST.me.driver.status === 'approved' && ST.me.driver.online;
  if (on && watchId == null && navigator.geolocation) watchId = navigator.geolocation.watchPosition(p => {
    ST.pos = { lat: p.coords.latitude, lng: p.coords.longitude, t: Date.now() }; if (M.ready && M.me) M.setMe(ST.pos.lat, ST.pos.lng);
    if (Date.now() - lastSent > 7000) { lastSent = Date.now(); POST('/api/driver/location', { lat: ST.pos.lat, lng: ST.pos.lng }).catch(() => { }); }
  }, () => { }, { enableHighAccuracy: true, maximumAge: 5000 });
  if (!on && watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
}

/* ---------- Modal ---------- */
function modal(html) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div class="mb">${html}</div>`; m.addEventListener('click', e => { if (e.target === m) closeModal(); }); $('#app').appendChild(m); }
function closeModal() { const m = $('#modal'); if (m) m.remove(); }
const mh = (t, x) => `<div class="row sb mb12"><h2 style="margin:0">${t}</h2><button class="fab" style="width:38px;height:38px;border-radius:12px" data-a="closeModal">${I('x', 's')}</button></div>${x || ''}`;

/* ---------- Yönlendirme ve görünüm ---------- */
const VIEWS = { customer: {}, driver: {}, admin: {} };
let rtok = 0;
function tabsFor(role) {
  if (role === 'customer') return [['c/home', 'home', 'Ana sayfa'], ['c/orders', 'list', 'Siparişler'], ['c/msgs', 'bell', 'Mesajlar'], ['c/me', 'user', 'Hesabım']];
  if (role === 'driver') return [['d/feed', 'nav', 'Sipariş al'], ['d/orders', 'list', 'Siparişlerim'], ['d/bonus', 'gift', 'Bonus'], ['d/msgs', 'bell', 'Mesajlar'], ['d/me', 'user', 'Hesabım']];
  return [];
}
function updateTab() {
  const t = $('#tab'); if (!t || !ST.me || t.style.display === 'none') return; const cur = location.hash.replace(/^#\//, '').split('/').slice(0, 2).join('/');
  t.innerHTML = tabsFor(ST.me.role).map(x => `<button class="${cur === x[0] ? 'on' : ''}" data-a="go" data-h="#/${x[0]}">${I(x[1])}${x[2]}${x[1] === 'bell' && ST.me.unread ? `<span class="dot">${ST.me.unread}</span>` : ''}</button>`).join('');
}
async function render(soft) {
  const my = ++rtok, view = $('#view');
  if (!ST.cfg) { try { ST.cfg = await GET('/api/config'); } catch (e) { view.className = 'page'; view.innerHTML = `<div class="empty">${I('info')}<p>Sunucuya ulaşılamıyor.<br>İnternet bağlantını kontrol et.</p><button class="btn s" data-a="reload">Tekrar dene</button></div>`; return; } }
  if (ST.cfg && ST.cfg.gmaps && !GMAP.tried) await GMAP.load(ST.cfg.gmaps);
  if (!ST.token) { $('#app').classList.remove('wide'); return mount(my, Auth.view()); }
  if (!ST.me) { await loadMe(); if (!ST.me) return; }
  syncWatch();
  const role = ST.me.role, parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const home = { customer: 'c/home', driver: 'd/feed', admin: 'a/dash' }[role];
  if (!parts.length) { location.replace('#/' + home); return; }
  const key = parts[0] + '/' + (parts[1] || ''); const fn = VIEWS[role][parts[0] + '/' + parts[1]];
  if (!fn) { location.replace('#/' + home); return; }
  const fk = key + '/' + (parts[2] || ''); if (!soft && ST.lastKey !== fk) FORM = {}; ST.lastKey = fk;
  if (!soft && !view.dataset.k) view.innerHTML = '';
  let v; try { v = await fn(parts[2]); } catch (e) { v = { mode: 'page', tab: true, html: `<div class="empty">${I('info')}<p>${esc(e.message)}</p><button class="btn s" data-a="reload">Tekrar dene</button></div>` }; }
  if (my !== rtok) return; v.key = key; mount(my, v, soft);
}
function mount(my, v, soft) {
  if (my !== rtok) return; const view = $('#view'), app = $('#app'), tab = $('#tab');
  const wide = !!v.wide; app.classList.toggle('wide', wide);
  const scroll = soft && view.dataset.k === v.key ? view.scrollTop : 0; const sheetEl = soft && $('.sheet', view); const ss = sheetEl ? sheetEl.scrollTop : 0;
  view.dataset.k = v.key || ''; view.className = v.mode === 'map' ? '' : 'page' + (wide ? ' wideview' : ''); M.show(v.mode === 'map');
  if (!soft || !v.keepMap) { M.clear(); }
  view.innerHTML = v.html; tab.style.display = v.tab ? 'flex' : 'none'; if (v.tab) updateTab();
  if (v.mode !== 'map') view.scrollTop = scroll; else { const s2 = $('.sheet', view); if (s2 && ss) s2.scrollTop = ss; }
  if (v.after) try { v.after(soft); } catch (e) { console.error(e); }
}

/* ---------- Olay yönetimi ---------- */
const ACT = {
  go: el => go(el.dataset.h), back: () => back(), closeModal, reload: () => location.reload(),
  dark: () => { setDark(!document.body.classList.contains('dark')); render(true); },
  logout: () => logout(), nop: () => { },
  delAsk: () => modal(`<h3>Hesabını silelim mi?</h3><p class="mut">Kişisel bilgilerin ve belgelerin silinir. Bu işlem geri alınamaz. Devam eden siparişin ya da bakiyen varsa önce onları tamamlamalısın.</p><button class="btn bad" data-a="delDo">Evet, hesabımı sil</button><button class="btn soft" data-a="closeModal">Vazgeç</button>`),
  delDo: async () => { try { await POST('/api/me/delete', { confirm: true }); closeModal(); logout(true); toast('Hesabın silindi'); } catch (e) { toast(e.message, true); } },
};
document.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (!t || t.disabled) return; const f = ACT[t.dataset.a]; if (f) { e.preventDefault(); f(t, e); } });
document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.m) { if (t.dataset.m.startsWith('nw.')) NW[t.dataset.m.slice(3)] = t.value; else FORM[t.dataset.m] = t.value; if (t.dataset.on && ACT[t.dataset.on]) ACT[t.dataset.on](t, e); } });
document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.c && ACT[t.dataset.c]) ACT[t.dataset.c](t, e); });
window.addEventListener('hashchange', () => { closeModal(); render(); });
function logout(silent) { try { localStorage.removeItem('sip_t'); } catch { } ST.token = null; ST.me = null; if (es) es.close(); if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; } AU.step = 1; location.hash = '#/'; render(); if (!silent) toast('Çıkış yapıldı'); }

/* ---------- Kimlik doğrulama ekranı ---------- */
const AU = { role: 'customer', step: 1, phone: '', name: '', ref: '', dev: '', busy: false };
if (location.hash === '#/yonetim') AU.role = 'admin';
try { const q = new URLSearchParams(location.search).get('ref'); if (q) AU.ref = q.toUpperCase().slice(0, 8); } catch { }
const Auth = {
  view() {
    const a = AU, drv = a.role === 'driver', adm = a.role === 'admin';
    const html = `<div class="auth"><div class="sp" style="max-height:40px"></div><div class="logo">Ş</div>
    <h1 style="font-size:34px;margin-top:22px">Şıp</h1><p class="mut" style="margin:0 0 22px;font-size:16px">${adm ? 'Yönetim paneli girişi' : 'Şıp diye gelir. İstanbul’da kurye ve panelvan, saniyeler içinde.'}</p>
    ${adm ? '' : `<div class="seg mb12"><button class="${!drv ? 'on' : ''}" data-a="auRole" data-r="customer">Yük sahibiyim</button><button class="${drv ? 'on' : ''}" data-a="auRole" data-r="driver">Sürücüyüm</button></div>`}
    ${a.step === 1 ? `
      <label class="l">Cep telefonu</label><div class="field"><span class="b">+90</span><input id="ph" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="5xx xxx xx xx" maxlength="14" value="${esc(a.phone)}" data-m="phone"></div>
      ${adm ? '' : `<label class="l">Ad soyad <span style="text-transform:none;font-weight:500">(yeni hesap için)</span></label><div class="field">${I('user')}<input id="nm" type="text" autocomplete="name" placeholder="Adın soyadın" value="${esc(a.name)}" data-m="name"></div>`}
      ${!adm ? `<label class="l">Davet kodu <span style="text-transform:none;font-weight:500">(varsa)</span></label><div class="field">${I('gift')}<input type="text" placeholder="ABC123" maxlength="8" value="${esc(a.ref)}" data-m="ref" style="text-transform:uppercase"></div>` : ''}
      <button class="btn mt16" data-a="auSend" ${a.busy ? 'disabled' : ''}>${a.busy ? '<div class="spin"></div>' : 'Kod gönder'}</button>`
      : `<p class="mut">+90 ${esc(a.phone)} numarasına gönderilen 6 haneli kodu gir.</p>
      <div class="field"><input id="otp" class="otp" type="tel" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" data-m="code" data-on="auOtp"></div>
      ${a.dev ? `<div class="card flat mt12 sm">${I('info', 's')} Geliştirme modu: SMS bağlı değil. Kod: <b>${esc(a.dev)}</b></div>` : ''}
      <button class="btn mt16" data-a="auVerify" ${a.busy ? 'disabled' : ''}>${a.busy ? '<div class="spin"></div>' : 'Giriş yap'}</button>
      <button class="btn soft" data-a="auBack">Numarayı değiştir</button>`}
    <div class="sp"></div>
    <p class="c xs mut mt16">Devam ederek <a href="/yasal/kullanim.html" target="_blank">Kullanım Koşulları</a>’nı ve <a href="/yasal/kvkk.html" target="_blank">KVKK Aydınlatma Metni</a>’ni kabul etmiş olursun. <a href="/yasal/gizlilik.html" target="_blank">Gizlilik Politikası</a></p>
    <p class="c xs mt8">${adm ? '' : ''}</p></div>`;
    return { mode: 'page', tab: false, html, after() { const el = $(a.step === 1 ? '#ph' : '#otp'); if (el && !matchMedia('(pointer:coarse)').matches) el.focus(); } };
  }
};
Object.assign(ACT, {
  auRole: el => { AU.role = el.dataset.r; render(true); },
  auBack: () => { AU.step = 1; render(true); },
  auSend: async () => { if (AU.busy) return; AU.busy = true; render(true); const r = await act(() => POST('/api/auth/otp', { phone: AU.phone })); AU.busy = false; if (r) { AU.phone = AU.phone; AU.dev = r.dev_code || ''; AU.step = 2; FORM.code = ''; } render(true); },
  auOtp: el => { if (el.value.length === 6) ACT.auVerify(); },
  auVerify: async () => {
    if (AU.busy) return; AU.busy = true; const r = await act(() => POST('/api/auth/verify', { phone: AU.phone, code: FORM.code || ($('#otp') || {}).value, role: AU.role, name: AU.name, ref: AU.ref })); AU.busy = false;
    if (!r) { render(true); return; } ST.token = r.token; try { localStorage.setItem('sip_t', r.token); } catch { } ST.me = null; AU.step = 1; startStream(); location.hash = '#/'; render();
  }
});
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.m && ['phone', 'name', 'ref'].includes(e.target.dataset.m)) AU[e.target.dataset.m] = e.target.value; });

window.addEventListener('load', () => { if (ST.token) startStream(); render(); });
