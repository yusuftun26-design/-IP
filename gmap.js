/* Google Haritalar katmanı: anahtar tanımlıysa Leaflet yerine Google kullanılır; hata olursa eski harita çalışmaya devam eder */
const GMAP = {
  ok: false, tried: false, tok: null,
  load(key) {
    this.tried = true;
    return new Promise(res => {
      const t = setTimeout(() => res(false), 8000);
      window.__gmReady = async () => {
        try {
          await google.maps.importLibrary('maps'); await google.maps.importLibrary('places');
          try { await google.maps.importLibrary('routes'); } catch { }
          try { await google.maps.importLibrary('geocoding'); } catch { }
          GMAP.setup(); GMAP.ok = true; clearTimeout(t); res(true);
        } catch (e) { console.warn('Google Haritalar yüklenemedi', e); clearTimeout(t); res(false); }
      };
      window.gm_authFailure = () => { console.warn('Google anahtarı reddedildi'); };
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=tr&region=TR&loading=async&v=weekly&callback=__gmReady`;
      s.async = true; s.onerror = () => { clearTimeout(t); res(false); };
      document.head.appendChild(s);
    });
  },
  setup() {
    class HtmlOv extends google.maps.OverlayView {
      constructor(lat, lng, html, w, h, ax, ay, z, tip) { super(); this.p = new google.maps.LatLng(lat, lng); this.html = html; this.w = w; this.h = h; this.ax = ax; this.ay = ay; this.z = z || 1; this.tip = tip || ''; }
      onAdd() { this.el = document.createElement('div'); const e = this.el; e.style.cssText = `position:absolute;width:${this.w}px;height:${this.h}px;z-index:${this.z}`; e.innerHTML = this.html; if (this.tip) e.title = this.tip; this.getPanes().overlayMouseTarget.appendChild(e); }
      draw() { const pr = this.getProjection(); if (!pr || !this.el) return; const pt = pr.fromLatLngToDivPixel(this.p); if (pt) { this.el.style.left = (pt.x - this.ax) + 'px'; this.el.style.top = (pt.y - this.ay) + 'px'; } }
      onRemove() { if (this.el) { this.el.remove(); this.el = null; } }
      setPos(lat, lng) { this.p = new google.maps.LatLng(lat, lng); this.draw(); }
    }
    const add = (o, x) => { o.setMap(x.map); x.items.push(o); return o; };
    Object.assign(M, {
      items: [],
      init() {
        if (this.map) return;
        this.map = new google.maps.Map($('#map'), { center: { lat: 41.03, lng: 29.0 }, zoom: 11, disableDefaultUI: true, clickableIcons: false, gestureHandling: 'greedy', backgroundColor: '#e8eaf0', styles: [{ featureType: 'poi.business', stylers: [{ visibility: 'off' }] }] });
        this.g = { clearLayers: () => M.wipe() };
        this.map.addListener('click', e => this.onTap && this.onTap({ lat: e.latLng.lat(), lng: e.latLng.lng() }));
        this.ready = true;
      },
      show(on) { const e = $('#map'); e.classList.toggle('off', !on); if (on) { this.init(); setTimeout(() => this.map && google.maps.event.trigger(this.map, 'resize'), 60); } },
      wipe() { this.items.forEach(o => o.setMap(null)); this.items = []; this.car = null; this.me = null; },
      clear() { this.wipe(); this.onTap = null; },
      pin(lat, lng, color, label) { if (!this.g) return; return add(new HtmlOv(lat, lng, `<div class="mk" style="background:${color}"><i>${label || ''}</i></div>`, 34, 34, 17, 41, 5), this); },
      carMarker(lat, lng, v, tip) { if (!this.g) return; return add(new HtmlOv(lat, lng, `<div class="mkc">${I(VICON[v] || 'truck')}</div>`, 40, 40, 20, 20, 9, tip), this); },
      setCar(lat, lng, v) { if (!this.g) return; if (this.car) this.car.setPos(lat, lng); else this.car = this.carMarker(lat, lng, v); },
      setMe(lat, lng) { if (!this.g) return; if (this.me) this.me.setPos(lat, lng); else this.me = add(new HtmlOv(lat, lng, '<div class="pulse"></div>', 18, 18, 9, 9, 8), this); },
      circle(lat, lng, r, color, fo) { if (!this.g) return; add(new google.maps.Circle({ center: { lat, lng }, radius: r, strokeWeight: 0, fillColor: color, fillOpacity: fo, clickable: false }), this); },
      label(lat, lng, html) { if (!this.g) return; add(new HtmlOv(lat, lng, html, 0, 0, 0, 0, 6), this); },
      line(coords) { if (this.g && coords.length > 1) { const path = coords.map(c => ({ lat: c[0], lng: c[1] })); add(new google.maps.Polyline({ path, strokeColor: '#ffffff', strokeWeight: 9, strokeOpacity: .9, clickable: false }), this); add(new google.maps.Polyline({ path, strokeColor: '#5B5BF0', strokeWeight: 5, strokeOpacity: 1, clickable: false }), this); } },
      fit(pts, bottom) {
        if (!this.map || !pts.length) return;
        if (pts.length === 1) { this.map.setCenter({ lat: pts[0][0], lng: pts[0][1] }); this.map.setZoom(15); return; }
        const b = new google.maps.LatLngBounds(); pts.forEach(p => b.extend({ lat: p[0], lng: p[1] }));
        this.map.fitBounds(b, { top: 96, left: 36, right: 36, bottom: bottom || 300 });
        google.maps.event.addListenerOnce(this.map, 'idle', () => { if (this.map.getZoom() > 16) this.map.setZoom(16); });
      },
      center(lat, lng, z) { if (this.map) { this.map.setCenter({ lat, lng }); this.map.setZoom(z || 15); } }
    });
    const IB = { north: 41.62, south: 40.75, east: 29.95, west: 27.95 };
    const fallbackSearch = geoSearch, fallbackRev = geoRev, fallbackRoute = geoRoute;
    geoSearch = async q => {
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = await google.maps.importLibrary('places');
        if (!GMAP.tok) GMAP.tok = new AutocompleteSessionToken();
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, includedRegionCodes: ['tr'], locationRestriction: IB, language: 'tr', region: 'tr', sessionToken: GMAP.tok });
        const r = suggestions.filter(s => s.placePrediction).slice(0, 6).map(s => { const p = s.placePrediction, m = p.mainText ? p.mainText.text : p.text.text, sec = p.secondaryText ? p.secondaryText.text.split(',')[0] : ''; return { text: sec ? `${m}, ${sec}` : m, full: p.text.text, place: p.toPlace() }; });
        if (r.length) return r;
      } catch (e) { console.warn('Google arama', e); }
      return fallbackSearch(q);
    };
    geoRev = async (lat, lng) => {
      try {
        const { Geocoder } = await google.maps.importLibrary('geocoding');
        const { results } = await new Geocoder().geocode({ location: { lat, lng }, language: 'tr' });
        const x = results.find(r => r.address_components.some(c => c.types.includes('route'))) || results[0];
        if (x) {
          const g = t => { const c = x.address_components.find(c => c.types.includes(t)); return c ? c.long_name : ''; };
          const t = [[g('route'), g('street_number')].filter(Boolean).join(' '), g('sublocality_level_1') || g('neighborhood'), g('administrative_area_level_2')].filter(Boolean).join(', ');
          return t || x.formatted_address.replace(/, Türkiye$/, '');
        }
      } catch (e) { console.warn('Google adres', e); }
      return fallbackRev(lat, lng);
    };
    const rc = new Map();
    geoRoute = async (a, b) => {
      const k = [a.lat, a.lng, b.lat, b.lng].map(v => (+v).toFixed(4)).join(); if (rc.has(k)) return rc.get(k);
      try {
        const { Route } = await google.maps.importLibrary('routes');
        const { routes } = await Route.computeRoutes({ origin: { lat: a.lat, lng: a.lng }, destination: { lat: b.lat, lng: b.lng }, travelMode: 'DRIVING', fields: ['path', 'distanceMeters', 'durationMillis'] });
        const r = routes && routes[0];
        if (r && r.path && r.path.length) { const f = p => typeof p.lat === 'function' ? p.lat() : p.lat, g = p => typeof p.lng === 'function' ? p.lng() : p.lng; const v = { km: +(r.distanceMeters / 1000).toFixed(1), min: Math.round(r.durationMillis / 60000), coords: r.path.map(p => [f(p), g(p)]) }; rc.set(k, v); return v; }
      } catch (e) { console.warn('Google rota', e); }
      return fallbackRoute(a, b);
    };
  },
  endSession() { this.tok = null; }
};
