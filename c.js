'use strict';
/* ===== Müşteri görünümleri + ortak görünümler (mesajlar, destek) ===== */
const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const stars = n => n == null ? 'Yeni sürücü' : '★ ' + n.toFixed(1);
const topbar = (left, right) => `<div class="top">${left}<div class="sp"></div>${right || ''}</div>`;
const fabBack = `<button class="fab" data-a="back" aria-label="Geri">${I('left')}</button>`;
const pageHead = (t, right) => `<div class="row mb12" style="margin-top:2px"><button class="fab" style="box-shadow:none;border:1px solid var(--line);background:var(--card)" data-a="back" aria-label="Geri">${I('left')}</button><h1 style="font-size:22px;margin:0">${t}</h1><div class="sp"></div>${right || ''}</div>`;
const statusPill = s => `<span class="pill ${STAT[s][1]}">${STAT[s][0]}</span>`;
const stops = (a, b) => `<div class="stop"><i class="a"></i><div><div class="b">${esc(a)}</div></div></div><div class="stop"><i class="b"></i><div><div class="b">${esc(b)}</div></div></div>`;
const stepper = s => { const idx = { open: 0, accepted: 1, picked: 2, delivered: 3 }[s], L = ['Aranıyor', 'Yolda', 'Yük alındı', 'Teslim']; return `<div class="stp">${L.map((l, i) => `<div class="${i < idx ? 'done' : i === idx ? 'on' : ''}"><i>${i < idx ? I('check', 's') : i + 1}</i>${l}</div>`).join('')}</div>`; };
const empty = (ic, t, s) => `<div class="empty">${I(ic)}<div class="b" style="color:var(--ink);font-size:16px">${t}</div><div class="sm">${s || ''}</div></div>`;
const C = VIEWS.customer;

/* ---------- Ana sayfa ---------- */
C['c/home'] = async () => {
  const { orders } = await GET('/api/orders'), active = orders.filter(o => ['open', 'accepted', 'picked'].includes(o.status)), recent = orders.filter(o => o.status === 'delivered').slice(0, 3);
  const nm = (ST.me.name || '').split(' ')[0];
  const html = topbar(`<div class="glass row" style="padding:7px 14px 7px 8px;gap:8px"><div class="av s" style="width:32px;height:32px;font-size:13px">Ş</div><b>Şıp</b></div>`, `<button class="fab" data-a="go" data-h="#/c/msgs" aria-label="Mesajlar">${I('bell')}${ST.me.unread ? '<span class="dot"></span>' : ''}</button>`) +
    `<button class="fab" style="position:absolute;right:12px;bottom:calc(62% + 8px);pointer-events:auto" data-a="locate" aria-label="Konumum">${I('locate')}</button>
    <div class="sheet" style="max-height:60%"><h1 style="font-size:22px">Merhaba${nm ? ', ' + esc(nm) : ''} 👋</h1><p class="mut" style="margin:0 0 14px">Ne taşımamız gerekiyor?</p>
    <button class="field" style="width:100%;border:0;text-align:left;cursor:pointer" data-a="newOrder">${I('search')}<span class="mut" style="font-size:16px">Nereye gönderiyoruz?</span></button>
    <div class="grid3 mt12">${['moto', 'van', 'kam'].map(k => `<button class="card flat click" style="margin:0;border:0;text-align:center;padding:12px 4px" data-a="newOrder" data-v="${k}"><div class="ic" style="margin:0 auto 6px">${I(VICON[k])}</div><div class="b sm">${VNAME[k]}</div></button>`).join('')}</div>
    ${active.length ? `<h3 class="mt16">Aktif siparişlerin</h3>${active.map(o => `<div class="card click" style="margin-bottom:10px" data-a="go" data-h="#/c/order/${o.id}"><div class="row sb mb8">${statusPill(o.status)}<b>${TL(o.fare)}</b></div>${stops(o.pickup.text, o.drop.text)}</div>`).join('')}` : ''}
    ${recent.length ? `<h3 class="mt16">Son gönderilerin</h3>${recent.map(o => `<button class="li" data-a="again" data-id="${o.id}"><div class="ic">${I(VICON[o.veh])}</div><div style="min-width:0"><div class="b" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o.drop.text)}</div><div class="xs mut">${dt(o.created)} · ${TL(o.fare)}</div></div><div class="sp"></div><span class="pill brand">Tekrarla</span></button>`).join('')}` : ''}</div>`;
  return { mode: 'map', tab: true, html, after: async () => { M.fit([[41.03, 29.0]], 100); const p = await myPos(); if (p && M.ready) { M.setMe(p.lat, p.lng); M.center(p.lat, p.lng, 13); } } };
};
Object.assign(ACT, {
  locate: async () => { const p = await myPos(true); if (!p) return toast('Konum alınamadı. Konum iznini kontrol et.', true); M.setMe(p.lat, p.lng); M.center(p.lat, p.lng, 15); },
  newOrder: el => { resetNW(); if (el.dataset.v) NW.veh = el.dataset.v; go('#/c/new'); },
  again: async el => { const { orders } = await GET('/api/orders'), o = orders.find(x => x.id == el.dataset.id); if (!o) return; resetNW(); NW.pick = { ...o.pickup }; NW.drop = { ...o.drop }; NW.veh = o.veh; go('#/c/new'); }
});

/* ---------- Yeni sipariş sihirbazı ---------- */
let NW = {};
function resetNW() { NW = { step: 1, pick: null, drop: null, active: 'pick', route: null, quote: null, veh: 'moto', pro: false, note: '', recv_name: '', recv_phone: '', sugg: [], ai: '', busy: false, desc: '' }; }
resetNW();
C['c/new'] = () => {
  const n = NW, head = (t, back) => `<div class="row sb mb12"><div class="row">${back ? `<button class="fab" style="width:38px;height:38px;border-radius:12px;box-shadow:none;background:var(--card2)" data-a="nwBack">${I('left', 's')}</button>` : ''}<h2 style="margin:0">${t}</h2></div><button class="fab" style="width:38px;height:38px;border-radius:12px;box-shadow:none;background:var(--card2)" data-a="nwClose">${I('x', 's')}</button></div>`;
  let body = '';
  if (n.step === 1) {
    body = head('Yük nereden nereye?') + `
    <div class="field ${n.active === 'pick' ? '' : ''}" style="${n.active === 'pick' ? 'border-color:var(--brand);background:var(--card)' : ''}"><i style="width:12px;height:12px;border-radius:50%;background:#10B981;flex:none"></i><input id="pickIn" data-f="pick" placeholder="Alınacak adres" value="${esc(n.pick ? n.pick.text : '')}" autocomplete="off"><button class="fab" style="width:32px;height:32px;border-radius:10px;box-shadow:none;background:transparent" data-a="nwMyLoc" aria-label="Konumum">${I('locate', 's')}</button></div>
    <div class="field mt8" style="${n.active === 'drop' ? 'border-color:var(--brand);background:var(--card)' : ''}"><i style="width:12px;height:12px;border-radius:50%;background:#FF8A33;flex:none"></i><input id="dropIn" data-f="drop" placeholder="Teslim edilecek adres" value="${esc(n.drop ? n.drop.text : '')}" autocomplete="off"></div>
    <div id="sugg"></div><p class="xs mut mt12">${I('info', 's')} Adres yazabilir ya da haritaya dokunarak nokta seçebilirsin.</p>
    <button class="btn mt12" data-a="nwNext" ${n.pick && n.drop && !n.busy ? '' : 'disabled'}>${n.busy ? '<div class="spin"></div>' : 'Devam et'}</button>`;
  } else if (n.step === 2) {
    const q = n.quote, it = q.items.find(x => x.k === n.veh);
    body = head('Araç seç', 1) + `<div class="row sm mut mb12">${I('route' in ICON ? 'route' : 'nav', 's')}<span><b style="color:var(--ink)">${q.km} km</b> · yaklaşık ${n.route ? n.route.min : '—'} dk${n.route && n.route.approx ? ' (tahmini)' : ''}</span></div>
    ${q.items.map(x => `<button class="veh ${n.veh === x.k ? 'on' : ''}" data-a="nwVeh" data-v="${x.k}"><div class="vi">${I(VICON[x.k], 'l')}</div><div style="flex:1"><div class="b">${x.name}</div><div class="xs mut">${VCAP[x.k]}</div><div class="xs mut">~${x.eta} dk içinde alınır</div></div><div class="b" style="font-size:19px">${TL(n.pro ? x.pro_fare : x.fare)}</div></button>`).join('')}
    <div class="card flat row sb" style="margin:6px 0 10px"><div class="row">${I('gem')}<div><div class="b">Pro hizmet</div><div class="xs mut">Öncelikli, deneyimli Pro sürücüler · +%${Math.round((ST.cfg.pro_mult - 1) * 100)}</div></div></div><button class="tg ${n.pro ? 'on' : ''}" data-a="nwPro" aria-label="Pro"></button></div>
    <label class="l">${I('spark', 's')} Ne taşıyacaksın? <span style="text-transform:none;font-weight:500">(yapay zeka araç önerir)</span></label>
    <textarea class="ta" id="descIn" placeholder="Örn: 4 koli ve küçük bir buzdolabı" data-m="nw.desc">${esc(n.desc)}</textarea>
    <button class="btn soft mt8" data-a="nwAi">${I('spark')} Araç öner</button>${n.ai ? `<div class="card flat mt8 sm" style="margin-bottom:0">✨ ${esc(n.ai)}</div>` : ''}
    <button class="btn mt12" data-a="nwStep3">Devam · ${TL(n.pro ? it.pro_fare : it.fare)}</button>`;
  } else {
    const it = n.quote.items.find(x => x.k === n.veh), fare = n.pro ? it.pro_fare : it.fare;
    body = head('Son adım', 1) + `<div class="card flat">${stops(n.pick.text, n.drop.text)}</div>
    <label class="l">Not (sürücüye)</label><textarea class="ta" style="height:64px" placeholder="Kat, daire, kapı kodu, kırılacak eşya…" data-m="nw.note">${esc(n.note)}</textarea>
    <div class="grid2 mt8" style="margin-bottom:0"><div><label class="l" style="margin-top:6px">Alıcı adı</label><div class="field" style="height:48px"><input data-m="nw.recv_name" value="${esc(n.recv_name)}" placeholder="İsteğe bağlı"></div></div><div><label class="l" style="margin-top:6px">Alıcı telefonu</label><div class="field" style="height:48px"><input type="tel" data-m="nw.recv_phone" value="${esc(n.recv_phone)}" placeholder="İsteğe bağlı"></div></div></div>
    <label class="l">Ödeme</label><div class="row g8"><div class="veh on" style="margin:0;padding:12px;flex:1">${I('cash')}<div><div class="b sm">Nakit</div><div class="xs mut">Teslimatta ödenir</div></div></div><div class="veh" style="margin:0;padding:12px;flex:1;opacity:.55">${I('card')}<div><div class="b sm">Kart</div><div class="xs mut">Yakında</div></div></div></div>
    <div class="sum mt12"><div class="row sb"><span class="mut">${VNAME[n.veh]}${n.pro ? ' · Pro' : ''} · ${n.quote.km} km</span><b>${TL(fare)}</b></div><div class="row sb tot"><span>Toplam</span><span>${TL(fare)}</span></div></div>
    <p class="xs mut mt8">Sürücüler fiyata teklif verebilir; teklifi kabul etmek senin elinde. Teslimatta 4 haneli PIN ile doğrulama yapılır.</p>
    <button class="btn acc mt8" data-a="nwSubmit" ${n.busy ? 'disabled' : ''}>${n.busy ? '<div class="spin"></div>' : 'Siparişi onayla · ' + TL(fare)}</button>`;
  }
  return { mode: 'map', tab: false, keep: true, html: topbar(fabBack) + `<div class="sheet" style="max-height:74%">${body}</div>`, after: nwAfter };
};
C['c/new'].keep = true;
function nwAfter() {
  const n = NW; M.onTap = async ll => { if (n.step !== 1) return; const f = n.active, p = { text: 'Konum alınıyor…', lat: ll.lat, lng: ll.lng }; n[f] = p; nwPins(); const inp = $(f === 'pick' ? '#pickIn' : '#dropIn'); if (inp) inp.value = p.text; p.text = await geoRev(ll.lat, ll.lng).catch(() => 'Seçilen konum'); if (inp) inp.value = p.text; nwSwitch(); nwPins(); };
  nwPins(); if (n.step === 1) { const pts = [n.pick, n.drop].filter(Boolean); if (!pts.length) myPos().then(p => { if (p && NW.step === 1 && !NW.pick && !NW.drop) { M.setMe(p.lat, p.lng); M.center(p.lat, p.lng, 13); } }); }
}
function nwPins() { const n = NW; if (!M.g) return; M.g.clearLayers(); M.me = null; if (n.pick) M.pin(n.pick.lat, n.pick.lng, '#10B981', 'A'); if (n.drop) M.pin(n.drop.lat, n.drop.lng, '#FF8A33', 'B'); if (n.route && n.step > 1) M.line(n.route.coords); const pts = [n.pick, n.drop].filter(Boolean).map(p => [p.lat, p.lng]); if (pts.length) M.fit(pts, n.step === 1 ? 300 : Math.round(window.innerHeight * .62)); }
function nwSwitch() { const n = NW; if (n.pick && !n.drop) { n.active = 'drop'; const e = $('#dropIn'); if (e) e.focus(); } const b = $('[data-a=nwNext]'); if (b) b.disabled = !(n.pick && n.drop); }
let sT = null;
document.addEventListener('focusin', e => { const f = e.target.dataset && e.target.dataset.f; if (f) { NW.active = f; $('#sugg') && ($('#sugg').innerHTML = ''); } });
document.addEventListener('input', e => {
  const f = e.target.dataset && e.target.dataset.f; if (!f) return; NW[f] = null; NW.active = f; const b = $('[data-a=nwNext]'); if (b) b.disabled = true; clearTimeout(sT); const v = e.target.value.trim();
  if (v.length < 3) { $('#sugg').innerHTML = ''; return; } $('#sugg').innerHTML = `<div class="sugg"><div class="row" style="padding:14px"><div class="spin d"></div><span class="mut sm">Aranıyor…</span></div></div>`;
  sT = setTimeout(async () => { try { const r = await geoSearch(v); NW.sugg = r; $('#sugg').innerHTML = r.length ? `<div class="sugg">${r.map((x, i) => `<button data-a="nwPick" data-i="${i}">${I('pin', 's')}<span>${esc(x.text)}</span></button>`).join('')}</div>` : `<div class="sugg"><div style="padding:14px" class="mut sm">Sonuç bulunamadı. Haritadan seçmeyi dene.</div></div>`; } catch (er) { $('#sugg').innerHTML = `<div class="sugg"><div style="padding:14px" class="bad sm">${esc(er.message)}</div></div>`; } }, 600);
});
Object.assign(ACT, {
  nwClose: () => { resetNW(); go('#/c/home'); },
  nwBack: () => { NW.step = Math.max(1, NW.step - 1); if (NW.step === 1) NW.route = null; render(true); },
  nwPick: async el => { const r = NW.sugg[el.dataset.i]; if (!r) return; if (r.lat == null && r.place) { try { await r.place.fetchFields({ fields: ['location'] }); r.lat = r.place.location.lat(); r.lng = r.place.location.lng(); GMAP.endSession(); } catch { return toast('Konum alınamadı, tekrar dene', true); } } NW[NW.active] = { text: r.text, lat: r.lat, lng: r.lng }; const inp = $(NW.active === 'pick' ? '#pickIn' : '#dropIn'); if (inp) inp.value = r.text; $('#sugg').innerHTML = ''; nwSwitch(); nwPins(); },
  nwMyLoc: async () => { const p = await myPos(true); if (!p) return toast('Konum alınamadı. İzni kontrol et.', true); NW.pick = { text: 'Konum alınıyor…', lat: p.lat, lng: p.lng }; const t = await geoRev(p.lat, p.lng).catch(() => 'Bulunduğum konum'); NW.pick.text = t; const i = $('#pickIn'); if (i) i.value = t; NW.active = 'drop'; nwSwitch(); nwPins(); },
  nwNext: async () => {
    const n = NW; if (n.busy || !n.pick || !n.drop) return; n.busy = true; render(true);
    try { const [route, quote] = await Promise.all([geoRoute(n.pick, n.drop), null]); const q = await POST('/api/quote', { pickup: n.pick, drop: n.drop, km: route.km }); n.route = route; n.quote = q; n.step = 2; if (!['moto', 'van', 'kam'].includes(n.veh)) n.veh = 'moto'; }
    catch (e) { toast(e.message, true); } n.busy = false; render(true);
  },
  nwVeh: el => { NW.veh = el.dataset.v; render(true); }, nwPro: () => { NW.pro = !NW.pro; render(true); },
  nwAi: async () => { const t = (NW.desc || '').trim(); if (t.length < 3) return toast('Önce ne taşıyacağını yaz', true); const r = await act(() => POST('/api/ai/suggest', { text: t })); if (r) { NW.veh = r.veh; NW.ai = `${VNAME[r.veh]} öneriyorum. ${r.why}`; if (!NW.note) NW.note = t; render(true); } },
  nwStep3: () => { NW.step = 3; if (!NW.note && NW.desc) NW.note = NW.desc; render(true); },
  nwSubmit: async () => {
    const n = NW; if (n.busy) return; n.busy = true; render(true);
    const r = await act(() => POST('/api/orders', { pickup: n.pick, drop: n.drop, veh: n.veh, km: n.quote.km, pro: n.pro, pay: 'cash', note: n.note, recv_name: n.recv_name, recv_phone: n.recv_phone }), 'Siparişin alındı');
    n.busy = false; if (r) { resetNW(); go('#/c/order/' + r.id); } else render(true);
  }
});

/* ---------- Sipariş takip ---------- */
C['c/order'] = async id => {
  const o = await GET('/api/orders/' + id); CUR.orderId = o.id; CUR.veh = o.veh; const d = o.driver;
  let sheet = '';
  if (o.status === 'open') {
    sheet = `<div class="row" style="gap:14px"><div class="spin d" style="width:30px;height:30px"></div><div><h2 style="margin:0">Sürücü aranıyor…</h2><div class="sm mut">Yakındaki ${VNAME[o.veh].toLowerCase()} sürücülerine iletildi</div></div></div>
    ${o.bids && o.bids.length ? `<h3 class="mt16">Gelen teklifler (${o.bids.length})</h3>${o.bids.map(b => `<div class="card flat row" style="margin-bottom:8px"><div class="av s">${initials(b.driver.name)}</div><div style="flex:1"><div class="b">${esc(b.driver.name)}</div><div class="xs mut">${stars(b.driver.rating)} · ${b.driver.completed} teslimat · ${esc(b.driver.plate)}</div></div><div style="text-align:right"><div class="b" style="font-size:18px">${TL(b.amount)}</div><button class="btn s mt8" data-a="acceptBid" data-o="${o.id}" data-b="${b.id}">Kabul et</button></div></div>`).join('')}` : `<p class="sm mut mt12">Sürücüler fiyata teklif verebilir; gelen teklifler burada görünür. Uygun sürücü bulunamazsa sipariş 30 dk sonra otomatik iptal edilir.</p>`}
    <div class="sum mt8"><div class="row sb"><span class="mut">Fiyat</span><b>${TL(o.fare)}</b></div></div><button class="btn line mt12" data-a="cancelOrder" data-id="${o.id}">Siparişi iptal et</button>`;
  } else if (o.status === 'accepted' || o.status === 'picked') {
    sheet = `<div class="row sb"><h2 style="margin:0">${o.status === 'accepted' ? 'Sürücü alınış noktasına geliyor' : 'Yükün yolda'}</h2></div>${stepper(o.status)}
    <div class="card flat row mt12"><div class="av">${initials(d.name)}</div><div style="flex:1"><div class="b" style="font-size:17px">${esc(d.name)}</div><div class="sm mut">${stars(d.rating)} · ${esc(d.plate)} · ${VNAME[o.veh]}${d.pro ? ' · <span class="pill gold">Pro</span>' : ''}</div></div><a class="fab" style="background:var(--ok);color:#fff;text-decoration:none" href="tel:${esc(d.phone)}" aria-label="Ara">${I('phone')}</a></div>
    <div class="mut xs c mt8">Teslimat PIN kodu — sürücüye yükü teslim alırken söyle</div><div class="pin mt8">${esc(o.pin)}</div>
    <div class="sum mt12"><div class="row sb"><span class="mut">Ücret (teslimatta nakit)</span><b>${TL(o.fare)}</b></div></div>
    ${o.status === 'accepted' ? `<button class="btn line mt12" data-a="cancelOrder" data-id="${o.id}">Siparişi iptal et</button>` : ''}`;
  } else if (o.status === 'delivered') {
    sheet = `<div class="c"><div class="ic g" style="margin:0 auto 10px;width:64px;height:64px;border-radius:22px">${I('check', 'l')}</div><h2>Teslim edildi</h2><p class="mut sm" style="margin:0">${esc(o.drop.text)} · ${TL(o.fare)}</p>
    ${o.rating ? `<p class="mt12">Puanın: <b style="color:#F5B301">${'★'.repeat(o.rating)}</b></p>` : `<h3 class="mt16">Sürücüyü puanla</h3><div class="stars">${[1, 2, 3, 4, 5].map(i => `<button class="${(FORM.st || 0) >= i ? 'on' : ''}" data-a="setStar" data-n="${i}">${I('star')}</button>`).join('')}</div><textarea class="ta" style="height:60px" placeholder="Yorum (isteğe bağlı)" data-m="review">${esc(FORM.review || '')}</textarea><button class="btn mt8" data-a="rate" data-id="${o.id}" ${FORM.st ? '' : 'disabled'}>Gönder</button>`}
    <button class="btn soft mt8" data-a="newOrder">Yeni sipariş</button></div>`;
  } else sheet = `<div class="c"><div class="ic r" style="margin:0 auto 10px;width:64px;height:64px;border-radius:22px">${I('x', 'l')}</div><h2>Sipariş iptal edildi</h2><p class="mut sm">${o.cancel_by === 'timeout' ? 'Uygun sürücü bulunamadı.' : ''}</p><button class="btn mt8" data-a="newOrder">Yeni sipariş</button></div>`;
  const html = topbar(fabBack, `<div class="glass" style="padding:10px 14px;font-weight:700">#${esc(o.code)}</div>`) + `<div class="sheet" style="max-height:66%">${sheet}</div>`;
  return {
    mode: 'map', tab: false, html, after: async () => {
      M.g && M.g.clearLayers(); M.pin(o.pickup.lat, o.pickup.lng, '#10B981', 'A'); M.pin(o.drop.lat, o.drop.lng, '#FF8A33', 'B'); const pts = [[o.pickup.lat, o.pickup.lng], [o.drop.lat, o.drop.lng]];
      if (d && d.lat != null && ['accepted', 'picked'].includes(o.status)) { M.setCar(d.lat, d.lng, o.veh); pts.push([d.lat, d.lng]); }
      M.fit(pts, window.innerHeight * .5); geoRoute(o.pickup, o.drop).then(r => { if (CUR.orderId === o.id && M.g) { M.line(r.coords); } }).catch(() => { });
      clearInterval(CUR.t); CUR.t = setInterval(() => { if (/c\/order/.test(location.hash)) refresh(0); else clearInterval(CUR.t); }, 15000);
    }
  };
};
Object.assign(ACT, {
  acceptBid: async el => { if (await act(() => POST(`/api/orders/${el.dataset.o}/accept-bid/${el.dataset.b}`), 'Teklif kabul edildi')) render(true); },
  cancelOrder: el => modal(mh('Siparişi iptal et', `<p class="mut">Bu siparişi iptal etmek istediğine emin misin?</p><button class="btn line" data-a="cancelYes" data-id="${el.dataset.id}">Evet, iptal et</button><button class="btn soft" data-a="closeModal">Vazgeç</button>`)),
  cancelYes: async el => { closeModal(); if (await act(() => POST(`/api/orders/${el.dataset.id}/cancel`), 'Sipariş iptal edildi')) go('#/c/home'); },
  setStar: el => { FORM.st = +el.dataset.n; render(true); },
  rate: async el => { if (await act(() => POST(`/api/orders/${el.dataset.id}/rate`, { stars: FORM.st, review: FORM.review }), 'Teşekkürler!')) { FORM = {}; render(true); } }
});

/* ---------- Siparişler ---------- */
C['c/orders'] = async () => {
  const { orders } = await GET('/api/orders');
  return { mode: 'page', tab: true, html: pageHead('Siparişlerim') + (orders.length ? orders.map(o => `<div class="card click" data-a="go" data-h="#/c/order/${o.id}"><div class="row sb mb8">${statusPill(o.status)}<span class="xs mut">${dt(o.created)}</span></div>${stops(o.pickup.text, o.drop.text)}<div class="hr"></div><div class="row sb"><span class="sm mut">${I(VICON[o.veh], 's')} ${VNAME[o.veh]}${o.pro ? ' · Pro' : ''} · ${o.km} km</span><b>${TL(o.fare)}</b></div></div>`).join('') : empty('package', 'Henüz siparişin yok', 'İlk gönderini hemen oluştur.')) };
};

/* ---------- Ortak: mesajlar ve destek ---------- */
const msgIc = { sys: ['bell', ''], ord: ['package', 'o'], dsc: ['gift', 'g'] };
const MSGS = async () => { const { messages } = await GET('/api/messages'); if (ST.me) ST.me.unread = 0; return { mode: 'page', tab: true, html: pageHead('Mesajlar') + (messages.length ? `<div class="card" style="padding:4px 14px">${messages.map(m => `<div class="li" style="cursor:default"><div class="ic ${msgIc[m.kind] ? msgIc[m.kind][1] : ''}">${I(msgIc[m.kind] ? msgIc[m.kind][0] : 'bell')}</div><div style="flex:1"><div class="sm">${esc(m.text)}</div><div class="xs mut mt8" style="margin-top:3px">${ago(m.created)}</div></div>${m.read ? '' : '<span class="pill brand">Yeni</span>'}</div>`).join('')}</div>` : empty('bell', 'Mesaj yok', 'Bildirimlerin burada görünür.')) }; };
C['c/msgs'] = MSGS; VIEWS.driver['d/msgs'] = MSGS;
const SUPPORT = async () => {
  const { messages } = await GET('/api/support'), tel = ST.cfg.support_phone;
  return {
    mode: 'page', tab: false, html: pageHead('Destek') + `<div class="card flat sm">${I('headset', 's')} Sorularını yaz; asistanımız anında yanıtlar, gerekirse ekibimize iletir.${tel ? ` Acil durumda: <a href="tel:${esc(tel)}"><b>${esc(tel)}</b></a>` : ''}</div>
    <div class="chat">${[{ who: 'bot', text: 'Merhaba! Siparişler, bakiye, teknik hizmet bedeli veya Pro hakkında sorabilirsin.' }, ...messages].map(m => `<div class="bub ${m.who}">${esc(m.text)}</div>`).join('')}</div>
    <div class="row" style="position:sticky;bottom:0;background:var(--bg);padding:8px 0"><div class="field" style="flex:1;height:50px"><input id="supIn" placeholder="Mesajını yaz…" data-m="sup" autocomplete="off"></div><button class="fab" style="background:var(--grad);color:#fff;width:50px;height:50px" data-a="supSend" aria-label="Gönder">${I('send')}</button></div>`, after() { const v = $('#view'); v.scrollTop = v.scrollHeight; }
  };
};
C['c/support'] = SUPPORT; VIEWS.driver['d/help'] = SUPPORT;
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'supIn') ACT.supSend(); });
ACT.supSend = async () => { const t = (FORM.sup || '').trim(); if (!t) return; FORM.sup = ''; const el = $('#supIn'); if (el) { el.value = ''; el.disabled = true; } await act(() => POST('/api/support', { text: t })); render(true); };

/* ---------- Hesabım (müşteri) ---------- */
C['c/me'] = () => {
  const me = ST.me;
  return {
    mode: 'page', tab: true, html: pageHead('Hesabım') + `<div class="hero"><div class="row"><div class="av" style="background:rgba(255,255,255,.22)">${initials(me.name)}</div><div><div class="b" style="font-size:20px">${esc(me.name || 'İsimsiz')}</div><div style="opacity:.85">${esc(me.phone)}</div></div></div></div>
    <div class="card" style="padding:4px 14px"><button class="li" data-a="editName"><div class="ic">${I('edit')}</div><div class="b">Adımı düzenle</div><div class="sp"></div>${I('right', 's')}</button>
    <button class="li" data-a="go" data-h="#/c/support"><div class="ic o">${I('headset')}</div><div class="b">Destek</div><div class="sp"></div>${I('right', 's')}</button>
    <button class="li" data-a="dark"><div class="ic y">${I(document.body.classList.contains('dark') ? 'sun' : 'moon')}</div><div class="b">${document.body.classList.contains('dark') ? 'Açık' : 'Koyu'} tema</div></button>
    <button class="li" data-a="logout"><div class="ic r">${I('logout')}</div><div class="b bad">Çıkış yap</div></button><button class="li" data-a="delAsk"><div class="ic r">${I('x')}</div><div class="b bad">Hesabımı sil</div></button></div><p class="c xs mut"><a href="/yasal/gizlilik.html" target="_blank">Gizlilik</a> · <a href="/yasal/kullanim.html" target="_blank">Koşullar</a> · <a href="/yasal/kvkk.html" target="_blank">KVKK</a><br>Şıp · Sürüm 1.0</p>`
  };
};
ACT.editName = () => modal(mh('Adını düzenle', `<div class="field"><input data-m="nm" value="${esc(ST.me.name || '')}" placeholder="Ad soyad"></div><button class="btn mt12" data-a="saveName">Kaydet</button>`));
ACT.saveName = async () => { if (await act(() => PUT('/api/me', { name: FORM.nm || ST.me.name }), 'Kaydedildi')) { closeModal(); await loadMe(); render(true); } };
