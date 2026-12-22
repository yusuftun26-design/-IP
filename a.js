'use strict';
/* ===== Yönetim paneli ===== */
const A = VIEWS.admin;
const NAVA = [['a/dash', 'chart', 'Genel bakış'], ['a/drivers', 'users', 'Sürücüler', 'drivers_pending'], ['a/orders', 'package', 'Siparişler'], ['a/money', 'wallet', 'Bakiye talepleri', 'money'], ['a/live', 'map', 'Canlı harita'], ['a/users', 'user', 'Müşteriler'], ['a/support', 'headset', 'Destek'], ['a/settings', 'gear', 'Ayarlar']];
let ASTAT = null;
async function shell(active, content, extra) {
  try { ASTAT = await GET('/api/admin/stats'); } catch { }
  const s = ASTAT || {}, cnt = k => k === 'money' ? (s.topups_pending || 0) + (s.withdrawals_pending || 0) : s[k] || 0;
  const side = `<div class="side"><div class="row brand" style="padding:6px 8px 16px"><div class="av s" style="border-radius:14px">Ş</div><div><div class="b">Şıp Yönetim</div><div class="xs mut">${esc(ST.me.phone)}</div></div></div>${NAVA.map(([h, ic, t, ck]) => `<button class="${h === active ? 'on' : ''}" data-a="go" data-h="#/${h}">${I(ic)}<span>${t}</span>${ck && cnt(ck) ? `<span class="cnt">${cnt(ck)}</span>` : ''}</button>`).join('')}<div class="sp"></div><button data-a="dark">${I(document.body.classList.contains('dark') ? 'sun' : 'moon')}<span>Tema</span></button><button data-a="logout">${I('logout')}<span>Çıkış</span></button></div>`;
  return { mode: 'page', tab: false, wide: true, html: `<div class="adm">${side}<div class="main">${content}</div></div>`, ...(extra || {}) };
}
const ptitle = (t, r) => `<div class="row sb mb12 wrap"><h1 style="font-size:26px;margin:0">${t}</h1>${r || ''}</div>`;
const SP = { draft: ['Taslak', ''], pending: ['Onay bekliyor', 'warn'], approved: ['Onaylı', 'ok'], rejected: ['Reddedildi', 'bad'] };

A['a/dash'] = async () => {
  const s = await GET('/api/admin/stats'), mx = Math.max(1, ...s.days.map(d => d.n)), mxr = Math.max(1, ...s.days.map(d => d.rev));
  const bars = (k, m, fm) => `<div class="bars">${s.days.map((d, i) => `<div class="${i === 6 ? 't' : ''}" style="height:${Math.max(3, d[k] / m * 100)}%"><b>${fm ? fm(d[k]) : d[k]}</b><span>${d.d}</span></div>`).join('')}</div>`;
  const st = (t, v, c, ic) => `<div class="stat"><div class="row sb"><div class="xs mut">${t}</div><div class="ic ${c || ''}" style="width:34px;height:34px;border-radius:11px">${I(ic, 's')}</div></div><div class="n">${v}</div></div>`;
  return shell('a/dash', ptitle('Genel bakış', `<button class="btn s soft" data-a="refreshAdm">${I('refresh', 's')} Yenile</button>`) + `
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-bottom:14px">
  ${st('Bugünkü sipariş', s.orders_today, '', 'package')}${st('Açık sipariş', s.open, 'o', 'clock')}${st('Aktif teslimat', s.active, 'g', 'truck')}${st('Çevrimiçi sürücü', s.drivers_online + ' / ' + s.drivers_total, 'g', 'users')}
  ${st('Toplam ciro (GMV)', TL(s.gmv), '', 'chart')}${st('Hizmet bedeli geliri', TL(s.fee_total), 'y', 'wallet')}${st('Bugünkü gelir', TL(s.fee_today), 'y', 'bolt')}${st('Sürücü bakiyeleri', TL(s.balances), '', 'card')}</div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px"><div class="card"><h3>Son 7 gün · sipariş</h3>${bars('n', mx)}</div><div class="card"><h3>Son 7 gün · hizmet bedeli geliri (₺)</h3>${bars('rev', mxr)}</div></div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">${[['Onay bekleyen sürücü', s.drivers_pending, '#/a/drivers'], ['Bekleyen bakiye yükleme', s.topups_pending, '#/a/money'], ['Bekleyen çekim', s.withdrawals_pending, '#/a/money']].map(([t, n, h]) => `<div class="card click row sb" data-a="go" data-h="${h}"><div><div class="xs mut">${t}</div><div class="b" style="font-size:24px">${n}</div></div>${I('right')}</div>`).join('')}</div>`);
};
ACT.refreshAdm = () => render(true);

let ADF = { drivers: 'pending', orders: '' };
A['a/drivers'] = async () => {
  const { drivers } = await GET('/api/admin/drivers' + (ADF.drivers ? '?status=' + ADF.drivers : ''));
  const tabs = [['pending', 'Bekleyen'], ['approved', 'Onaylı'], ['rejected', 'Reddedilen'], ['', 'Tümü']];
  return shell('a/drivers', ptitle('Sürücüler') + `<div class="seg mb12" style="max-width:480px">${tabs.map(([k, t]) => `<button class="${ADF.drivers === k ? 'on' : ''}" data-a="adFilter" data-g="drivers" data-k="${k}">${t}</button>`).join('')}</div>
  <div class="card" style="padding:6px 8px;overflow:auto">${drivers.length ? `<table class="t"><tr><th>Sürücü</th><th>Araç</th><th>Durum</th><th>Bakiye</th><th>Teslimat</th><th>Puan</th><th></th></tr>${drivers.map(d => `<tr><td><div class="b">${esc(d.name || '—')} ${d.pro ? '<span class="pill gold">Pro</span>' : ''}</div><div class="xs mut">${esc(d.phone)}</div></td><td>${VNAME[d.vehicle]}<div class="xs mut">${esc(d.plate || '—')}</div></td><td><span class="pill ${SP[d.status][1]}">${SP[d.status][0]}</span>${d.online ? ' <span class="pill ok">Çevrimiçi</span>' : ''}</td><td>${TL(d.balance)}</td><td>${d.completed}</td><td>${d.rating || '—'}</td><td style="text-align:right"><button class="btn s soft" data-a="drvOpen" data-id="${d.id}">İncele</button></td></tr>`).join('')}</table>` : empty('users', 'Kayıt yok')}</div>`);
};
ACT.adFilter = el => { ADF[el.dataset.g] = el.dataset.k; render(true); };
ACT.drvOpen = async el => {
  const { drivers } = await GET('/api/admin/drivers'), d = drivers.find(x => x.id == el.dataset.id); if (!d) return;
  const DN = { kimlik: 'Kimlik', ehliyet: 'Ehliyet', ruhsat: 'Ruhsat', selfie: 'Selfie', sabika: 'Sabıka kaydı' };
  modal(mh(esc(d.name || 'Sürücü'), `<div class="row wrap g8 mb12"><span class="pill ${SP[d.status][1]}">${SP[d.status][0]}</span><span class="pill">${VNAME[d.vehicle]} · ${esc(d.plate || '—')}</span><span class="pill">${esc(d.phone)}</span><span class="pill ok">${TL(d.balance)}</span></div>
  ${d.docs.length ? `<div class="docs">${d.docs.map(k => `<a href="/api/admin/doc/${d.id}/${k}?t=${encodeURIComponent(ST.token)}" target="_blank" rel="noopener"><img loading="lazy" src="/api/admin/doc/${d.id}/${k}?t=${encodeURIComponent(ST.token)}" alt="${DN[k]}"><div class="xs b c" style="padding:6px">${DN[k]}</div></a>`).join('')}</div>` : '<div class="mut sm">Belge yüklenmemiş.</div>'}
  <div class="row g8 mt16">${d.status !== 'approved' ? `<button class="btn ok" data-a="drvApprove" data-id="${d.id}">Onayla</button>` : ''}${d.status !== 'rejected' ? `<button class="btn line" style="margin:0" data-a="drvReject" data-id="${d.id}">Reddet</button>` : ''}</div>
  ${d.status === 'approved' ? `<div class="hr"></div><div class="row sb"><div><div class="b">Pro üyelik</div><div class="xs mut">Koşulları atlayarak ver / al</div></div><button class="tg ${d.pro ? 'on' : ''}" data-a="drvPro" data-id="${d.id}" data-v="${d.pro ? 0 : 1}"></button></div>
  <label class="l">Bakiye düzeltme</label><div class="row g8"><div class="field" style="flex:1;height:46px"><input type="tel" data-m="adj" placeholder="+100 veya -50"></div><div class="field" style="flex:1.4;height:46px"><input data-m="adjr" placeholder="Açıklama"></div><button class="btn s" data-a="drvAdj" data-id="${d.id}">Uygula</button></div>` : ''}`));
};
Object.assign(ACT, {
  drvApprove: async el => { if (await act(() => POST(`/api/admin/drivers/${el.dataset.id}/approve`), 'Sürücü onaylandı')) { closeModal(); render(true); } },
  drvReject: el => modal(mh('Başvuruyu reddet', `<label class="l" style="margin-top:0">Red nedeni (sürücüye gösterilir)</label><textarea class="ta" data-m="rr" placeholder="Örn: Ehliyet fotoğrafı okunaksız"></textarea><button class="btn line mt12" data-a="drvRejectGo" data-id="${el.dataset.id}">Reddet</button>`)),
  drvRejectGo: async el => { if (await act(() => POST(`/api/admin/drivers/${el.dataset.id}/reject`, { reason: FORM.rr }), 'Başvuru reddedildi')) { closeModal(); render(true); } },
  drvPro: async el => { if (await act(() => POST(`/api/admin/drivers/${el.dataset.id}/pro`, { pro: +el.dataset.v }), 'Güncellendi')) { closeModal(); render(true); } },
  drvAdj: async el => { if (await act(() => POST(`/api/admin/drivers/${el.dataset.id}/adjust`, { amount: FORM.adj, reason: FORM.adjr }), 'Bakiye güncellendi')) { closeModal(); render(true); } }
});

A['a/orders'] = async () => {
  const { orders } = await GET('/api/admin/orders' + (ADF.orders ? '?status=' + ADF.orders : '')), tabs = [['', 'Tümü'], ['open', 'Açık'], ['accepted', 'Yolda'], ['picked', 'Taşınıyor'], ['delivered', 'Teslim'], ['cancelled', 'İptal']];
  return shell('a/orders', ptitle('Siparişler') + `<div class="seg mb12" style="max-width:640px">${tabs.map(([k, t]) => `<button class="${ADF.orders === k ? 'on' : ''}" data-a="adFilter" data-g="orders" data-k="${k}">${t}</button>`).join('')}</div>
  <div class="card" style="padding:6px 8px;overflow:auto">${orders.length ? `<table class="t"><tr><th>Kod</th><th>Müşteri</th><th>Güzergah</th><th>Araç</th><th>Sürücü</th><th>Ücret</th><th>Bedel</th><th>Durum</th><th></th></tr>${orders.map(o => `<tr><td><b>#${o.code}</b><div class="xs mut">${dt(o.created)}</div></td><td>${esc(o.customer.name || '—')}<div class="xs mut">${esc(o.customer.phone)}</div></td><td style="max-width:260px"><div class="xs">${esc(o.pickup.text)}</div><div class="xs mut">→ ${esc(o.drop.text)}</div></td><td>${VNAME[o.veh]}${o.pro ? ' 💎' : ''}<div class="xs mut">${o.km} km</div></td><td>${o.driver ? esc(o.driver.name) + `<div class="xs mut">${esc(o.driver.plate)}</div>` : '—'}</td><td>${TL(o.fare)}</td><td>${o.fee ? TL(o.fee) : '—'}</td><td>${statusPill(o.status)}</td><td>${['open', 'accepted', 'picked'].includes(o.status) ? `<button class="btn s soft" data-a="admCancel" data-id="${o.id}">İptal</button>` : ''}</td></tr>`).join('')}</table>` : empty('package', 'Sipariş yok')}</div>`);
};
ACT.admCancel = el => modal(mh('Siparişi iptal et', `<p class="mut sm">Sipariş iptal edilir; sürücüye hizmet bedeli iade edilir ve taraflara bildirim gider.</p><button class="btn line" data-a="admCancelYes" data-id="${el.dataset.id}">İptal et</button>`));
ACT.admCancelYes = async el => { if (await act(() => POST(`/api/admin/orders/${el.dataset.id}/cancel`), 'Sipariş iptal edildi')) { closeModal(); render(true); } };

A['a/money'] = async () => {
  const m = await GET('/api/admin/money'), TS = { pending: ['Bekliyor', 'warn'], approved: ['Onaylandı', 'ok'], rejected: ['Reddedildi', 'bad'], paid: ['Ödendi', 'ok'] };
  return shell('a/money', ptitle('Bakiye talepleri') + `<h3>Yükleme talepleri (Havale/EFT)</h3><div class="card" style="padding:6px 8px;overflow:auto">${m.topups.length ? `<table class="t"><tr><th>Sürücü</th><th>Tutar</th><th>Yöntem</th><th>Tarih</th><th>Durum</th><th></th></tr>${m.topups.map(t => `<tr><td><b>${esc(t.name || '—')}</b><div class="xs mut">${esc(t.phone)} · ŞIP${t.user_id}</div></td><td><b>${TL(t.amount)}</b></td><td>${t.method}</td><td>${dt(t.created)}</td><td><span class="pill ${TS[t.status][1]}">${TS[t.status][0]}</span></td><td style="text-align:right;white-space:nowrap">${t.status === 'pending' ? `<button class="btn s ok" data-a="moneyAct" data-u="topups" data-id="${t.id}" data-x="approve">Onayla</button> <button class="btn s soft" data-a="moneyAct" data-u="topups" data-id="${t.id}" data-x="reject">Reddet</button>` : ''}</td></tr>`).join('')}</table>` : empty('wallet', 'Talep yok')}</div>
  <h3 class="mt16">Çekim talepleri</h3><div class="card" style="padding:6px 8px;overflow:auto">${m.withdrawals.length ? `<table class="t"><tr><th>Sürücü</th><th>Tutar</th><th>IBAN</th><th>Tarih</th><th>Durum</th><th></th></tr>${m.withdrawals.map(w => `<tr><td><b>${esc(w.name || '—')}</b><div class="xs mut">${esc(w.phone)}</div></td><td><b>${TL(w.amount)}</b></td><td class="xs" style="word-break:break-all;max-width:230px">${esc(w.iban)}</td><td>${dt(w.created)}</td><td><span class="pill ${TS[w.status][1]}">${TS[w.status][0]}</span></td><td style="text-align:right;white-space:nowrap">${w.status === 'pending' ? `<button class="btn s ok" data-a="moneyAct" data-u="withdrawals" data-id="${w.id}" data-x="paid">Ödendi</button> <button class="btn s soft" data-a="moneyAct" data-u="withdrawals" data-id="${w.id}" data-x="reject">Reddet</button>` : ''}</td></tr>`).join('')}</table>` : empty('wallet', 'Talep yok')}</div>`);
};
ACT.moneyAct = async el => { if (await act(() => POST(`/api/admin/${el.dataset.u}/${el.dataset.id}/${el.dataset.x}`), 'İşlem tamamlandı')) render(true); };

A['a/users'] = async () => {
  const { users } = await GET('/api/admin/users');
  return shell('a/users', ptitle('Müşteriler') + `<div class="card" style="padding:6px 8px;overflow:auto">${users.length ? `<table class="t"><tr><th>Müşteri</th><th>Telefon</th><th>Sipariş</th><th>Kayıt</th></tr>${users.map(u => `<tr><td><b>${esc(u.name || '—')}</b></td><td>${esc(u.phone)}</td><td>${u.orders}</td><td>${dt(u.created)}</td></tr>`).join('')}</table>` : empty('users', 'Müşteri yok')}</div>`);
};

A['a/support'] = async () => {
  const { threads } = await GET('/api/admin/support');
  return shell('a/support', ptitle('Destek talepleri') + `<div class="card" style="padding:4px 14px">${threads.length ? threads.map(t => `<button class="li" data-a="supOpen" data-u="${t.user_id}" data-n="${esc(t.name || t.phone)}"><div class="av s">${initials(t.name)}</div><div style="flex:1;min-width:0"><div class="b">${esc(t.name || '—')} <span class="pill">${t.role === 'driver' ? 'Sürücü' : 'Müşteri'}</span></div><div class="xs mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.who === 'user' ? '' : '↩ '}${esc(t.text)}</div></div><span class="xs mut">${ago(t.created)}</span></button>`).join('') : empty('headset', 'Talep yok')}</div>`);
};
ACT.supOpen = async el => { const { messages } = await GET('/api/admin/support/' + el.dataset.u); modal(mh(esc(el.dataset.n), `<div class="chat">${messages.map(m => `<div class="bub ${m.who}">${esc(m.text)}</div>`).join('')}</div><div class="row g8"><div class="field" style="flex:1;height:48px"><input data-m="ar" placeholder="Yanıt yaz…"></div><button class="btn s" data-a="supReply" data-u="${el.dataset.u}" data-n="${esc(el.dataset.n)}">Gönder</button></div>`)); };
ACT.supReply = async el => { if (!FORM.ar) return; if (await act(() => POST('/api/admin/support/' + el.dataset.u, { text: FORM.ar }), 'Yanıt gönderildi')) { FORM.ar = ''; ACT.supOpen({ dataset: { u: el.dataset.u, n: el.dataset.n } }); } };

A['a/live'] = async () => {
  const { drivers } = await GET('/api/admin/drivers?status=approved'), { orders } = await GET('/api/admin/orders?status=open');
  return {
    mode: 'map', tab: false, wide: true, html: topbar(`<button class="fab" data-a="go" data-h="#/a/dash" aria-label="Geri">${I('left')}</button>`, `<div class="glass" style="padding:10px 14px;font-weight:700">${I('map', 's')} Canlı harita · ${drivers.filter(d => d.online).length} sürücü · ${orders.length} açık sipariş</div>`),
    after: () => { M.g && M.g.clearLayers(); const pts = []; drivers.filter(d => d.online && d.lat != null).forEach(d => { M.carMarker(d.lat, d.lng, d.vehicle, `${d.name} · ${d.plate}`); pts.push([d.lat, d.lng]); }); orders.forEach(o => { M.pin(o.pickup.lat, o.pickup.lng, '#FF6B6B', '₺'); pts.push([o.pickup.lat, o.pickup.lng]); }); pts.length ? M.fit(pts, 80) : M.center(41.03, 29.0, 11); }
  };
};

const SET = [['Gelir', [['fee_rate', 'Teknik hizmet bedeli (%)'], ['pro_mult', 'Pro fiyat çarpanı'], ['welcome_bonus', 'Hoş geldin bonusu (₺)'], ['ref_bonus', 'Davet bonusu (₺)'], ['bid_pct', 'Pazarlık aralığı (±%)']]],
['Fiyatlandırma (₺)', [['p_moto_base', 'Motosiklet · açılış'], ['p_moto_km', 'Motosiklet · km başı'], ['p_moto_min', 'Motosiklet · asgari'], ['p_van_base', 'Panelvan · açılış'], ['p_van_km', 'Panelvan · km başı'], ['p_van_min', 'Panelvan · asgari'], ['p_kam_base', 'Kamyonet · açılış'], ['p_kam_km', 'Kamyonet · km başı'], ['p_kam_min', 'Kamyonet · asgari']]],
['Davet geliri (hizmet bedelinden %)', [['ref_share', '1. kademe payı (%)'], ['ref_n2', '2. kademe için müşteri sayısı'], ['ref_share2', '2. kademe payı (%)'], ['ref_n3', '3. kademe için müşteri sayısı'], ['ref_share3', '3. kademe payı (%)']]],
['Pro koşulları', [['pro_orders', 'Gereken teslimat'], ['pro_days', 'Gereken gün'], ['pro_min_rating', 'Asgari puan']]],
['Şirket bilgileri (yasal sayfalarda görünür)', [['co_name', 'Ticari unvan'], ['co_addr', 'Adres'], ['co_mail', 'E-posta'], ['co_tel', 'Telefon'], ['co_city', 'Yetkili şehir'], ['co_no', 'Vergi / MERSİS / VERBİS no']]],
['Ödeme ve destek', [['iban_name', 'Hesap sahibi'], ['iban', 'IBAN'], ['min_topup', 'Asgari yükleme (₺)'], ['support_phone', 'Destek telefonu'], ['auto_cancel_min', 'Otomatik iptal (dk)'], ['istanbul_only', 'Yalnızca İstanbul (1/0)']]]];
A['a/settings'] = async () => {
  const { settings: s } = await GET('/api/admin/settings');
  return shell('a/settings', ptitle('Ayarlar') + SET.map(([t, f]) => `<div class="card"><h3>${t}</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:4px 12px">${f.map(([k, l]) => `<div><label class="l">${l}</label><div class="field" style="height:48px"><input data-m="s_${k}" data-st="${k}" value="${esc(FORM['s_' + k] != null ? FORM['s_' + k] : s[k])}"></div></div>`).join('')}</div></div>`).join('') + `<button class="btn" style="max-width:320px" data-a="saveSettings">Kaydet</button><p class="xs mut mt8">Yeni fiyatlar ve oranlar yeni siparişlere uygulanır.</p>`);
};
ACT.saveSettings = async () => { const body = {}; document.querySelectorAll('[data-st]').forEach(i => body[i.dataset.st] = i.value); if (await act(() => PUT('/api/admin/settings', body), 'Ayarlar kaydedildi')) { ST.cfg = await GET('/api/config'); FORM = {}; render(true); } };
