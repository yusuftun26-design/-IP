'use strict';
/* ===== Sürücü görünümleri ===== */
const D = VIEWS.driver;
const DST = { sort: 'smart', mode: 'list', no3: false };
const dist = (a, b, c, d) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r, h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(h)); };
const needOnboard = () => ST.me.driver.status !== 'approved';
const BANS = [{ t: 'Pro siparişlerde navlun %80 daha yüksek', ic: 'gem', g: 'linear-gradient(135deg,#B7791F,#E0A82E)', h: '#/d/pro' }, { t: 'Yakınındaki bol siparişli bölgeleri gör', ic: 'flame', g: 'linear-gradient(135deg,#5B5BF0,#8B5CF6)', h: '#/d/heat' }, { t: 'Arkadaşını davet et, ödül kazan', ic: 'gift', g: 'linear-gradient(135deg,#0EA5A4,#22C1A0)', h: '#/d/invite' }];
let banI = 0; setInterval(() => { banI = (banI + 1) % BANS.length; const b = $('#ban'); if (b) { const x = BANS[banI]; b.style.background = x.g; b.dataset.h = x.h; b.innerHTML = banInner(x); } }, 4000);
const banInner = x => `<b>${x.t}</b>${I(x.ic, 'bg')}<div class="dots" style="justify-content:flex-start;margin-top:12px">${BANS.map((_, i) => `<s class="${i === banI ? 'on' : ''}" style="${i === banI ? 'background:#fff' : 'background:rgba(255,255,255,.45)'}"></s>`).join('')}</div>`;
const onlinePill = on => `<button class="pill-online ${on ? 'on' : ''}" data-a="toggleOnline" aria-label="Çevrimiçi"><i>Ş</i><span>${on ? 'Açık' : 'Kapalı'}</span></button>`;

/* ---------- Başvuru / onay ---------- */
const DOCS = [['kimlik', 'Kimlik (ön yüz)', 'file'], ['ehliyet', 'Ehliyet', 'file'], ['ruhsat', 'Araç ruhsatı', 'file'], ['selfie', 'Selfie (yüzün net görünsün)', 'camera'], ['sabika', 'Sabıka kaydı (e-Devlet)', 'shield']];
D['d/onboard'] = () => {
  const d = ST.me.driver; if (d.status === 'approved') { location.replace('#/d/feed'); return D['d/feed'](); }
  const have = new Set(d.docs); const pending = d.status === 'pending';
  const html = `<div class="row mb12"><h1 style="font-size:24px;margin:0">${pending ? 'Başvurun inceleniyor' : 'Sürücü başvurusu'}</h1><div class="sp"></div><button class="fab" style="background:var(--card);box-shadow:none;border:1px solid var(--line)" data-a="logout" aria-label="Çıkış">${I('logout')}</button></div>
  ${pending ? `<div class="card c" style="padding:30px 16px"><div class="ic y" style="margin:0 auto 12px;width:68px;height:68px;border-radius:24px">${I('clock', 'l')}</div><h2>Belgelerin inceleniyor</h2><p class="mut sm" style="margin:0">Ekibimiz genellikle birkaç saat içinde dönüş yapar. Onaylanınca bildirim alacaksın.</p></div>` : `
  ${d.status === 'rejected' ? `<div class="card" style="border-color:var(--bad)"><div class="b bad">${I('ban', 's')} Başvurun reddedildi</div><div class="sm mt8">${esc(d.reject_reason || '')}</div><div class="sm mut mt8">Eksikleri düzeltip yeniden gönderebilirsin.</div></div>` : ''}
  <div class="card"><h3>1. Araç bilgileri</h3><label class="l" style="margin-top:6px">Ad soyad</label><div class="field">${I('user')}<input data-m="name" value="${esc(FORM.name != null ? FORM.name : ST.me.name || '')}" placeholder="Ad soyad"></div>
  <label class="l">Araç tipi</label><div class="chips">${['moto', 'van', 'kam'].map(k => `<button class="chip ${((FORM.veh || d.vehicle) === k) ? 'on' : ''}" data-a="setVeh" data-v="${k}">${VNAME[k]}</button>`).join('')}</div>
  <label class="l">Plaka</label><div class="field"><input data-m="plate" value="${esc(FORM.plate != null ? FORM.plate : d.plate || '')}" placeholder="34 ABC 123" style="text-transform:uppercase" maxlength="12"></div></div>
  <div class="card"><h3>2. Belgeler</h3><p class="xs mut" style="margin-top:-4px">Net ve okunaklı fotoğraf çek. Dosyalar şifreli sunucuda saklanır, yalnızca doğrulama için kullanılır.</p>
  ${DOCS.map(([k, t, ic]) => `<label class="up ${have.has(k) ? 'done' : ''}"><div class="ic ${have.has(k) ? 'g' : ''}">${I(have.has(k) ? 'check' : ic)}</div><div style="flex:1"><div class="b">${t}</div><div class="xs mut">${have.has(k) ? 'Yüklendi · değiştirmek için dokun' : 'Fotoğraf çek veya yükle'}</div></div><input type="file" accept="image/*" ${k === 'selfie' ? 'capture="user"' : ''} data-c="upDoc" data-k="${k}"></label>`).join('')}</div>
  <button class="btn" data-a="submitApp" ${have.size === 5 ? '' : 'disabled'}>Başvuruyu gönder</button><p class="xs c mut mt8">${have.size}/5 belge yüklendi</p>`}`;
  return { mode: 'page', tab: false, html };
};
async function shrink(file, max = 1400) {
  const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82);
}
Object.assign(ACT, {
  setVeh: el => { FORM.veh = el.dataset.v; render(true); },
  upDoc: async el => { const f = el.files[0]; if (!f) return; toast('Yükleniyor…'); try { const data = await shrink(f); await saveProfile(true); await POST('/api/driver/doc', { type: el.dataset.k, data }); await loadMe(); toast('Belge yüklendi'); render(true); } catch (e) { toast(e.message || 'Yüklenemedi', true); } },
  submitApp: async () => { if (!(await saveProfile())) return; if (await act(() => POST('/api/driver/submit'), 'Başvurun gönderildi')) { await loadMe(); render(true); } }
});
async function saveProfile(quiet) { const d = ST.me.driver, name = FORM.name != null ? FORM.name : ST.me.name, plate = FORM.plate != null ? FORM.plate : d.plate, veh = FORM.veh || d.vehicle; if (quiet && (!name || !plate)) return true; try { await PUT('/api/driver/profile', { name, plate, vehicle: veh }); await loadMe(); return true; } catch (e) { toast(e.message, true); return false; } }

/* ---------- Sipariş al ---------- */
function offerCard(o) {
  const lock = o.locked || o.wrong_vehicle;
  return `<div class="oc ${o.pro ? 'pro' : ''} ${lock ? 'locked' : ''}" data-a="go" data-h="#/d/order/${o.id}"><div class="hd"><span>${o.pro ? '💎 Pro sipariş' : 'Şimdi'}</span><span>${o.dist_to_pickup != null ? o.dist_to_pickup + ' km uzakta · ' : ''}~${o.km} km</span></div><div class="bd">${stops(o.pickup.text, o.drop.text)}
  <div class="row sb mt12"><div><div class="price"><small>TRY</small> ${o.fare}</div><div class="xs mut">Sabit · Nakit${o.my_bid ? ` · <span class="b" style="color:var(--brand)">Teklifin: ${o.my_bid.amount}</span>` : ''}</div></div><div style="text-align:right"><span class="pill ${o.pro ? 'gold' : 'ok'}">${I(VICON[o.veh], 's')} ${VNAME[o.veh]}</span>${lock ? `<div class="xs bad mt8">${o.wrong_vehicle ? 'Aracına uygun değil' : 'Pro gerekli'}</div>` : `<div class="xs mut mt8">${ago(o.created)}</div>`}</div></div></div></div>`;
}
D['d/feed'] = async () => {
  if (needOnboard()) return D['d/onboard']();
  const p = ST.pos; const { orders, online } = await GET('/api/driver/orders' + (p ? `?lat=${p.lat}&lng=${p.lng}` : ''));
  let list = orders.filter(o => !(DST.no3 && o.src === '3. taraf'));
  list.sort((a, b) => DST.sort === 'time' ? b.created - a.created : DST.sort === 'dist' ? (a.dist_to_pickup ?? a.km) - (b.dist_to_pickup ?? b.km) : (b.fare / b.km) - (a.fare / a.km));
  const x = BANS[banI]; const j = (await GET('/api/driver/job')).job;
  const top = `<div class="row sb mb12">${onlinePill(online)}<div class="row g8"><button class="fab" style="background:var(--card);box-shadow:none;border:1px solid var(--line)" data-a="${DST.mode === 'list' ? 'viewMap' : 'viewList'}" aria-label="Görünüm">${I(DST.mode === 'list' ? 'map' : 'list')}</button><button class="fab" style="background:var(--card);box-shadow:none;border:1px solid var(--line)" data-a="feedSet" aria-label="Ayarlar">${I('gear')}</button></div></div>`;
  const jobBar = j ? `<div class="card click" style="border:2px solid var(--ok)" data-a="go" data-h="#/d/job"><div class="row"><div class="ic g">${I('nav')}</div><div style="flex:1;min-width:0"><div class="b">Devam eden siparişin</div><div class="sm mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(j.pickup.text)} → ${esc(j.drop.text)}</div></div>${I('right')}</div></div>` : '';
  if (DST.mode === 'map') {
    return { mode: 'map', tab: true, html: topbar(onlinePill(online), `<button class="fab" data-a="viewList" aria-label="Liste">${I('list')}</button>`) + `<div class="sheet" style="max-height:34%;padding-bottom:12px"><div class="row sb"><b>${list.length} açık sipariş</b><span class="xs mut">Pine dokun</span></div><div id="mapList" class="mt8">${list.slice(0, 3).map(o => `<button class="li" data-a="go" data-h="#/d/order/${o.id}"><div class="ic o">${I(VICON[o.veh])}</div><div style="min-width:0;flex:1"><div class="b" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o.pickup.text)}</div><div class="xs mut">${o.km} km</div></div><b>${TL(o.fare)}</b></button>`).join('') || '<div class="mut sm">Şu an açık sipariş yok</div>'}</div></div>`, after: () => { M.g && M.g.clearLayers(); const pts = []; list.forEach(o => { const m = M.pin(o.pickup.lat, o.pickup.lng, o.pro ? '#B7791F' : '#FF6B6B', '₺'); if (m) m.on('click', () => go('#/d/order/' + o.id)); pts.push([o.pickup.lat, o.pickup.lng]); }); if (p) { M.setMe(p.lat, p.lng); pts.push([p.lat, p.lng]); } if (pts.length) M.fit(pts, 220); } };
  }
  let body;
  if (!online) body = `<div class="card c" style="padding:34px 16px"><div class="ic" style="margin:0 auto 12px;width:68px;height:68px;border-radius:24px">${I('moto', 'l')}</div><h2>Şu an çevrimdışısın</h2><p class="mut sm" style="margin:0 0 14px">Sipariş görmek için çevrimiçi ol. Konumun yalnızca çevrimiçiyken paylaşılır.</p><button class="btn" data-a="toggleOnline">Çevrimiçi ol</button></div>`;
  else if (!list.length) body = `<div class="card c" style="padding:34px 16px"><div class="spin d" style="margin:0 auto 14px;width:30px;height:30px"></div><h2>Sipariş aranıyor…</h2><p class="mut sm" style="margin:0">Yeni siparişler anında burada görünür ve sesli haber verilir.</p></div>`;
  else body = list.map(offerCard).join('');
  return { mode: 'page', tab: true, html: top + jobBar + `<div class="ban" id="ban" style="background:${x.g}" data-a="go" data-h="${x.h}">${banInner(x)}</div>` + body };
};
Object.assign(ACT, {
  toggleOnline: async () => {
    const on = !ST.me.driver.online; if (on) { const p = await myPos(true); if (!p) toast('Konum izni kapalı; yakındaki siparişler için konumu aç', true); }
    if (await act(() => POST('/api/driver/online', { online: on }))) { await loadMe(); syncWatch(); render(true); toast(on ? 'Çevrimiçisin' : 'Çevrimdışısın'); }
  },
  viewMap: () => { DST.mode = 'map'; render(true); }, viewList: () => { DST.mode = 'list'; render(true); },
  feedSet: () => modal(mh('Sipariş ayarları', `<label class="l" style="margin-top:0">Sıralama</label><div class="chips">${[['smart', 'Akıllı'], ['time', 'Zamanla'], ['dist', 'Mesafe']].map(([k, t]) => `<button class="chip ${DST.sort === k ? 'on' : ''}" data-a="setSort" data-k="${k}">${t}</button>`).join('')}</div>
  <div class="row sb mt16"><div><div class="b">Araç tipim</div><div class="xs mut">${VNAME[ST.me.driver.vehicle]} · profil değişikliği için destek</div></div></div><button class="btn mt16" data-a="closeModal">Tamam</button>`)),
  setSort: el => { DST.sort = el.dataset.k; closeModal(); render(true); }
});

/* ---------- Sipariş detayı ---------- */
D['d/order'] = async id => {
  const o = await GET('/api/orders/' + id), s = ST.cfg, d = ST.me.driver;
  if (o.status !== 'open') { if (o.driver && o.driver.id === ST.me.id && ['accepted', 'picked'].includes(o.status)) { location.replace('#/d/job'); } else { toast('Sipariş artık müsait değil', true); location.replace('#/d/feed'); } return { mode: 'page', tab: false, html: '' }; }
  const feeRate = s.fee_rate, bid = FORM.bid || o.fare, fee = Math.max(1, Math.round(bid * feeRate / 100)), lo = Math.round(o.fare * .7), hi = Math.round(o.fare * 1.3);
  const lock = o.locked || o.wrong_vehicle, short = d.balance < fee;
  const html = topbar(fabBack, `<div class="glass" style="padding:10px 14px;font-weight:700">${o.pro ? '💎 Pro' : 'Ekonomi'} · ${o.km} km</div>`) + `<div class="sheet" style="max-height:72%">
  <div class="row sb"><div><div class="price"><small>TRY</small> ${o.fare}</div><div class="xs mut">${VNAME[o.veh]} · Nakit · ${ago(o.created)}</div></div>${o.my_bid ? `<span class="pill brand">Teklifin: ${o.my_bid.amount} ₺</span>` : ''}</div>
  <div class="card flat mt12">${stops(o.pickup.text, o.drop.text)}</div>${o.note ? `<div class="card flat sm">${I('file', 's')} ${esc(o.note)}</div>` : ''}
  <div class="sum"><div class="row sb"><span class="mut">Teknik hizmet bedeli (%${feeRate})</span><b class="bad">-${TL(Math.max(1, Math.round(o.fare * feeRate / 100)))}</b></div><div class="row sb"><span class="mut">Bakiyen</span><b class="${short ? 'bad' : ''}">${TL(d.balance)}</b></div><div class="row sb tot"><span>Net kazancın</span><span class="ok">${TL(o.fare - Math.max(1, Math.round(o.fare * feeRate / 100)))}</span></div></div>
  ${lock ? `<div class="card flat mt12 bad sm">${I('info', 's')} ${o.wrong_vehicle ? `Bu sipariş ${VNAME[o.veh]} gerektiriyor.` : 'Bu sipariş yalnızca Pro sürücülere açık.'}</div>${o.locked ? `<button class="btn mt8" data-a="go" data-h="#/d/pro">${I('gem')} Pro'ya geç</button>` : ''}` : `
  ${short ? `<button class="btn acc mt12" data-a="topupSheet">${I('wallet')} Bakiye yükle (${TL(fee)} gerekli)</button>` : `<button class="btn ok mt12" data-a="acceptOrder" data-id="${o.id}">Kabul et · ${TL(o.fare)}</button>`}
  <div class="hr"></div><h3>Pazarlık yap</h3><div class="row" style="justify-content:center;gap:18px"><button class="fab" style="background:var(--card2);box-shadow:none" data-a="bidAdj" data-d="-10">${I('minus')}</button><div class="b" style="font-size:28px;min-width:120px;text-align:center">${bid} ₺</div><button class="fab" style="background:var(--card2);box-shadow:none" data-a="bidAdj" data-d="10">${I('plus')}</button></div>
  <div class="xs mut c mt8">İzin verilen aralık: ${lo} – ${hi} ₺</div><button class="btn soft mt8" data-a="sendBid" data-id="${o.id}" data-lo="${lo}" data-hi="${hi}">Teklif gönder</button>`}</div>`;
  return { mode: 'map', tab: false, html, keep: true, after: () => { M.g && M.g.clearLayers(); M.pin(o.pickup.lat, o.pickup.lng, '#10B981', 'A'); M.pin(o.drop.lat, o.drop.lng, '#FF8A33', 'B'); M.fit([[o.pickup.lat, o.pickup.lng], [o.drop.lat, o.drop.lng]], window.innerHeight * .52); geoRoute(o.pickup, o.drop).then(r => M.g && M.line(r.coords)).catch(() => { }); FORM.bidBase = o.fare; } };
};
D['d/order'].keep = true;
Object.assign(ACT, {
  acceptOrder: async el => { if (await act(() => POST(`/api/orders/${el.dataset.id}/accept`), 'Sipariş kabul edildi')) { await loadMe(); go('#/d/job'); } else { await loadMe(); render(true); } },
  bidAdj: el => { FORM.bid = (FORM.bid || FORM.bidBase) + +el.dataset.d; render(true); },
  sendBid: async el => { const b = FORM.bid || FORM.bidBase; if (b < +el.dataset.lo || b > +el.dataset.hi) return toast(`Teklif ${el.dataset.lo}–${el.dataset.hi} ₺ arasında olmalı`, true); if (await act(() => POST(`/api/orders/${el.dataset.id}/bid`, { amount: b }), 'Teklifin müşteriye iletildi')) { FORM.bid = null; go('#/d/feed'); } }
});

/* ---------- Aktif iş ---------- */
D['d/job'] = async () => {
  const { job: o } = await GET('/api/driver/job'); if (!o) { location.replace('#/d/feed'); return { mode: 'page', tab: false, html: '' }; }
  const toPick = o.status === 'accepted', tgt = toPick ? o.pickup : o.drop;
  const html = topbar(`<button class="fab" data-a="go" data-h="#/d/feed" aria-label="Geri">${I('left')}</button>`, `<div class="glass" style="padding:10px 14px;font-weight:700">${TL(o.fare)}</div>`) + `<div class="sheet" style="max-height:62%">
  <div class="row sb"><h2 style="margin:0">${toPick ? 'Yükü almaya git' : 'Teslimata git'}</h2><span class="pill brand">#${esc(o.code)}</span></div>${stepper(o.status)}
  <div class="card flat mt12"><div class="row"><div class="ic ${toPick ? 'g' : 'o'}">${I('pin')}</div><div style="flex:1;min-width:0"><div class="xs mut">${toPick ? 'Alınış adresi' : 'Teslim adresi'}</div><div class="b">${esc(tgt.text)}</div></div></div></div>
  ${o.note ? `<div class="card flat sm">${I('file', 's')} ${esc(o.note)}</div>` : ''}
  <div class="row g8"><a class="btn soft" style="text-decoration:none" href="tel:${esc((toPick ? o.customer.phone : (o.recv_phone || o.customer.phone)))}">${I('phone')} ${toPick ? 'Müşteriyi ara' : 'Alıcıyı ara'}</a><button class="btn soft" data-a="navSheet" data-lat="${tgt.lat}" data-lng="${tgt.lng}">${I('nav')} Navigasyon</button></div>
  ${toPick ? `<button class="btn ok mt8" data-a="doPickup" data-id="${o.id}">Yükü aldım</button><button class="btn line mt8" data-a="driverCancel" data-id="${o.id}">Siparişi bırak</button>` : `<label class="l">Müşterinin 4 haneli PIN kodu</label><div class="field"><input id="pinIn" class="otp" style="font-size:24px" type="tel" inputmode="numeric" maxlength="4" placeholder="••••" data-m="pin"></div><button class="btn ok mt12" data-a="doDeliver" data-id="${o.id}">Teslim et</button>`}
  <div class="sum mt12"><div class="row sb"><span class="mut">Müşteri</span><b>${esc(o.customer.name || '—')}</b></div><div class="row sb"><span class="mut">Ücret (nakit tahsil et)</span><b>${TL(o.fare)}</b></div><div class="row sb"><span class="mut">Hizmet bedeli (ödendi)</span><b>${TL(o.fee)}</b></div></div></div>`;
  return {
    mode: 'map', tab: false, html, after: () => {
      M.g && M.g.clearLayers(); M.pin(o.pickup.lat, o.pickup.lng, '#10B981', 'A'); M.pin(o.drop.lat, o.drop.lng, '#FF8A33', 'B'); const pts = [[tgt.lat, tgt.lng]]; if (ST.pos) { M.setMe(ST.pos.lat, ST.pos.lng); pts.push([ST.pos.lat, ST.pos.lng]); }
      M.fit(pts.length > 1 ? pts : [[o.pickup.lat, o.pickup.lng], [o.drop.lat, o.drop.lng]], window.innerHeight * .55); const from = toPick ? (ST.pos || o.pickup) : o.pickup; geoRoute(toPick && ST.pos ? ST.pos : o.pickup, tgt).then(r => M.g && M.line(r.coords)).catch(() => { });
    }
  };
};
Object.assign(ACT, {
  navSheet: el => modal(mh('Navigasyonu aç', navLinks(el.dataset.lat, el.dataset.lng))),
  doPickup: async el => { if (await act(() => POST(`/api/orders/${el.dataset.id}/pickup`), 'Yük alındı')) render(true); },
  doDeliver: async el => { const pin = FORM.pin || ($('#pinIn') || {}).value; const r = await act(() => POST(`/api/orders/${el.dataset.id}/deliver`, { pin })); if (r) { await loadMe(); go('#/d/feed'); await new Promise(x => setTimeout(x, 350)); modal(`<div class="c" style="padding:10px"><div class="ic g" style="margin:0 auto 12px;width:68px;height:68px;border-radius:24px">${I('check', 'l')}</div><h2>Teslimat tamamlandı</h2><p class="mut sm">Harika iş! Ücreti müşteriden nakit aldığından emin ol.</p><button class="btn" data-a="closeModal">Tamam</button></div>`); } },
  doneGo: () => { closeModal(); go('#/d/feed'); },
  driverCancel: el => modal(mh('Siparişi bırak', `<p class="mut sm">Siparişi bırakırsan iptal oranın artar ve Pro koşullarını etkiler. Hizmet bedeli iade edilir.</p><button class="btn line" data-a="driverCancelYes" data-id="${el.dataset.id}">Evet, bırak</button><button class="btn soft" data-a="closeModal">Vazgeç</button>`)),
  driverCancelYes: async el => { closeModal(); if (await act(() => POST(`/api/orders/${el.dataset.id}/driver-cancel`), 'Sipariş bırakıldı')) { await loadMe(); go('#/d/feed'); } }
});

/* ---------- Siparişlerim ---------- */
D['d/orders'] = async () => {
  if (needOnboard()) return D['d/onboard'](); const { orders } = await GET('/api/driver/history');
  return { mode: 'page', tab: true, html: pageHead('Siparişlerim') + (orders.length ? orders.map(o => `<div class="card ${['accepted', 'picked'].includes(o.status) ? 'click' : ''}" ${['accepted', 'picked'].includes(o.status) ? 'data-a="go" data-h="#/d/job"' : ''}><div class="row sb mb8">${statusPill(o.status)}<span class="xs mut">${dt(o.accepted_at || o.created)}</span></div>${stops(o.pickup.text, o.drop.text)}<div class="hr"></div><div class="row sb"><span class="sm mut">${VNAME[o.veh]} · ${o.km} km · bedel ${TL(o.fee)}</span><b>${TL(o.fare)}</b></div></div>`).join('') : empty('list', 'Henüz siparişin yok', 'Kabul ettiğin siparişler burada listelenir.')) };
};

/* ---------- Bonus ---------- */
D['d/bonus'] = async () => {
  if (needOnboard()) return D['d/onboard'](); const b = await GET('/api/bonus'), d = ST.me.driver;
  return {
    mode: 'page', tab: true, html: pageHead('Bonus') + `<div class="grid2"><div class="stat"><div class="xs mut">Kalan bakiye</div><div class="n ok">${TL(d.balance)}</div></div><div class="stat"><div class="xs mut">Kazanılan bonus</div><div class="n">${TL(b.earned)}</div></div></div>
  <div class="hero" style="background:linear-gradient(160deg,#5B5BF0,#8B5CF6)"><h2 style="color:#fff;text-align:center;font-size:20px">Daha fazla sipariş al</h2>
  ${b.missions.map(m => `<div class="card row" style="margin:0 0 10px"><div style="flex:1"><div class="b">${m.title}</div><div class="ok b sm">💸 ${m.bonus} ₺ <span class="mut" style="font-weight:500">(${Math.min(b.completed, m.need)}/${m.need})</span></div></div><button class="btn s ${m.claimed ? 'soft' : m.ready ? 'ok' : ''}" style="${m.claimed || !m.ready ? '' : ''}" ${m.ready ? `data-a="claim" data-k="${m.key}"` : 'disabled'}>${m.claimed ? 'Alındı' : m.ready ? 'Ödülü al' : 'Devam'}</button></div>`).join('')}
  <div class="card row" style="margin:0"><div style="flex:1"><div class="b">Müşteri getir, her siparişte kazan</div><div class="ok b sm">💸 Getirdiğin müşterinin her siparişinden pay · ${b.cust_active} müşteri</div></div><button class="btn s" data-a="go" data-h="#/d/invite">Öner</button></div></div>`
  };
};
ACT.claim = async el => { const r = await act(() => POST('/api/bonus/claim', { key: el.dataset.k })); if (r) { toast(`+${r.bonus} ₺ bakiyene eklendi`); await loadMe(); render(true); } };

/* ---------- Hesabım ---------- */
D['d/me'] = () => {
  if (needOnboard()) return D['d/onboard'](); const me = ST.me, d = me.driver;
  return {
    mode: 'page', tab: true, html: `<div class="hero"><div class="row"><div class="av" style="background:rgba(255,255,255,.22)">${initials(me.name)}</div><div style="flex:1;min-width:0"><div class="b" style="font-size:20px">${esc(me.name)} ${I('shield', 's')}</div><div style="opacity:.9">${esc(d.plate)} · ${VNAME[d.vehicle]}${d.pro ? ' · 💎 Pro' : ''}</div></div></div>
  <div class="grid3 mt16 c"><div><div class="b" style="font-size:20px">${d.rating ? d.rating.toFixed(1) : '—'}</div><div class="xs" style="opacity:.85">Puan</div></div><div><div class="b" style="font-size:20px">${d.perf}</div><div class="xs" style="opacity:.85">Performans</div></div><div><div class="b" style="font-size:20px">${d.completed}</div><div class="xs" style="opacity:.85">Teslimat</div></div></div></div>
  <div class="card click" data-a="go" data-h="#/d/wallet"><div class="row"><div class="ic g">${I('wallet')}</div><div style="flex:1"><div class="xs mut">Bakiye</div><div class="b" style="font-size:22px">${TL(d.balance)}</div></div><span class="pill brand">Yükle</span></div></div>
  <div class="card"><h3>Daha fazla özellik</h3><div class="ft grid3">
  <button data-a="go" data-h="#/d/invite"><div class="ic o">${I('gift')}</div>Davet et, kazan</button><button data-a="go" data-h="#/d/invite"><div class="ic">${I('qr')}</div>Sipariş kodum</button><button data-a="go" data-h="#/d/pro"><div class="ic y">${I('gem')}</div>Pro</button>
  <button data-a="go" data-h="#/d/heat"><div class="ic r">${I('flame')}</div>Isı haritası<em>Yeni</em></button><button data-a="go" data-h="#/d/help"><div class="ic g">${I('headset')}</div>Müşteri hizmetleri</button><button data-a="go" data-h="#/d/academy"><div class="ic">${I('book')}</div>Şoför akademisi</button></div></div>
  <div class="card" style="padding:4px 14px"><button class="li" data-a="dark"><div class="ic y">${I(document.body.classList.contains('dark') ? 'sun' : 'moon')}</div><div class="b">${document.body.classList.contains('dark') ? 'Açık' : 'Koyu'} tema</div></button><button class="li" data-a="logout"><div class="ic r">${I('logout')}</div><div class="b bad">Çıkış yap</div></button><button class="li" data-a="delAsk"><div class="ic r">${I('x')}</div><div class="b bad">Hesabımı sil</div></button></div><p class="c xs mut"><a href="/yasal/gizlilik.html" target="_blank">Gizlilik</a> · <a href="/yasal/kullanim.html" target="_blank">Koşullar</a> · <a href="/yasal/kvkk.html" target="_blank">KVKK</a></p>`
  };
};
D['d/academy'] = () => ({ mode: 'page', tab: false, html: pageHead('Şoför akademisi') + `<div class="card" style="padding:4px 14px">${[['shield', 'Güvenli teslimat', 'PIN doğrulama, yük kontrolü ve fotoğraf alışkanlıkları'], ['wallet', 'Teknik hizmet bedeli nasıl işler?', `Her sipariş kabulünde ücretin %${ST.cfg.fee_rate}’i bakiyenden düşer`], ['gem', 'Pro siparişlere nasıl girilir?', 'Koşullar ve avantajlar'], ['star', 'Yüksek puan için ipuçları', 'Zamanında alım, iletişim, özenli taşıma']].map(([i, t, s]) => `<div class="li" style="cursor:default"><div class="ic">${I(i)}</div><div><div class="b">${t}</div><div class="xs mut">${s}</div></div></div>`).join('')}</div>` });
D['d/invite'] = async () => {
  const b = await GET('/api/bonus'), code = ST.me.ref_code, link = location.origin + '/?ref=' + code;
  const nx = b.next_n ? `<div class="xs mut mt8">${b.next_n - b.cust_active} müşteri daha getirirsen payın %${b.next_share} olur.</div>` : '<div class="xs ok mt8">En yüksek kademedesin.</div>';
  return { mode: 'page', tab: false, html: pageHead('Müşteri getir, kazan') + `<div class="hero c"><div style="font-size:46px">💸</div><h2 style="color:#fff;font-size:22px">Getirdiğin müşteri her sipariş verdiğinde sen de kazan</h2><p style="opacity:.9;margin:0">Davet ettiğin müşterinin her teslim edilen siparişinde, teknik hizmet bedelinin %${b.share}’i bakiyene eklenir. Ömür boyu.</p></div>
  <div class="card c"><div class="xs mut">Davet kodun</div><div class="pin mt8" style="letter-spacing:8px;font-size:30px;padding-left:20px">${esc(code)}</div><button class="btn mt12" data-a="copyCode" data-c="${esc(link)}">${I('copy')} Davet bağlantısını kopyala</button><button class="btn soft" data-a="shareCode" data-c="${esc(code)}">Paylaş</button><div class="xs mut mt8">Müşteri bağlantıdan girer ya da kayıtta kodunu yazar.</div></div>
  <div class="card"><div class="row sb"><span>Sipariş veren müşterilerin</span><b>${b.cust_active}</b></div><div class="row sb mt8"><span>Kayıtlı müşterilerin</span><b>${b.cust_total}</b></div><div class="row sb mt8"><span>Şu anki payın</span><b>%${b.share}</b></div><div class="row sb mt8"><span>Toplam davet gelirin</span><b class="ok">${TL(b.passive)}</b></div>${nx}</div>
  <div class="card flat sm">${I('info', 's')} Sürücü davet etmek için: arkadaşın kayıtta kodunu yazarsa ilk teslimatında ${b.ref_bonus} ₺ bonus kazanırsın.</div>` };
};
Object.assign(ACT, {
  copyCode: async el => { try { await navigator.clipboard.writeText(el.dataset.c); toast('Kod kopyalandı'); } catch { toast(el.dataset.c); } },
  shareCode: async el => { const t = `Şıp ile İstanbul’da kurye ve panelvan çağır! Davet kodum: ${el.dataset.c} — ${location.origin}/?ref=${el.dataset.c}`; if (navigator.share) { try { await navigator.share({ text: t }); } catch { } } else ACT.copyCode({ dataset: { c: t } }); }
});

/* ---------- Cüzdan ---------- */
D['d/wallet'] = async () => {
  const w = await GET('/api/wallet'), K = { fee: ['Teknik hizmet bedeli', 'r'], topup: ['Bakiye yükleme', 'g'], bonus: ['Bonus', 'o'], passive: ['Davet geliri', 'g'], refund: ['İade', 'g'], withdraw: ['Çekim', 'r'], adjust: ['Düzeltme', ''] };
  const pend = w.topups.filter(t => t.status === 'pending');
  return {
    mode: 'page', tab: false, html: pageHead('Bakiye') + `<div class="hero"><div style="opacity:.85">Kullanılabilir bakiye</div><div style="font-size:38px;font-weight:800;letter-spacing:-1px">${TL(w.balance)}</div><div class="row g8 mt16"><button class="btn acc" style="height:46px" data-a="topupSheet">${I('plus')} Yükle</button><button class="btn" style="height:46px;background:rgba(255,255,255,.2);box-shadow:none" data-a="withdrawSheet">Çekim</button></div></div>
  <div class="card flat sm">${I('info', 's')} Her siparişi kabul ettiğinde ücretin %${ST.cfg.fee_rate}’i teknik hizmet bedeli olarak bakiyenden düşer. Ücretin tamamı müşteriden doğrudan sana ödenir.</div>
  ${pend.length ? `<div class="card" style="border-color:var(--warn)"><b>Bekleyen yükleme talepleri</b>${pend.map(t => `<div class="row sb sm mt8"><span>${TL(t.amount)} · Havale/EFT</span><span class="pill warn">Onay bekliyor</span></div>`).join('')}</div>` : ''}
  <div class="card"><h3>Bakiye hareketleri</h3>${w.ledger.length ? w.ledger.map(l => `<div class="row sb" style="padding:11px 0;border-bottom:1px solid var(--line)"><div><div class="b sm">${K[l.kind] ? K[l.kind][0] : l.kind}</div><div class="xs mut">${esc(l.ref || '')} · ${dt(l.created)}</div></div><div style="text-align:right"><b class="${l.amount > 0 ? 'ok' : 'bad'}">${l.amount > 0 ? '+' : ''}${TL(l.amount)}</b><div class="xs mut">Bakiye ${TL(l.balance)}</div></div></div>`).join('') : '<div class="mut sm">Henüz hareket yok</div>'}</div>`
  };
};
Object.assign(ACT, {
  topupSheet: () => { const c = ST.cfg, code = 'ŞIP' + ST.me.id; FORM.tAmt = FORM.tAmt || 250; modal(mh('Bakiye yükle', `<div class="chips">${[100, 250, 500, 1000].map(a => `<button class="chip ${FORM.tAmt == a ? 'on' : ''}" data-a="setAmt" data-a2="${a}">${a} ₺</button>`).join('')}</div>
    ${c.sandbox_pay ? `<button class="btn mt12" data-a="payTest">${I('card')} Test kartıyla yükle</button><div class="hr"></div>` : ''}
    <div class="card flat mt12"><h3>${I('wallet', 's')} Havale / EFT ile yükle</h3>${c.iban ? `<div class="sm">Alıcı: <b>${esc(c.iban_name)}</b></div><div class="b" style="font-size:15px;word-break:break-all;margin:6px 0">${esc(c.iban)}</div><div class="sm">Açıklama: <b>${code}</b></div><p class="xs mut">Ödemeyi yaptıktan sonra aşağıdaki butonla talep oluştur; yönetim onaylayınca bakiyene eklenir.</p>` : '<p class="sm bad">IBAN bilgisi henüz tanımlanmamış. Destekle iletişime geç.</p>'}</div>
    <button class="btn acc" data-a="topupReq" ${c.iban ? '' : 'disabled'}>Ödemeyi yaptım · talep oluştur</button>`)); },
  setAmt: el => { FORM.tAmt = +el.dataset.a2; ACT.topupSheet(); },
  payTest: async () => { if (await act(() => POST('/api/wallet/topup', { amount: FORM.tAmt, method: 'sandbox' }), 'Bakiye yüklendi')) { closeModal(); await loadMe(); render(true); } },
  topupReq: async () => { if (await act(() => POST('/api/wallet/topup', { amount: FORM.tAmt, method: 'havale' }), 'Talebin alındı, onay bekleniyor')) { closeModal(); render(true); } },
  withdrawSheet: () => modal(mh('Bakiye çekimi', `<p class="sm mut">Kullanılmayan bakiyeni IBAN’ına çekebilirsin. Talep yönetim onayından sonra ödenir.</p><label class="l">Tutar (₺)</label><div class="field"><input type="tel" inputmode="numeric" data-m="wAmt" placeholder="En az 100"></div><label class="l">IBAN</label><div class="field"><input data-m="wIban" placeholder="TR00 0000 0000 0000 0000 0000 00" style="text-transform:uppercase"></div><button class="btn mt16" data-a="withdrawReq">Talep oluştur</button>`)),
  withdrawReq: async () => { if (await act(() => POST('/api/wallet/withdraw', { amount: FORM.wAmt, iban: FORM.wIban }), 'Çekim talebin alındı')) { closeModal(); await loadMe(); render(true); } }
});

/* ---------- Pro ---------- */
D['d/pro'] = async () => {
  const p = await GET('/api/driver/pro'), s = ST.cfg;
  return {
    mode: 'page', tab: false, html: pageHead('Pro') + `<div class="c" style="padding:6px 0 14px"><div style="font-size:70px;filter:drop-shadow(0 8px 16px rgba(245,196,81,.5))">💎</div><h1 style="color:#B7791F">Pro sipariş</h1><p style="margin:0;font-weight:600">Navlun <span style="color:#FF6A3D">%${Math.round((s.pro_mult - 1) * 100)} yüksek</span>. Pro siparişleri almak için kaydol!</p></div>
  <div class="card"><div class="pill gold">Pro</div><div class="row sb mt8"><div><div class="stop" style="padding:0 0 8px"><i class="a"></i><b>İstanbul</b></div><div class="stop" style="padding:0"><i class="b"></i><b>İstanbul</b></div></div><div class="price" style="font-size:30px">4.320 ₺</div></div><div class="card flat row sb mt12" style="margin:12px 0 0"><div class="mut">Ekonomi <div class="b" style="color:var(--ink);font-size:20px">2.400 ₺</div></div><span class="pill gold">Navlun +%80</span></div><p class="xs mut mt8" style="margin-bottom:0">Örnek fiyatlar. Müşteri sorun yaşarsa destek hattı Pro sürücülere öncelik verir.</p></div>
  <div class="card"><h3>${I('shield', 's')} Kayıt koşulları</h3>${p.conds.map(c => `<div class="card flat row" style="margin-bottom:8px"><div class="ic ${c.ok ? 'g' : ''}">${I(c.ok ? 'check' : 'clock')}</div><div style="flex:1"><div class="b sm">${c.label}</div><div class="xs mut">Şu an: ${c.have}${c.k === 'cancel' ? '%' : ''}</div></div></div>`).join('')}</div>
  ${p.pro ? `<button class="btn ok" disabled>Pro üyesisin ✔</button>` : `<button class="btn acc" data-a="joinPro" ${p.ok ? '' : 'disabled'}>${I('gem')} Hemen kaydol</button>`}`
  };
};
ACT.joinPro = async () => { if (await act(() => POST('/api/driver/pro'), 'Pro üyeliğin aktif 💎')) { await loadMe(); render(true); } };

/* ---------- Isı haritası ---------- */
D['d/heat'] = async () => {
  const { zones } = await GET('/api/heat'), top = [...zones].sort((a, b) => b.level - a.level).slice(0, 5), col = l => l > .75 ? '#EF4444' : l > .5 ? '#FF8A33' : l > .3 ? '#F5C451' : '#10B981', lab = l => l > .75 ? 'Çok yoğun' : l > .5 ? 'Yoğun' : l > .3 ? 'Orta' : 'Sakin';
  return {
    mode: 'map', tab: false, html: topbar(fabBack, `<div class="glass" style="padding:10px 14px;font-weight:700">${I('flame', 's')} Isı haritası</div>`) + `<div class="sheet" style="max-height:42%"><h3>En yoğun bölgeler</h3>${top.map((z, i) => `<div class="row sb" style="padding:9px 0;border-bottom:1px solid var(--line)"><span><b>${i + 1}.</b> ${z.name}</span><span class="pill" style="background:${col(z.level)}22;color:${col(z.level)}">${lab(z.level)}${z.open ? ' · ' + z.open + ' açık' : ''}</span></div>`).join('')}<p class="xs mut mt8" style="margin-bottom:0">🔴 çok yoğun · 🟠 yoğun · 🟡 orta · 🟢 sakin</p></div>`,
    after: () => { M.g && M.g.clearLayers(); zones.forEach(z => { M.circle(z.lat, z.lng, 1100 + z.level * 1700, col(z.level), .18 + z.level * .3); M.label(z.lat, z.lng, `<div style="font-size:11px;font-weight:700;white-space:nowrap;transform:translate(-50%,-50%);color:#12143a;text-shadow:0 0 4px #fff,0 0 4px #fff">${z.name}</div>`); }); M.center(41.03, 29.0, 10); }
  };
};
