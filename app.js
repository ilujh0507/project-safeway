/* 세이프웨이 — 재난문자 링크로 여는 건물 화재 대피·회복 지원 웹앱
   구조: CONFIG → 저장소 → 설정 → 지도 → 위치 → 화재(사고) → 분기 → 긴급 대피 모드 → 경로·길 안내 → 피난안내도 → 회복 지원 → 설정·개발자 모드 → 시작
*/
(function () {
  'use strict';

  /* ================= CONFIG ================= */
  // 서비스 이름·로고는 여기만 바꾸면 전체가 바뀐다.
  const CONFIG = {
    name: '세이프웨이',
    // 로고: 둥근 바탕 안에 바깥으로 꺾여 나가는 길(화살표)
    logoSvg: '<svg viewBox="0 0 24 24"><g transform="translate(0 .55)"><path d="M7.4 19h6.1a3.35 3.35 0 0 0 0-6.7h-2.9a3.65 3.65 0 0 1 0-7.3H17.2"/><path d="M14.2 2 17.2 5 14.2 8"/><circle class="lg-dot" cx="7.4" cy="19" r="1.7" stroke="none"/></g></svg>',
    tiles: 'https://tiles.openfreemap.org/planet',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    routing: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/',
    nominatim: 'https://nominatim.openstreetmap.org',
    overpass: 'https://overpass-api.de/api/interpreter',
    home: [126.9246, 37.5546], // 홍대
    walk: 1.25 // m/s
  };
  const PRESETS = [
    { id: 'W1441620363', name: '홍익대학교 홍문관', short: '홍문관', addr: '서울 마포구 와우산로 94', kind: 'university', prefix: 'R', levels: 16, basements: 4, lobby: true, height: 65, // L층, 1~9층은 실제 안내도를 plan.js에 옮겨 그림
      ring: [[126.9243492, 37.5522577], [126.9245027, 37.5521514], [126.9245546, 37.5521949], [126.9247464, 37.5523641], [126.9248115, 37.5524223], [126.9248889, 37.5524881], [126.9249302, 37.5525191], [126.9249444, 37.5525087], [126.924914, 37.552484], [126.9249378, 37.5524674], [126.9251878, 37.5522939], [126.9252301, 37.5523352], [126.9253129, 37.5522796], [126.9254485, 37.5524203], [126.9253712, 37.5524699], [126.925456, 37.5525626], [126.9253039, 37.5526585], [126.9252151, 37.5525651], [126.9250891, 37.55266], [126.9252554, 37.5527838], [126.9251059, 37.5529004], [126.9247351, 37.5526002], [126.9246725, 37.5525225], [126.9246168, 37.5524951], [126.9244031, 37.5523051], [126.9243492, 37.5522577]] },
    { id: 'W618134177', name: 'AK&홍대', short: 'AK&홍대', addr: '서울 마포구 양화로 188', kind: 'commercial', levels: 9, basements: 2, height: 40,
      ring: [[126.9259101, 37.5580123], [126.9263557, 37.5576977], [126.9265856, 37.5575353], [126.926819, 37.5573727], [126.9268458, 37.557354], [126.9270895, 37.5575811], [126.926903, 37.5577108], [126.9262786, 37.5581451], [126.9261984, 37.5581425], [126.9261192, 37.5581984], [126.9259101, 37.5580123]] },
    { id: 'W358993913', name: '와이즈파크', short: '와이즈파크', addr: '서울 마포구 양화로 176', kind: 'commercial', levels: 11, basements: 2, height: 56,
      // 1~7층은 동호가 찍은 실제 안내도 배치를 plan.js CUSTOM에 옮겨 그림(2026-12-01)
      ring: [[126.9246063, 37.5571585], [126.9248713, 37.5569367], [126.9253362, 37.5572857], [126.9250711, 37.5575076], [126.9246063, 37.5571585]] }
  ];
  // 지도 아이콘: 흰 테두리 동그라미 안에 채워진 흰 아이콘
  const CATS = {
    shelter: { label: '대피장소', color: '#3F6FD8', d: 'M12 3.4 3.6 10.3c-.4.3-.6.8-.6 1.3v8.1c0 .6.5 1.1 1.1 1.1h5.1v-5.6h6.8v5.6h5.1c.6 0 1.1-.5 1.1-1.1v-8.1c0-.5-.2-1-.6-1.3z' },
    fire: { label: '소방서', color: '#F2541B', d: 'M12.6 2.2c3.7 4.3 7.4 7 7.4 11.6a8 8 0 0 1-16 0c0-3.4 2-5.9 3.4-7.9.3 2.4 1.3 3.6 2.6 3.8.2-2.7.6-4.9 2.6-7.5z' },
    hospital: { label: '병원', color: '#14A356', d: 'M9.6 3.5h4.8c.4 0 .7.3.7.7v4.9H20c.4 0 .7.3.7.7v4.8c0 .4-.3.7-.7.7h-4.9V20c0 .4-.3.7-.7.7H9.6c-.4 0-.7-.3-.7-.7v-4.7H4c-.4 0-.7-.3-.7-.7V9.8c0-.4.3-.7.7-.7h4.9V4.2c0-.4.3-.7.7-.7z' },
    pharmacy: { label: '약국', color: '#8A55F0', d: 'M7.6 7.4h8.8a4.6 4.6 0 0 1 0 9.2H7.6a4.6 4.6 0 0 1 0-9.2z', rot: -45, line: 'M12 7.4v9.2' }
  };
  function glyphSvg(k) { const v = CATS[k]; return `<svg viewBox="0 0 24 24"><g ${v.rot ? `transform="rotate(${v.rot} 12 12)"` : ''}><path d="${v.d}" fill="${v.glyph || '#fff'}"/>${v.line ? `<path d="${v.line}" stroke="${v.color}" stroke-width="1.8" fill="none"/>` : ''}</g></svg>`; }
  const SUBCLASS = { fire: ['fire_station'], hospital: ['hospital'], pharmacy: ['pharmacy'], shelter: ['shelter', 'park', 'school'] };

  /* ================= 도우미 ================= */
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('sw.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('sw.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem('sw.' + k); } catch (e) { } }
  };
  const R = 6371000, rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  function dist(a, b) { const dLat = rad(b[1] - a[1]), dLon = rad(b[0] - a[0]); const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  function bearing(a, b) { const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1])); const x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0])); return (deg(Math.atan2(y, x)) + 360) % 360; }
  function offset(p, m, brg) { const d = m / R, b = rad(brg), la = rad(p[1]), lo = rad(p[0]); const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b)); const lo2 = lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2)); return [deg(lo2), deg(la2)]; }
  function circle(c, m, n) { n = n || 64; const out = []; for (let i = 0; i <= n; i++) out.push(offset(c, m, i * 360 / n)); return out; }
  function centroid(ring) { let x = 0, y = 0; const n = ring.length - (ring[0][0] === ring[ring.length - 1][0] ? 1 : 0); for (let i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1]; } return [x / n, y / n]; }
  function fmtDist(m) { return m >= 1000 ? (m / 1000).toFixed(1) + 'km' : Math.round(m / 10) * 10 + 'm'; }
  function fmtMin(m) { const s = m / CONFIG.walk; return Math.max(1, Math.round(s / 60)) + '분'; }
  function hhmm(t) { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function ymd(t) { const d = new Date(t); return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'); }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
  function fetchJSON(url, opt, ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 9000); return fetch(url, Object.assign({ signal: c.signal }, opt || {})).then(r => { clearTimeout(t); if (!r.ok) throw new Error(r.status); return r.json(); }); }
  const IC = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
    expand: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    walk: '<svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="1.8"/><path d="M9 21l2.5-6.5L14 17v4M10 9.5l3-2 2.5 3 2.5 1M11.5 14.5 12.5 8.5 9 10l-1 3"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    flag: '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    fire: '<svg viewBox="0 0 24 24"><path d="M12 2c3.5 4.6 7 7 7 11.5a7 7 0 0 1-14 0c0-3.4 2.3-5.8 3.5-8 .2 2.6 1.2 3.7 2.4 3.7 0-2.6-.4-4.8 1.1-7.2z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.3-9-8.8A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 5.2C19 15.7 12 20 12 20z"/><path d="M7 12h3l1.5-2.5 2 5L15 12h2"/></svg>',
    mind: '<svg viewBox="0 0 24 24"><path d="M9 21v-3H6.5A2.5 2.5 0 0 1 4 15.5V13l-1.5-.8L4 9a7 7 0 0 1 14 1c0 2.5-1 4-2 5v6"/><path d="M10 8.5c1-1.2 3-1.2 3.5.3.5 1.6-1.5 2-1.5 3.2"/></svg>',
    won: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10l1.5 4 1.5-4 1.5 4 1.5-4M6 12h12" stroke-width="1.5"/></svg>',
    family: '<svg viewBox="0 0 24 24"><circle cx="8" cy="7" r="2.5"/><circle cx="16.5" cy="9" r="2"/><path d="M3.5 20v-4a4.5 4.5 0 0 1 9 0v4M13 20v-3a3.5 3.5 0 0 1 7 0v3"/></svg>',
    store: '<svg viewBox="0 0 24 24"><path d="M4 9l1.5-5h13L20 9M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11zM5 13.5V20h14v-6.5M10 20v-4h4v4"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    visit: '<svg viewBox="0 0 24 24"><path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    exit: '<svg viewBox="0 0 24 24"><path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4M18 12H9"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
    code: '<svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/></svg>',
    turn: {
      left: '<svg viewBox="0 0 24 24"><path d="M17 20v-7a4 4 0 0 0-4-4H6M10 5L6 9l4 4"/></svg>',
      right: '<svg viewBox="0 0 24 24"><path d="M7 20v-7a4 4 0 0 1 4-4h7M14 5l4 4-4 4"/></svg>',
      straight: '<svg viewBox="0 0 24 24"><path d="M12 20V5M7 10l5-5 5 5"/></svg>',
      uturn: '<svg viewBox="0 0 24 24"><path d="M8 20V9a4 4 0 0 1 8 0v4M12 10l4 4 4-4"/></svg>',
      arrive: '<svg viewBox="0 0 24 24"><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><path d="M9.5 10l2 2 3.5-3.5"/></svg>'
    }
  };

  /* ================= 상태 ================= */
  const S = {
    set: Object.assign({ theme: 'system', motion: 'system', fs: 'system', dev: false, loc: 'device', preset: 0, start: 'inside', speed: 3, voice: true }, LS.get('settings', {})),
    inc: LS.get('incident', null),
    pos: null, heading: null, cam: 'free', em: null, nav: null, tab: 'map', cat: null,
    auth: LS.get('auth', null), cases: LS.get('cases', []), sheet: null
  };
  function saveSet() { LS.set('settings', S.set); }
  function saveInc() { if (S.inc) LS.set('incident', S.inc); else LS.del('incident'); }

  /* ================= 화면 설정(테마·애니메이션·글자) ================= */
  const mqDark = matchMedia('(prefers-color-scheme: dark)'), mqMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function isDark() { return S.set.theme === 'dark' || (S.set.theme === 'system' && mqDark.matches); }
  function applyLook() {
    const root = document.documentElement, next = isDark() ? 'dark' : 'light';
    // 라이트와 다크가 바뀔 때는 화면 전체를 짧게 페이드한다
    if (root.dataset.theme && root.dataset.theme !== next && motionOn() && !themeFading) { fadeTheme(next); return; }
    root.dataset.theme = next;
    root.dataset.motion = (S.set.motion === 'off' || (S.set.motion === 'system' && mqMotion.matches)) ? 'off' : 'on';
    const FS = { xs: .86, s: .93, m: 1, l: 1.1, xl: 1.22 };
    root.classList.toggle('fs-system', S.set.fs === 'system' && CSS.supports('font', '-apple-system-body'));
    root.style.setProperty('--fs', FS[S.set.fs] || 1);
    if (map && map.isStyleLoaded && styleTheme !== root.dataset.theme) setMapTheme();
  }
  let themeFading = false;
  function mapThemeReady() { return new Promise(res => { if (!map || styleTheme === document.documentElement.dataset.theme) return res(); setMapTheme(res); setTimeout(res, 1500); }); }
  function fadeTheme(next) {
    const root = document.documentElement; themeFading = true;
    const swap = () => { root.dataset.theme = next; mapThemeReady(); applyLook(); return Promise.resolve(); }; // 지도를 기다리지 않고 바로 바꾼다
    const done = () => { themeFading = false; if ((isDark() ? 'dark' : 'light') !== root.dataset.theme) applyLook(); };
    if (document.startViewTransition) { try { const vt = document.startViewTransition(swap); vt.finished.then(done, done); return; } catch (e) { } }
    const cv = document.createElement('div'); cv.className = 'theme-fade'; cv.style.background = getComputedStyle(document.body).backgroundColor; document.body.appendChild(cv);
    requestAnimationFrame(() => { cv.classList.add('on'); setTimeout(() => swap().then(() => { cv.style.background = getComputedStyle(document.body).backgroundColor; cv.classList.remove('on'); setTimeout(() => { cv.remove(); done(); }, 160); }), 120); });
  }
  function motionOn() { return document.documentElement.dataset.motion !== 'off'; }
  mqDark.addEventListener && mqDark.addEventListener('change', applyLook);
  mqMotion.addEventListener && mqMotion.addEventListener('change', applyLook);
  // 일부 앱 내 브라우저는 처음 몇 순간 모드를 늦게 알려줘서, 다시 보일 때·잠시 뒤에도 한 번 더 확인
  addEventListener('pageshow', applyLook); document.addEventListener('visibilitychange', () => { if (!document.hidden) applyLook(); });
  setTimeout(applyLook, 400); setTimeout(applyLook, 1500);

  /* ================= 지도 ================= */
  let map, styleTheme = null, meMarker, fireMarker, boundaryMarker, destMarker;
  function mapStyle(dark) {
    // 평면 지도: 밝은 바탕 위에 길은 흰 띠(다크는 밝은 남색), 건물은 한 톤 진한 덩어리, 산과 공원은 선명한 초록, 물은 하늘색
    const c = dark ? { bg: '#11172F', water: '#163A6E', park: '#1B3D34', wood: '#1E4636', bld: '#222A4B', bldL: '#2B345A', road: '#3C4879', roadMajor: '#4E5C96', roadCase: '#0B1024', label: '#A3ACCB', labelHalo: '#11172F', labelStrong: '#D5DAEC', rail: '#33406E', admin: '#4A5788' }
      : { bg: '#EFEDE8', water: '#A9D1F4', park: '#C7E3AA', wood: '#B5D896', bld: '#DCD9D1', bldL: '#CDC9C0', road: '#FFFFFF', roadMajor: '#FFFFFF', roadCase: '#DAD6CE', label: '#6E6C66', labelHalo: '#F7F6F2', labelStrong: '#3C3B37', rail: '#C9C5BC', admin: '#B9B3A8' };
    const name = ['coalesce', ['get', 'name:ko'], ['get', 'name']];
    return {
      version: 8, glyphs: CONFIG.glyphs,
      sources: { omt: { type: 'vector', url: CONFIG.tiles, attribution: '© OpenStreetMap, OpenFreeMap' } },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': c.bg } },
        { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': c.park } },
        { id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood']]], paint: { 'fill-color': ['match', ['get', 'class'], 'wood', c.wood, c.park], 'fill-opacity': 1 } },
        { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse', filter: ['in', ['get', 'class'], ['literal', ['school', 'university', 'hospital', 'stadium', 'pitch']]], paint: { 'fill-color': c.park, 'fill-opacity': .6 } },
        { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': c.water } },
        { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': c.rail, 'line-width': 1.2 } },
        { id: 'road-case', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.roadCase, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 1, 15, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 12, ['secondary', 'tertiary'], 8.6, 5.6], 18, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 41, ['secondary', 'tertiary'], 31, 21]] } },
        { id: 'path', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 15, filter: ['==', ['get', 'class'], 'path'], paint: { 'line-color': c.road, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 1, 18, 4], 'line-opacity': .9 } },
        { id: 'road', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], c.roadMajor, c.road], 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, .7, 15, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 10, ['secondary', 'tertiary'], 7, 4.5], 18, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 38, ['secondary', 'tertiary'], 28, 19]] } },
        { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': c.bld } },
        { id: 'building-line', type: 'line', source: 'omt', 'source-layer': 'building', minzoom: 15.5, paint: { 'line-color': c.bldL, 'line-width': ['interpolate', ['linear'], ['zoom'], 15.5, .4, 18, 1] } },
        { id: 'admin', type: 'line', source: 'omt', 'source-layer': 'boundary', minzoom: 9, maxzoom: 15, filter: ['all', ['in', ['get', 'admin_level'], ['literal', [4, 6, 7]]], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': c.admin, 'line-width': ['match', ['get', 'admin_level'], 4, 1.6, 1], 'line-dasharray': [3, 2], 'line-opacity': .8 } },
        { id: 'road-label', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 15, layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 11 }, paint: { 'text-color': c.label, 'text-halo-color': c.labelHalo, 'text-halo-width': 1.5 } },
        { id: 'place-label', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'borough', 'suburb', 'quarter', 'neighbourhood', 'village']]], layout: { 'text-field': name, 'text-font': ['match', ['get', 'class'], ['city', 'borough', 'town'], ['literal', ['Noto Sans Bold']], ['literal', ['Noto Sans Regular']]], 'text-size': ['match', ['get', 'class'], 'city', 16, ['borough', 'town'], 14, 12], 'text-letter-spacing': -0.02, 'symbol-sort-key': ['match', ['get', 'class'], 'city', 0, ['borough', 'town'], 1, 2] }, paint: { 'text-color': ['match', ['get', 'class'], ['city', 'borough', 'town'], c.labelStrong, c.label], 'text-halo-color': c.labelHalo, 'text-halo-width': 1.8 } }
      ]
    };
  }
  function addIcons() {
    Object.entries(CATS).forEach(([k, v]) => {
      const sz = 48, cv = document.createElement('canvas'); cv.width = cv.height = sz * 2; const x = cv.getContext('2d'); x.scale(2, 2);
      x.shadowColor = 'rgba(0,0,0,.18)'; x.shadowBlur = 4; x.shadowOffsetY = 1;
      // 소방서는 테두리를 1.25배 두께로 바깥쪽에 두르고(안쪽 크기는 그대로) 검정 바탕에 붉은 불
      x.beginPath(); x.arc(sz / 2, sz / 2, v.ring ? sz / 2 - 3.4 : sz / 2 - 4, 0, Math.PI * 2); x.fillStyle = v.ring || '#fff'; x.fill();
      x.shadowColor = 'transparent';
      x.beginPath(); x.arc(sz / 2, sz / 2, sz / 2 - 6.5, 0, Math.PI * 2); x.fillStyle = v.bg || v.color; x.fill();
      x.save(); const g = 22, s2 = g / 24; x.translate((sz - g) / 2, (sz - g) / 2); x.scale(s2, s2);
      if (v.rot) { x.translate(12, 12); x.rotate(v.rot * Math.PI / 180); x.translate(-12, -12); }
      x.fillStyle = v.glyph || '#fff'; x.fill(new Path2D(v.d));
      if (v.line) { x.strokeStyle = v.color; x.lineWidth = 1.8; x.stroke(new Path2D(v.line)); }
      x.restore();
      if (map.hasImage('cat-' + k)) map.removeImage('cat-' + k);
      map.addImage('cat-' + k, { width: sz * 2, height: sz * 2, data: x.getImageData(0, 0, sz * 2, sz * 2).data }, { pixelRatio: 2 });
    });
  }
  function catExpr() { const m = ['match', ['get', 'subclass']]; Object.entries(SUBCLASS).forEach(([k, arr]) => { m.push(arr, k); }); m.push('none'); return m; }
  // 서울 시설 목록(축소했을 때 표시용). 서울 밖은 확대했을 때 지도 타일에서 바로 보여요.
  const PLACES = { fc: { type: 'FeatureCollection', features: [] }, list: [], seoul: null };
  fetch('places-seoul.json').then(r => r.json()).then(j => { PLACES.seoul = j.seoul || null; PLACES.labels = j.labels || []; delete j.seoul; delete j.labels; PLACES.fc = j; PLACES.list = j.features.map(featToPlace).filter(Boolean); if (map && map.getSource('places')) { map.getSource('places').setData(j); if (map.getSource('adm')) map.getSource('adm').setData(admFC()); refreshPoi(); } }).catch(() => { });
  // 서울 안은 정부 자료(심평원 병원·약국, 서울시 지진 옥외대피장소)만 쓰고, 지도 타일의 시설은 서울 밖에서만
  function admFC() { return { type: 'FeatureCollection', features: (PLACES.labels || []).map(l => ({ type: 'Feature', properties: { n: l.n, l: l.l }, geometry: { type: 'Point', coordinates: l.c } })) }; }
  function inSeoul(c) { return !!(PLACES.seoul && inRing(c, PLACES.seoul[0])); }
  function farMin() { return S.cat ? 10.5 : 12.5; }
  // 대피 모드 길안내 중에는 시설 핀을 숨긴다(평상시 길안내는 그대로 보임)
  function poiVis() { const v = S.nav && S.em ? 'none' : 'visible'; ['poi', 'poi-far'].forEach(l => { if (map && map.getLayer(l)) map.setLayoutProperty(l, 'visibility', v); }); }
  function refreshPoi() {
    ['poi', 'poi-far'].forEach(l => { if (!map.getLayer(l)) return; map.setFilter(l, poiFilter(l === 'poi')); map.setLayoutProperty(l, 'icon-allow-overlap', !!(S.cat || (S.searchCats && S.searchCats.length))); });
    if (map.getLayer('poi-far')) map.setLayerZoomRange('poi-far', farMin(), 24);
    if (map.getLayer('poi')) map.setFilter('poi', poiFilter(true));
    poiVis();
    if (map.getLayer('place-label') && PLACES.seoul) map.setFilter('place-label', ['all', ['in', ['get', 'class'], ['literal', ['city', 'town', 'borough', 'suburb', 'quarter', 'neighbourhood', 'village']]], ['any', ['==', ['get', 'class'], 'city'], ['!', ['within', { type: 'Polygon', coordinates: PLACES.seoul }]]]]);
  }
  function poiFilter(tiles) {
    const subs = S.searchCats ? [].concat(...S.searchCats.map(k => SUBCLASS[k])) : S.cat ? SUBCLASS[S.cat] : [].concat(...Object.values(SUBCLASS));
    const f = ['all', ['in', ['get', 'subclass'], ['literal', subs]], ['has', 'name']];
    if (tiles && PLACES.seoul) f.push(['!', ['within', { type: 'Polygon', coordinates: PLACES.seoul }]]);
    if (S.selPlace && S.selPlace.id != null) f.push(['!=', ['id'], S.selPlace.id]);
    // 검색 중에는 검색 결과만 지도에 남긴다(서울 밖 타일 시설은 숨김)
    if (S.search && S.search.ids) { if (tiles) return ['==', 1, 0]; f.push(['in', ['id'], ['literal', S.search.ids]]); }
    return f;
  }
  function addAppLayers() {
    addIcons();
    const empty = { type: 'FeatureCollection', features: [] };
    ['inc', 'route', 'acc'].forEach(id => { if (!map.getSource(id)) map.addSource(id, { type: 'geojson', data: empty, lineMetrics: id === 'route' }); });
    const dark = isDark();
    map.addLayer({ id: 'acc-fill', type: 'fill', source: 'acc', paint: { 'fill-color': '#3F6FD8', 'fill-opacity': .12 } });
    map.addLayer({ id: 'inc-caution', type: 'fill', source: 'inc', filter: ['==', ['get', 'k'], 'caution'], paint: { 'fill-color': '#F25623', 'fill-opacity': dark ? .1 : .07 } });
    map.addLayer({ id: 'inc-caution-line', type: 'line', source: 'inc', filter: ['==', ['get', 'k'], 'caution'], paint: { 'line-color': '#F25623', 'line-width': 1.5, 'line-dasharray': [3, 3], 'line-opacity': .7 } });
    map.addLayer({ id: 'inc-danger', type: 'fill', source: 'inc', filter: ['==', ['get', 'k'], 'danger'], paint: { 'fill-color': '#F25623', 'fill-opacity': dark ? .22 : .16 } });
    map.addLayer({ id: 'inc-danger-line', type: 'line', source: 'inc', filter: ['==', ['get', 'k'], 'danger'], paint: { 'line-color': '#F25623', 'line-width': 2, 'line-opacity': .85 } });
    map.addLayer({ id: 'inc-bld', type: 'fill', source: 'inc', filter: ['==', ['get', 'k'], 'bld'], paint: { 'fill-color': '#F25623', 'fill-opacity': .85 } });
    map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 12, 'line-opacity': dark ? .15 : .9 } });
    map.addLayer({ id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#F25623', 'line-width': 18, 'line-blur': 10, 'line-opacity': .35 } });
    map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 7, 'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, '#F25623', 1, '#3F6FD8'] } });
    // 가까이(14 이상): 지도 타일의 시설 / 멀리(14 미만): 미리 뽑아 둔 서울 시설 목록
    const symLayout = (sizeStops) => ({ 'icon-image': ['concat', 'cat-', catExpr()], 'icon-size': ['interpolate', ['linear'], ['zoom']].concat(sizeStops), 'icon-allow-overlap': !!S.cat, 'icon-padding': 0, 'text-field': ['step', ['zoom'], '', 13, ['coalesce', ['get', 'name:ko'], ['get', 'name']]], 'text-font': ['Noto Sans Regular'], 'text-size': 11.5, 'text-letter-spacing': -0.02, 'text-offset': [0, 1.45], 'text-anchor': 'top', 'text-optional': true, 'symbol-sort-key': ['match', ['get', 'subclass'], 'fire_station', 0, 'shelter', 1, 'hospital', ['case', ['>=', ['coalesce', ['get', 'rank'], 0], 3], 4, 2], 'park', 2, 'school', 2, 3] });
    const symPaint = { 'text-color': dark ? '#C9CCD8' : '#3A3A3A', 'text-halo-color': dark ? '#0E1430' : '#fff', 'text-halo-width': 1.6 };
    if (!map.getSource('places')) map.addSource('places', { type: 'geojson', data: PLACES.fc });
    // 서울 구·동 이름(지도 타일에는 확대해야만 나와서 미리 넣어 둠)
    if (!map.getSource('adm')) map.addSource('adm', { type: 'geojson', data: admFC() });
    map.addLayer({ id: 'poi-far', type: 'symbol', source: 'places', minzoom: farMin(), maxzoom: 24, filter: poiFilter(), layout: symLayout([10, .4, 12, .5, 14, .66, 16, .86]), paint: symPaint });
    map.addLayer({ id: 'poi', type: 'symbol', source: 'omt', 'source-layer': 'poi', minzoom: 14, filter: poiFilter(true), layout: symLayout([14, .66, 16, .86]), paint: symPaint });
    // 구·동 이름은 시설 아이콘보다 먼저 자리를 잡게 위에 둠(시설 이름이 겹치면 시설 이름이 빠짐)
    const lc = dark ? { s: '#D5DAEC', n: '#A3ACCB', h: '#11172F' } : { s: '#3C3B37', n: '#6E6C66', h: '#F7F6F2' };
    map.addLayer({ id: 'adm-gu', type: 'symbol', source: 'adm', minzoom: 10, maxzoom: 14.5, filter: ['==', ['get', 'l'], 6], layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 10, 12, 13, 15], 'text-letter-spacing': -0.02 }, paint: { 'text-color': lc.s, 'text-halo-color': lc.h, 'text-halo-width': 1.8 } });
    map.addLayer({ id: 'adm-dong', type: 'symbol', source: 'adm', minzoom: 12.5, maxzoom: 17, filter: ['==', ['get', 'l'], 8], layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-letter-spacing': -0.02, 'text-padding': 6 }, paint: { 'text-color': lc.n, 'text-halo-color': lc.h, 'text-halo-width': 1.8 } });
    ['poi', 'poi-far'].forEach(l => { map.on('click', l, e => { const f = e.features[0]; openPlace(featToPlace(f)); }); map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', l, () => map.getCanvas().style.cursor = ''); });
    drawIncident(); drawRoute(); if (PLACES.seoul) refreshPoi(); poiVis();
  }
  function setMapTheme(cb) {
    styleTheme = document.documentElement.dataset.theme;
    map.setStyle(mapStyle(styleTheme === 'dark'));
    map.once('styledata', () => { const t = setInterval(() => { if (map.isStyleLoaded()) { clearInterval(t); addAppLayers(); if (cb) map.once('idle', cb); } }, 60); });
  }
  function initMap() {
    styleTheme = document.documentElement.dataset.theme;
    const center = S.inc ? S.inc.b.center : (S.set.loc === 'sim' ? simCenter() : CONFIG.home);
    map = new maplibregl.Map({ container: 'map', style: mapStyle(styleTheme === 'dark'), center, zoom: 16, attributionControl: { compact: false }, localIdeographFontFamily: "'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif", pitchWithRotate: false, dragRotate: true, fadeDuration: motionOn() ? 200 : 0 });
    map.touchZoomRotate.enableRotation();
    const _ease = map.easeTo.bind(map); map.easeTo = (o, e) => { camOwner = folCall ? 'f' : 'o'; return _ease(Object.assign({ easing: spring }, o), e); };
    const _jump = map.jumpTo.bind(map); map.jumpTo = (o, e) => { camOwner = folCall ? 'f' : 'o'; return _jump(o, e); };
    map.on('load', addAppLayers);
    map.once('load', () => { if (window.__hideSplash) window.__hideSplash(); });
    map.on('dragstart', e => { if (e.originalEvent) setCam('free'); });
    let lmT; map.on('moveend', () => { if (S.sheet === 'list' && S.listBase === 'map' && S.searching && S.search) { clearTimeout(lmT); lmT = setTimeout(() => { if (S.sheet === 'list' && S.searching && S.search) listSearch(); }, 150); return; } if (S.sheet === 'list' && S.listBase === 'map' && S.cat) { clearTimeout(lmT); lmT = setTimeout(() => { if (S.sheet === 'list' && S.listBase === 'map' && S.cat) listCat(); }, 150); } });
    map.on('rotate', () => { const b = map.getBearing(); $('#btnCompass').hidden = Math.abs(b) < 2 && S.cam !== 'heading'; $('#btnCompass svg').style.transform = 'rotate(' + (-b) + 'deg)'; });
    map.on('click', e => { const hit = map.queryRenderedFeatures(e.point, { layers: ['poi'] }); if (!hit.length && S.sheet === 'place') closeSheet(); });
    longPress();
    const el = document.createElement('div'); el.className = 'me'; el.innerHTML = '<div class="halo"></div><div class="cone"></div><div class="core"></div>';
    meMarker = new maplibregl.Marker({ element: el, rotationAlignment: 'map', className: 'me-mk' });
    // 아이폰(카톡 브라우저 포함): 화면 크기가 바뀌어도 지도가 알아채게 하고, 따라가기 중 내 위치가 가운데서 벗어나면 바로 맞춘다
    const fit = () => { try { map.resize(); } catch (e) { } if (S.cam !== 'free' && camOwner === 'f') recenter(); };
    let fitT; const fitSoon = () => { clearTimeout(fitT); fitT = setTimeout(fit, 120); };
    window.addEventListener('resize', fitSoon); window.addEventListener('orientationchange', fitSoon);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fitSoon);
    map.on('moveend', () => { if (S.cam === 'free' || camOwner !== 'f' || !S.pos || map.isMoving()) return; if (offCenter() > 40) recenter(); });
  }
  // 내 위치 점이 지도 가운데(여백 반영)에서 얼마나 벗어났는지(px)
  function offCenter() {
    if (!S.pos || !map) return 0; const c = map.getContainer(), pd = map.getPadding(), pt = map.project(S.pos.c);
    const cx = pd.left + (c.clientWidth - pd.left - pd.right) / 2, cy = pd.top + (c.clientHeight - pd.top - pd.bottom) / 2;
    return Math.hypot(pt.x - cx, pt.y - cy);
  }
  let camOwner = 'o', folCall = false; // 마지막 지도 이동이 '내 위치 따라가기'였는지
  function asFollow(f) { folCall = true; try { f(); } finally { folCall = false; } }
  function recenter() { if (S.pos && map) asFollow(() => map.jumpTo({ center: S.pos.c })); }
  function dur(ms) { return motionOn() ? Math.round(ms * .8) : 0; }
  // 지도 움직임도 화면과 같은 스프링 곡선(감쇠 1, 튕김 없음)
  const SPR_K = 7.6, SPR_N = 1 - (1 + SPR_K) * Math.exp(-SPR_K);
  function spring(t) { return Math.min(1, (1 - (1 + SPR_K * t) * Math.exp(-SPR_K * t)) / SPR_N); }

  /* ================= 카메라(내 위치 · 나침반) ================= */
  function setCam(m) {
    S.cam = m; const b = $('#btnLocate'); b.classList.toggle('follow', m === 'follow'); b.classList.toggle('heading', m === 'heading');
    if (meMarker) updateMe(); // 방향 표시는 나침반 모드(또는 길 안내 중)에서만
    $('#btnCompass').hidden = !(map && Math.abs(map.getBearing()) >= 2) && m !== 'heading';
  }
  $('#btnLocate').onclick = async () => {
    if (!S.pos) { toast('위치를 찾고 있어요'); startGeo(); return; }
    if (S.cam === 'follow') {
      recenter();
      const ok = await Promise.race([enableCompass(), new Promise(r => setTimeout(() => r(false), 4000))]);
      if (ok) { setCam('heading'); followCam(true); return; }
      toast('이 기기에서는 방향 정보를 쓸 수 없어요');
    }
    setCam('follow'); asFollow(() => map.easeTo({ center: S.pos.c, bearing: 0, zoom: Math.max(map.getZoom(), 16.5), duration: dur(500) }));
  };
  $('#btnCompass').onclick = () => { if (S.cam === 'heading') setCam('follow'); map.easeTo({ bearing: 0, duration: dur(400) }); };
  function followCam(force) {
    if (!S.pos || !map) return;
    if (S.cam === 'follow' || force) asFollow(() => map.easeTo({ center: S.pos.c, duration: dur(600), easing: t => 1 - Math.pow(1 - t, 3) }));
    if (S.cam === 'heading') { const h = curHeading(); asFollow(() => map.easeTo({ center: S.pos.c, bearing: h, duration: dur(400) })); }
  }
  let compassOn = false;
  async function enableCompass() {
    if (compassOn) return true;
    if (S.set.loc === 'sim') { compassOn = true; return true; }
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return false; }
      const h = e => { let hd = null; if (e.webkitCompassHeading != null) hd = e.webkitCompassHeading; else if (e.absolute && e.alpha != null) hd = 360 - e.alpha; if (hd == null) return; if (S.heading != null) { const d = ((hd - S.heading + 540) % 360) - 180; if (Math.abs(d) < 2) return; hd = (S.heading + d * .35 + 360) % 360; } S.heading = hd; if (simWalking()) return; updateMe(); if (S.cam === 'heading') throttleRotate(); };
      if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', h); else window.addEventListener('deviceorientation', h);
      compassOn = true; return true;
    } catch (e) { return false; }
  }
  // 자동 이동으로 걷는 중이면 폰 나침반 대신 걷는 방향을 쓴다
  function simWalking() { return S.set.loc === 'sim' && !!S.pos && S.pos.h != null; }
  function curHeading(raw) { if (!S.pos) return S.heading; if (simWalking()) return S.pos.h; const h = S.heading != null ? S.heading : S.pos.h; return h != null || raw ? h : map.getBearing(); }
  let rotT = 0; function throttleRotate() { const n = Date.now(); if (n - rotT < 120) return; rotT = n; if (S.pos) asFollow(() => map.easeTo({ center: S.pos.c, bearing: S.heading, duration: 110, easing: t => t })); }

  /* ================= 위치 ================= */
  let watchId = null, simTimer = null;
  const geoListeners = [];
  // 자동 이동 시연의 기준 건물: 지정 건물이면 그 건물, 아니면 '지금 있는 건물 찾기'로 찾은 건물
  function simAnchor() { return S.set.fireAt === 'pick' ? presetBuilding(S.set.preset) : (S.set.hereB || null); }
  function simCenter() { const b = simAnchor(); return b ? (b.center || centroid(b.ring)) : (S.set.hereC || CONFIG.home); }
  function presetBuilding(i) { const p = PRESETS[i]; return Object.assign({}, p, { center: centroid(p.ring) }); }
  function simStartPoint() {
    const b = simAnchor(); if (!b) return S.set.hereC || CONFIG.home; if (!b.center) b.center = centroid(b.ring);
    const g = incGeo(S.inc && S.inc.b.id === b.id ? S.inc : { b: b });
    if (S.set.start === 'inside') return b.center;
    if (S.set.start === 'danger') return offset(b.center, Math.min(g.bR + 45, g.cautionR - 15), 200);
    return offset(b.center, g.cautionR + 140, 200);
  }
  function setPos(c, acc, h) {
    setTimeout(() => { if (S.inc && incShown() !== S._shown) renderStatus(); }, 0);
    S.pos = { c, acc: acc || 5, h: h, t: Date.now() };
    updateMe(); geoListeners.forEach(f => f(S.pos)); onPosition();
  }
  function startGeo() {
    stopGeo();
    if (S.set.loc === 'sim') { setPos(simStartPoint(), 6, null); return; }
    if (!('geolocation' in navigator)) { geoFail('unsupported'); return; }
    watchId = navigator.geolocation.watchPosition(p => {
      setPos([p.coords.longitude, p.coords.latitude], p.coords.accuracy, (p.coords.heading != null && !isNaN(p.coords.heading) && p.coords.speed > .5) ? p.coords.heading : null);
    }, err => geoFail(err.code === 1 ? 'denied' : 'error'), { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  function stopGeo() { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; if (simTimer) clearInterval(simTimer); simTimer = null; }
  let geoError = null; function geoFail(kind) { geoError = kind; geoListeners.forEach(f => f(null, kind)); }
  function updateMe() {
    if (!S.pos || !map) return;
    meMarker.setLngLat(S.pos.c); if (!meMarker._map) meMarker.addTo(map);
    const el = meMarker.getElement(); const h = curHeading(true);
    const showH = h != null && (S.cam === 'heading' || !!S.nav); el.classList.toggle('has-heading', showH); if (showH) el.querySelector('.cone').style.transform = 'rotate(' + h + 'deg)';
    const src = map.getSource('acc'); if (src) src.setData({ type: 'FeatureCollection', features: S.pos.acc > 15 ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circle(S.pos.c, S.pos.acc, 48)] } }] : [] });
  }
  // 위치를 기다린다: 오차 50m 이하가 잡히거나 10초가 지나면 그때까지의 가장 좋은 값
  function locate() {
    return new Promise(resolve => {
      let best = null, done = false;
      const finish = (v) => { if (done) return; done = true; const i = geoListeners.indexOf(fn); if (i >= 0) geoListeners.splice(i, 1); clearTimeout(t1); resolve(v); };
      const fn = (p, err) => { if (err) { finish(best); return; } if (!best || p.acc < best.acc) best = p; const a = $('#accTxt'); if (a) a.textContent = '정확도 약 ' + Math.round(p.acc) + 'm'; if (p.acc <= 50) setTimeout(() => finish(best), S.set.loc === 'sim' ? 900 : 300); };
      geoListeners.push(fn);
      const t1 = setTimeout(() => finish(best), 10000);
      modal(`<div class="locpop"><div class="loading-dot"><i></i></div><h3>위치를 찾고 있어요</h3><p>주변 화재 정보와 맞춰 볼게요.<br>잠시만 기다려 주세요.</p><div class="acc" id="accTxt">신호를 기다리는 중</div><div class="btns"><button class="btn light" id="skipLoc" style="opacity:0">위치 없이 계속</button></div></div>`, { lock: true });
      setTimeout(() => { const b = $('#skipLoc'); if (b) { b.style.opacity = 1; b.onclick = () => finish(best); } }, 4000);
      startGeo();
    });
  }

  /* ================= 화재(사고) ================= */
  function incGeo(inc) {
    const b = inc.b, c = b.center || centroid(b.ring);
    let bR = 0; b.ring.forEach(p => { bR = Math.max(bR, dist(c, p)); });
    const h = b.height || (b.levels || 5) * 3.5;
    const dangerR = Math.round(bR + Math.max(30, 1.5 * h));
    const cautionR = Math.round(Math.max(dangerR + 50, bR + 100));
    return { c, bR, dangerR, cautionR, inR: bR + 30 };
  }
  function drawIncident() {
    if (!map || !map.getSource('inc')) return;
    if (fireMarker) { fireMarker.remove(); fireMarker = null; }
    const live = S.inc && S.inc.status !== 'out';
    if (!S.inc) { map.getSource('inc').setData({ type: 'FeatureCollection', features: [] }); renderStatus(); return; }
    const g = incGeo(S.inc), feats = [];
    if (live) {
      feats.push({ type: 'Feature', properties: { k: 'caution' }, geometry: { type: 'Polygon', coordinates: [circle(g.c, g.cautionR)] } });
      feats.push({ type: 'Feature', properties: { k: 'danger' }, geometry: { type: 'Polygon', coordinates: [circle(g.c, g.dangerR)] } });
    }
    feats.push({ type: 'Feature', properties: { k: 'bld' }, geometry: { type: 'Polygon', coordinates: [S.inc.b.ring] } });
    map.getSource('inc').setData({ type: 'FeatureCollection', features: feats });
    if (live) {
      const el = document.createElement('div'); el.className = 'firepin'; el.innerHTML = '<span class="ring"></span><span class="ring r2"></span><span class="core">' + glyphSvg('fire').replace('fill="#fff"', 'fill="#F2541B"') + '</span>';
      el.onclick = (e) => { e.stopPropagation(); openIncidentCard(); };
      fireMarker = new maplibregl.Marker({ element: el }).setLngLat(g.c).addTo(map);
    }
    renderStatus();
  }
  function incText(inc) { return inc.b.short || inc.b.name; }
  function fireWhere(inc) { return Plan.floorText(inc.floor) + ' ' + inc.side + ' 구역'; }
  // 주변 화재만 알림: 재난문자(링크·알림)로 받은 화재이거나, 내 위치가 화재 지점에서 NEAR_M 안일 때. 위치를 모르면 안전하게 표시
  const NEAR_M = 3000;
  function incShown() { if (!S.inc) return false; if (S.inc.recv || !S.pos) return true; return dist(S.pos.c, S.inc.b.center || centroid(S.inc.b.ring)) <= NEAR_M; }
  function renderStatus() {
    const pill = $('#statusPill'); const shown = incShown(); const live = shown && S.inc.status !== 'out'; S._shown = shown;
    const w0 = pill.offsetWidth; pill.style.width = '';
    if (live && S.searching) exitSearch(true);
    pill.classList.toggle('alert', !!live); pill.classList.toggle('quiet', !shown); document.body.classList.toggle('live', !!live); // 화재 중엔 검색 불가
    $('#statusTitle').textContent = live ? incText(S.inc) + ' 화재' : (shown ? incText(S.inc) + ' 화재 진화' : CONFIG.name);
    $('#statusSub').innerHTML = live ? esc(fireWhere(S.inc)) + '<i class="sep"></i>' + hhmm(S.inc.updated) + ' 갱신' : (shown ? hhmm(S.inc.updated) + ' 진화 완료<i class="sep"></i>출입 통제 중' : '주변 화재 없음');
    const w1 = pill.offsetWidth;
    if (w0 && Math.abs(w1 - w0) > 2 && motionOn() && !document.body.classList.contains('care')) { pill.style.width = w0 + 'px'; pill.offsetWidth; pill.style.width = w1 + 'px'; clearTimeout(pill._wt); pill._wt = setTimeout(() => { pill.style.width = ''; }, 560); }
    if (S.em) renderEm();
  }
  $('#statusPill').onclick = e => { if (S.searching) return; if (S.inc && incShown()) openIncidentCard(); else enterSearch(); };
  $('#statusPill').onkeydown = e => { if (e.key === 'Enter' && !S.searching) $('#statusPill').onclick(e); };
  function openIncidentCard() {
    if (!S.inc) return; const g = incGeo(S.inc), live = S.inc.status !== 'out';
    map.easeTo({ center: g.c, zoom: 16, duration: dur(700) });
    const d = S.pos ? dist(S.pos.c, g.c) : null;
    openSheet('inc', `<div class="place-head"><div><span class="tag ${live ? 'danger' : 'safe'}"><i></i>${live ? '화재 발생' : '진화 완료'}</span><h3>${esc(S.inc.b.name)}</h3></div></div>
      <div class="meta"><span>발화 <b>${esc(fireWhere(S.inc))}</b></span><span>${hhmm(S.inc.updated)} 갱신</span>${d != null ? `<span class="walk">${IC.walk}${fmtDist(d)}</span>` : ''}</div>
      ${live ? `<div class="note">${IC.info}<span>진한 주황 원(반경 ${g.dangerR}m)은 붕괴나 낙하물 위험 구역, 바깥 점선(반경 ${g.cautionR}m)은 소방 통제 구역이에요.</span></div>` : `<div class="note">${IC.info}<span>건물 출입은 관계 기관 안내가 있을 때까지 통제돼요.</span></div>`}
      <div class="btnrow"><button class="btn light" id="ic-plan">${IC.doc}피난안내도</button>${live ? `<button class="btn dark" id="ic-go">${IC.walk}안전한 곳으로</button>` : `<button class="btn dark" id="ic-care">회복 지원</button>`}</div>`);
    $('#ic-plan').onclick = () => openPlan();
    if ($('#ic-go')) $('#ic-go').onclick = () => { closeSheet(); enterEm({ outside: true }); planEvac(); };
    if ($('#ic-care')) $('#ic-care').onclick = () => { closeSheet(); setTab('care'); };
  }
  function newIncident(b, floor, side) {
    const fl = floor || pickFloor(b);
    S.inc = { id: 'F' + Date.now().toString(36), b: { id: b.id, name: b.name, short: b.short, addr: b.addr, kind: b.kind, prefix: b.prefix, levels: b.levels, basements: b.basements, lobby: b.lobby, height: b.height, ring: b.ring, center: b.center || centroid(b.ring) }, floor: fl, side: side || '동쪽', started: Date.now(), updated: Date.now(), status: 'live', rev: 1 };
    saveInc(); drawIncident();
  }
  function pickFloor(b) { const fl = Plan.floorsOf(b).filter(f => f[0] !== 'B'); return fl[Math.floor(fl.length / 2)] || '1'; }

  /* ================= 분기 ================= */
  let exitAskT = 0, outsideSince = 0;
  async function boot(fromLink) {
    closeModal(); closeSheet(); endNav(true); exitEm(true);
    const p = await locate();
    closeModal();
    if (p) { setCam('follow'); map.jumpTo({ center: p.c, zoom: 16.5 }); }
    if (!S.inc || S.inc.status === 'out') { if (S.inc && S.inc.status === 'out') showCareCard(); return; }
    const g = incGeo(S.inc);
    if (!p) { askInside(); return; }
    const d = dist(p.c, g.c);
    if (d - p.acc <= g.inR) { askInside(); return; }
    if (d <= g.cautionR) {
      modal(`<div class="mi" style="background:var(--danger-soft);color:var(--danger)">${IC.alert}</div><h3>위험 구역 안에 있어요</h3><p>${esc(S.inc.b.name)} 화재로 반경 ${g.cautionR}m 안은 위험할 수 있어요. 위험 구역을 피해 안전한 곳까지 걸어서 안내할게요.</p><div class="btns"><button class="btn light" id="m-no">지도 보기</button><button class="btn danger" id="m-yes">안내 시작</button></div>`);
      $('#m-yes').onclick = () => { closeModal(); enterEm({ outside: true }); planEvac(); };
      $('#m-no').onclick = () => { closeModal(); map.easeTo({ center: g.c, zoom: 15.6, duration: dur(700) }); };
      return;
    }
    // 안전 반경: 별도 안내 없이 지도에 화재만 표시
    if (fromLink) map.easeTo({ center: [(p.c[0] + g.c[0]) / 2, (p.c[1] + g.c[1]) / 2], zoom: 15, duration: dur(700) });
  }
  function askInside() {
    modal(`<div class="mi" style="background:var(--danger-soft);color:var(--danger)">${IC.fire}</div><h3>화재가 난 건물 안에 계신가요?</h3><p><b>${esc(S.inc.b.name)}</b> ${esc(fireWhere(S.inc))}에서 화재가 났어요.</p><div class="btns"><button class="btn light" id="m-no">아니요</button><button class="btn danger" id="m-yes">네, 안에 있어요</button></div>`, { lock: true });
    $('#m-yes').onclick = () => { closeModal(); enterEm({ outside: false }); openPlan(); };
    $('#m-no').onclick = () => {
      closeModal(); const g = incGeo(S.inc);
      if (S.pos && dist(S.pos.c, g.c) > g.cautionR) { map.easeTo({ center: g.c, zoom: 15.5, duration: dur(700) }); return; }
      enterEm({ outside: true }); planEvac();
    };
  }
  // 건물 외곽선 밖으로 몇 m 나왔는지(안이면 음수)
  function edgeOut(c, ring) {
    const k = Math.cos(rad(c[1])) * 111320, m = q => [(q[0] - c[0]) * k, (q[1] - c[1]) * 110540];
    let best = Infinity;
    for (let i = 0; i < ring.length; i++) { const a = m(ring[i]), b = m(ring[(i + 1) % ring.length]); const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / L)) : 0; best = Math.min(best, Math.hypot(a[0] + dx * t, a[1] + dy * t)); }
    return inRing(c, ring) ? -best : best;
  }
  function onPosition() {
    if (S.cam === 'follow' || S.cam === 'heading') followCam();
    if (S.nav) navTick();
    // 대피 모드에서 건물 밖으로 확실히 나온 것이 잡히면 먼저 물어본다
    if (S.em && !S.em.outside && !S.nav && S.inc && S.pos) {
      const g = incGeo(S.inc); const d = dist(S.pos.c, g.c);
      // 건물 외곽선에서 얼마나 떨어졌는지를 GPS 오차와 비교한다. 오차가 크면(건물 안, 신호 약함) 묻지 않고, 오차가 작아지면 그만큼 빨리 묻는다.
      const acc = S.pos.acc || 50, out = edgeOut(S.pos.c, S.inc.b.ring);
      const sure = acc <= 50 && out > Math.max(8, acc);
      if (sure) { if (!outsideSince) outsideSince = Date.now(); if (Date.now() - outsideSince > 3000 && Date.now() - exitAskT > 30000 && $('#modal').hidden && $('#layer').hidden) { exitAskT = Date.now(); askExit(); } }
      else outsideSince = 0;
    }
  }

  /* ================= 긴급 대피 모드 ================= */
  function enterEm(o) {
    S.em = Object.assign({ outside: false, arrived: false, floor: null, room: null }, S.em || {}, o || {});
    document.body.classList.add('em'); show($('#emBand')); show($('#emPanel')); $('#tabbar').classList.add('hide');
    if (S.tab !== 'map') setTab('map', true);
    closeSheet(); renderEm(); requestWake();
    map.setPadding({ top: 90, bottom: 220, left: 0, right: 0 });
  }
  function exitEm(silent) {
    S.em = null; document.body.classList.remove('em', 'nav'); leave($('#emBand')); leave($('#emPanel')); $('#tabbar').classList.remove('hide'); $('#emBand').classList.remove('done');
    if (map) map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); releaseWake();
  }
  function renderEm() {
    if (!S.em || !S.inc) return;
    const live = S.inc.status !== 'out';
    $('#emBand').classList.toggle('done', !!S.em.arrived || !live);
    $('#emTitle').textContent = S.em.arrived ? '대피 완료' : (live ? '긴급 대피 모드' : '화재 진화');
    $('#emSub').innerHTML = esc(incText(S.inc)) + '<i class="sep"></i>발화 ' + esc(fireWhere(S.inc));
    $('#emTime').textContent = hhmm(S.inc.updated) + ' 갱신';
    let gtxt;
    if (S.em.arrived) gtxt = `안전한 곳에 도착했어요.<small>현장 안내가 있을 때까지 이곳에서 기다려 주세요.</small>`;
    else if (S.em.outside) gtxt = S.nav ? `경로를 따라 이동하세요.<small>주황 구간은 위험 구역이에요. 파란 구간부터 안전해요.</small>` : `위험 구역 밖으로 이동하세요.<small>안전한 곳까지 걸어서 안내할게요.</small>`;
    else { const fl = S.em.floor; if (fl) { const r = Plan.render(S.inc.b, fl, { roomId: S.em.room, fire: S.inc }); gtxt = esc(r.text) + `<small>${Plan.floorText(fl)} 기준이에요. 엘리베이터는 타지 마세요.</small>`; } else gtxt = `엘리베이터 대신 계단으로 대피하세요.<small>피난안내도에서 지금 계신 층을 고르면 경로를 알려드려요.</small>`; }
    $('#emGuide').innerHTML = gtxt;
    $('#btnExit').hidden = !!S.em.outside;
    $('#btnPlan').hidden = !!S.nav;
    $('#btnEndEm').textContent = S.em.arrived ? '대피 모드 끝내기' : '대피 모드 끝내기';
  }
  $('#btnPlan').onclick = () => openPlan();
  $('#btnExit').onclick = () => askExit();
  $('#btnEndEm').onclick = () => {
    modal(`<h3>대피 모드를 끝낼까요?</h3><p>안전한 곳에 있다면 끝내도 돼요. 화재 정보는 지도에 계속 표시돼요.</p><div class="btns"><button class="btn light" id="m-no">계속 대피</button><button class="btn dark" id="m-yes">끝내기</button></div>`);
    $('#m-no').onclick = closeModal; $('#m-yes').onclick = () => { closeModal(); endNav(); exitEm(); setTimeout(showCareCard, 350); };
  };
  function askExit() {
    modal(`<div class="mi" style="background:var(--safe-soft);color:var(--safe)">${IC.exit}</div><h3>건물 밖으로 나오셨나요?</h3><p>나오셨다면 위험 구역을 피해 가까운 대피장소까지 안내할게요.</p><div class="btns"><button class="btn light" id="m-no">아직이요</button><button class="btn safe" id="m-yes">네, 나왔어요</button></div>`);
    $('#m-no').onclick = () => { closeModal(); outsideSince = 0; };
    $('#m-yes').onclick = () => { closeModal(); S.em.outside = true; renderEm(); planEvac(); };
  }
  let wakeLock = null;
  async function requestWake() { try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { } }
  function releaseWake() { try { wakeLock && wakeLock.release(); } catch (e) { } wakeLock = null; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (S.em || S.nav)) requestWake(); });

  /* ================= 대피장소 찾기 · 경로 ================= */
  function placesAround(c, radius) {
    if (!map || !map.getSource('omt')) return [];
    const seen = new Set(), out = [];
    map.querySourceFeatures('omt', { sourceLayer: 'poi' }).forEach(f => {
      const pl = featToPlace(f); if (!pl || !pl.cat || seen.has(pl.key) || inSeoul(pl.c)) return; seen.add(pl.key);
      pl.d = dist(c, pl.c); if (pl.d <= radius) out.push(pl);
    });
    PLACES.list.forEach(p0 => { if (seen.has(p0.key)) return; const d = dist(c, p0.c); if (d <= radius) { seen.add(p0.key); out.push(Object.assign({}, p0, { d })); } });
    return out.sort((a, b) => a.d - b.d);
  }
  function featToPlace(f) {
    const p = f.properties || {}; const sub = p.subclass; let cat = null;
    Object.entries(SUBCLASS).forEach(([k, arr]) => { if (arr.includes(sub)) cat = k; });
    const g = f.geometry; let c = g.type === 'Point' ? g.coordinates : (g.coordinates[0] && g.coordinates[0][0]);
    if (!c || !cat) return null;
    const name = p['name:ko'] || p.name; if (!name) return null;
    return { key: cat + name + c[0].toFixed(4), id: f.id, cat, name, c: c.slice(0, 2), sub, tel: p.tel || null, kind: p.kind || null, a: p.a || null };
  }
  async function osrm(a, b, via) {
    const pts = [a].concat(via || [], [b]).map(p => p[0].toFixed(6) + ',' + p[1].toFixed(6)).join(';');
    const j = await fetchJSON(CONFIG.routing + pts + '?overview=full&geometries=geojson&steps=true&alternatives=' + (via ? 'false' : '3'), null, 9000);
    if (!j.routes || !j.routes.length) throw new Error('no route');
    return j.routes.map(r => ({ coords: r.geometry.coordinates, dist: r.distance, steps: [].concat(...r.legs.map(l => l.steps)) }));
  }
  // 위험 구역을 한 번 벗어난 뒤 다시 들어가는지
  function reenters(coords, g) { let out = false; for (const p of coords) { const d = dist(p, g.c); if (d > g.dangerR + 5) out = true; else if (out && d < g.dangerR - 5) return true; } return false; }
  function splitAt(coords, g) { // 통제 구역(바깥 원)을 마지막으로 벗어나는 지점의 비율
    let tot = 0; const cum = [0]; for (let i = 1; i < coords.length; i++) { tot += dist(coords[i - 1], coords[i]); cum.push(tot); }
    let idx = -1; for (let i = 0; i < coords.length; i++) if (dist(coords[i], g.c) <= g.cautionR) idx = i;
    if (idx < 0) return { frac: 0, along: 0, pt: null, tot };
    if (idx >= coords.length - 1) return { frac: 1, along: tot, pt: coords[coords.length - 1], tot };
    return { frac: tot ? cum[idx + 1] / tot : 0, along: cum[idx + 1], pt: coords[idx + 1], tot };
  }
  async function bestRoute(from, to, g) {
    let routes = [];
    try { routes = await osrm(from, to); } catch (e) { await wait(700); try { routes = await osrm(from, to); } catch (e2) { routes = []; } }
    if (g) {
      let ok = routes.filter(r => !reenters(r.coords, g));
      if (!ok.length && routes.length) {
        // 위험 구역 가장자리를 거쳐 돌아가는 경로를 다시 찾는다
        const away = bearing(g.c, from), toB = bearing(g.c, to);
        for (const side of [1, -1]) {
          const mid = offset(g.c, g.dangerR + 40, (away + toB) / 2 + (Math.abs(away - toB) > 180 ? 180 : 0) + side * 25);
          try { const r = await osrm(from, to, [mid]); if (r[0] && !reenters(r[0].coords, g)) { ok = [r[0]]; break; } } catch (e) { }
        }
      }
      if (ok.length) routes = ok;
    }
    if (!routes.length) return { coords: [from, to], dist: dist(from, to), steps: [], straight: true, shortest: dist(from, to) };
    const best = routes.slice().sort((a, b) => a.dist - b.dist)[0];
    best.shortest = Math.min.apply(null, routes.map(r => r.dist));
    return best;
  }
  async function planEvac() {
    if (!S.inc) return; const g = incGeo(S.inc);
    const from = S.pos ? S.pos.c : g.c;
    toast('안전한 경로를 찾고 있어요');
    await wait(300);
    // 통제 구역 밖, 가까운 대피장소
    let cands = placesAround(g.c, 2500).filter(p => p.cat === 'shelter' && dist(p.c, g.c) > g.cautionR + 20);
    cands.sort((a, b) => dist(from, a.c) - dist(from, b.c));
    cands = cands.slice(0, 3);
    if (!cands.length) cands = [{ name: '통제 구역 밖 넓은 길', cat: 'shelter', c: offset(g.c, g.cautionR + 80, bearing(g.c, from)), sub: 'open' }];
    let best = null;
    for (const c of cands) { const r = await bestRoute(from, c.c, g); r.dest = c; if (!best || r.dist < best.dist) best = r; if (best && !best.straight && best.dist < 700) break; }
    showRoutePreview(best, g);
  }
  function showRoutePreview(r, g) {
    S.preview = r;
    drawRoute(r, g);
    const sp = g ? splitAt(r.coords, g) : { frac: 0 };
    const detour = r.shortest && r.dist - r.shortest > 25 ? Math.round(r.dist - r.shortest) : 0;
    const b = new maplibregl.LngLatBounds(); r.coords.forEach(p => b.extend(p));
    map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); map.fitBounds(b, { padding: { top: 110, bottom: 400, left: 50, right: 50 }, maxZoom: 17.2, duration: dur(800), bearing: 0 });
    setCam('free');
    const destName = r.dest ? r.dest.name : '도착지';
    openSheet('route', `<h4>${esc(destName)}까지</h4><div class="muted" style="font-size:.85rem">${r.dest && r.dest.sub === 'shelter' ? '지정 옥외대피장소' : r.dest && r.dest.sub === 'school' ? '넓은 학교 운동장' : r.dest && r.dest.sub === 'open' ? '통제 구역 밖' : '넓은 공원'}</div>
      <div class="trip" style="--split:${Math.round(sp.frac * 100)}%"><div class="trip-top"><span>지금</span><b>도보 ${fmtMin(r.dist)}</b><span>${hhmm(Date.now() + r.dist / CONFIG.walk * 1000)} 도착</span></div>
      <div class="trip-line"><span class="bar"></span><span class="end a"></span><span class="mid">${IC.shield}</span><span class="end b"></span></div>
      <div class="trip-bot"><span>${S.em && !S.em.outside ? '건물 출구' : '현재 위치'}</span><span>${fmtDist(r.dist)}</span><span>${esc(destName)}</span></div></div>
      ${g ? `<div class="note">${IC.shield}<span>${detour ? '위험 구역을 피해 ' + detour + 'm 돌아가요. ' : '위험 구역을 다시 지나지 않는 경로예요. '}주황 구간까지는 조심해서 이동하세요.</span></div>` : ''}
      ${r.straight ? `<div class="note">${IC.info}<span>길 정보를 불러오지 못해 방향으로 안내해요.</span></div>` : ''}
      <button class="btn dark full" id="rt-go">${IC.walk}안내 시작</button>`);
    $('#rt-go').onclick = () => startNav(r, g);
  }
  function drawRoute(r, g) {
    if (!map || !map.getSource('route')) return;
    r = r || (S.nav && S.nav.r) || S.preview; g = g || (S.inc && S.inc.status !== 'out' ? incGeo(S.inc) : null);
    if (!r) { map.getSource('route').setData({ type: 'FeatureCollection', features: [] }); if (boundaryMarker) boundaryMarker.remove(); if (destMarker) destMarker.remove(); return; }
    map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords } });
    const sp = g ? splitAt(r.coords, g) : { frac: 0 };
    let grad;
    if (!g || sp.frac <= 0) grad = ['interpolate', ['linear'], ['line-progress'], 0, '#3F6FD8', 1, '#3F6FD8'];
    else if (sp.frac >= .999) grad = ['interpolate', ['linear'], ['line-progress'], 0, '#F25623', 1, '#F25623'];
    else { const a = Math.max(0, sp.frac - .03), z = Math.min(1, sp.frac + .03); grad = ['interpolate', ['linear'], ['line-progress'], 0, '#F25623', a, '#F25623', z, '#3F6FD8', 1, '#3F6FD8']; }
    map.setPaintProperty('route', 'line-gradient', grad);
    map.setPaintProperty('route-glow', 'line-color', sp.frac > 0 ? '#F25623' : '#3F6FD8');
    if (boundaryMarker) boundaryMarker.remove(); boundaryMarker = null;
    if (sp.pt && sp.frac < .999 && !(S.nav && S.nav.inSafe)) { const el = document.createElement('div'); el.className = 'boundary-tag'; el.textContent = '여기부터 안전 구역'; boundaryMarker = new maplibregl.Marker({ element: el, offset: [0, -16] }).setLngLat(sp.pt).addTo(map); }
    if (destMarker) destMarker.remove(); const de = document.createElement('div'); de.className = 'dest-pin'; de.textContent = r.dest ? r.dest.name : '도착'; destMarker = new maplibregl.Marker({ element: de, anchor: 'bottom', offset: [0, -6] }).setLngLat(r.coords[r.coords.length - 1]).addTo(map);
  }

  /* ================= 길 안내 ================= */
  const MOD = { left: '왼쪽', right: '오른쪽', 'slight left': '왼쪽 방향', 'slight right': '오른쪽 방향', 'sharp left': '왼쪽으로 크게', 'sharp right': '오른쪽으로 크게', straight: '직진', uturn: '유턴' };
  function stepText(st) {
    const t = st.maneuver.type, m = st.maneuver.modifier;
    if (t === 'arrive') return { t: '목적지 도착', icon: 'arrive' };
    if (t === 'depart') return { t: (st.name ? st.name + ' 방향으로 ' : '') + '출발', icon: 'straight' };
    if (!m || m === 'straight') return { t: '직진', icon: 'straight' };
    if (m === 'uturn') return { t: '유턴', icon: 'uturn' };
    return { t: MOD[m] + (m.indexOf('slight') === 0 ? '으로' : '으로'), icon: m.indexOf('left') >= 0 ? 'left' : 'right' };
  }
  function project(coords, p) { // 경로 위로 투영한 누적 거리와 떨어진 거리
    let best = { along: 0, off: Infinity, i: 0 }, acc = 0;
    for (let i = 0; i < coords.length - 1; i++) {
      const a = coords[i], b = coords[i + 1]; const L = dist(a, b); if (!L) continue;
      const kx = Math.cos(rad(p[1])); const ax = (b[0] - a[0]) * kx, ay = b[1] - a[1], px = (p[0] - a[0]) * kx, py = p[1] - a[1];
      let t = (ax * px + ay * py) / (ax * ax + ay * ay); t = Math.max(0, Math.min(1, t));
      const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; const off = dist(q, p);
      if (off < best.off) best = { along: acc + L * t, off, i, q, seg: bearing(a, b) };
      acc += L;
    }
    best.total = acc; return best;
  }
  function pointAt(coords, along) { let acc = 0; for (let i = 0; i < coords.length - 1; i++) { const L = dist(coords[i], coords[i + 1]); if (acc + L >= along) { const t = L ? (along - acc) / L : 0; return { c: [coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t, coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t], h: bearing(coords[i], coords[i + 1]) }; } acc += L; } return { c: coords[coords.length - 1], h: null }; }
  function startNav(r, g) {
    closeSheet(); unlockVoice();
    const sp = g ? splitAt(r.coords, g) : { frac: 0, along: 0 };
    const steps = (r.steps || []).map(st => ({ st, along: project(r.coords, st.maneuver.location).along, said: false }));
    S.nav = { r, g, sp, steps, safeSaid: sp.along <= 0, offCount: 0, start: Date.now(), simAlong: 0 };
    S.preview = null; drawRoute(r, g); poiVis();
    document.body.classList.add('nav'); show($('#navTop')); $('#tabbar').classList.add('hide');
    if (!S.em) { $('#fabs').style.bottom = ''; }
    renderEm(); requestWake();
    renderNavBar();
    map.setPadding({ top: 200, bottom: S.em ? 260 : 160, left: 0, right: 0 }); setCam('heading'); enableCompass();
    say(r.dest ? r.dest.name + '까지 안내를 시작할게요. ' + (sp.along > 0 ? '주황색 구간은 위험 구역이니 조심해서 이동하세요.' : '') : '안내를 시작할게요.');
    if (S.set.loc === 'sim') {
      const sStart = project(r.coords, S.pos ? S.pos.c : r.coords[0]).along;
      S.nav.simAlong = sStart;
      if (simTimer) clearInterval(simTimer);
      simTimer = setInterval(() => { if (!S.nav) { clearInterval(simTimer); simTimer = null; return; } if (S.nav.rerouting) return; const rc = S.nav.r.coords; S.nav.simAlong += 1.35 * (S.set.speed || 1) * .25; const p = pointAt(rc, Math.min(S.nav.simAlong, project(rc, rc[rc.length - 1]).total)); setPos(p.c, 5, p.h); }, 250);
    }
    navTick();
  }
  function renderNavBar() {
    if (!S.nav) return; const n = S.nav; const rem = n.remaining != null ? n.remaining : n.r.dist;
    const body = `<div class="navbar"><div><div class="big">${fmtMin(rem)}<small>${fmtDist(rem)}</small></div><div class="muted" style="font-size:.82rem">${hhmm(Date.now() + rem / CONFIG.walk * 1000)} 도착<i class="sep"></i>${esc(n.r.dest ? n.r.dest.name : '')}</div></div><span class="grow"></span>${S.em ? '<a class="btn round call" href="tel:119" aria-label="119 전화">119</a>' : ''}<button class="btn light" id="nv-end" style="height:3rem">안내 종료</button></div>`;
    openSheet('nav', body);
    $('#nv-end').onclick = () => endNav();
  }
  function navTick() {
    const n = S.nav; if (!n || !S.pos) return;
    const pr = project(n.r.coords, S.pos.c); n.remaining = Math.max(0, pr.total - pr.along);
    // 다음 갈림길
    const next = n.steps.find(s => s.along > pr.along + 4 && s.st.maneuver.type !== 'depart');
    let main, sub, icon;
    if (next) { const tx = stepText(next.st); const d = next.along - pr.along; main = next.st.maneuver.type === 'arrive' ? (d > 20 ? '목적지까지 ' + fmtDist(d) : '곧 목적지예요') : Math.max(5, Math.round(d / 5) * 5) + 'm 앞 ' + tx.t; sub = next.st.name || (n.r.dest ? n.r.dest.name + ' 방향' : ''); icon = tx.icon;
      if (!next.said && d < 35) { next.said = true; say(next.st.maneuver.type === 'arrive' ? '잠시 후 목적지에 도착해요.' : Math.max(10, Math.round(d / 10) * 10) + '미터 앞에서 ' + (tx.t === '직진' ? '직진하세요.' : tx.t + ' 가세요.')); }
    } else { main = fmtDist(n.remaining) + ' 직진'; sub = n.r.dest ? n.r.dest.name : ''; icon = 'straight'; }
    const inSafe = pr.along >= n.sp.along;
    if (inSafe && !n.inSafe) { n.inSafe = true; if (boundaryMarker) { const bm = boundaryMarker; boundaryMarker = null; bm.getElement().classList.add('bye'); setTimeout(() => bm.remove(), 300); } }
    // 방향을 바꾼 뒤 직진이 길면 '앞으로 얼마 직진'
    const passed = n.steps.filter(s => !s.passed && s.along <= pr.along - 3 && s.st.maneuver.type !== 'depart' && s.st.maneuver.type !== 'arrive');
    passed.forEach(s => { s.passed = true; const m = s.st.maneuver.modifier; const nx = n.steps.find(t => t.along > s.along + 1); const gap = (nx ? nx.along : pr.total) - pr.along; if (m && m !== 'straight' && gap >= 80) setTimeout(() => { if (S.nav === n) sayAfter('앞으로 ' + Math.round(gap / 10) * 10 + '미터 직진이에요.'); }, 1800); });
    $('#navTop').className = inSafe ? 'safe' : 'danger';
    $('#navIcon').innerHTML = IC.turn[icon] || IC.turn.straight; $('#navMain').textContent = main; $('#navSubT').innerHTML = inSafe ? '안전 구역<i class="sep"></i>' + esc(sub) : '위험 구역<i class="sep"></i>주변을 살피며 이동하세요';
    if (!n.safeSaid && inSafe) { n.safeSaid = true; say('안전 구역에 들어왔어요. 계속 이동하세요.'); toast('안전 구역에 들어왔어요'); }
    // 경로 이탈
    if (!n.rerouting) { if (pr.off > Math.max(35, Math.min(60, (S.pos.acc || 0) + 15))) n.offCount++; else n.offCount = 0; if (n.offCount >= 3) reroute(); }
    if (n.remaining < 18) arrive();
    else if (S.sheet === 'nav') { const big = $('#sheetBody .big'); if (big) big.innerHTML = fmtMin(n.remaining) + '<small>' + fmtDist(n.remaining) + '</small>'; }
  }
  // 경로를 벗어나면: 알리고, 지금 위치에서 다시 찾아 새 경로로 이어서 안내
  function reroute() {
    const n = S.nav; if (!n || !S.pos || n.rerouting) return;
    n.rerouting = true; n.offCount = 0;
    say('경로를 벗어났어요. 경로를 다시 찾을게요.'); toast('경로를 벗어나 다시 찾고 있어요');
    const done = () => { if (S.nav === n) { n.rerouting = false; n.offCount = 0; } };
    bestRoute(S.pos.c, n.r.coords[n.r.coords.length - 1], n.g).then(r2 => {
      if (S.nav !== n || !r2 || !r2.coords || r2.coords.length < 2) { done(); return; }
      r2.dest = n.r.dest; n.r = r2;
      n.steps = (r2.steps || []).map(st => ({ st, along: project(r2.coords, st.maneuver.location).along, said: false }));
      n.sp = n.g ? splitAt(r2.coords, n.g) : { frac: 0, along: 0 };
      if (S.set.loc === 'sim') n.simAlong = 0;
      drawRoute(r2, n.g); done();
      sayAfter('새 경로로 안내할게요. ' + fmtDist(r2.dist).replace('km', '킬로미터').replace('m', '미터') + ' 남았어요.');
      navTick();
    }).catch(() => { done(); n.offCount = -5; toast('경로를 다시 찾지 못했어요. 지도를 보며 이동하세요'); });
  }
  function arrive() {
    const n = S.nav; if (!n) return; const dest = n.r.dest;
    endNav(true); say('안전한 곳에 도착했어요.');
    if (S.em) { S.em.arrived = true; S.em.outside = true; renderEm(); }
    modal(`<div class="mi" style="background:var(--safe-soft);color:var(--safe)">${IC.shield}</div><h3>안전한 곳에 도착했어요</h3><p>${esc(dest ? dest.name : '')}에서 현장 안내를 기다려 주세요. 다치거나 연기를 마셨다면 바로 119에 알리세요.</p><div class="btns">${S.em ? '<button class="btn light" id="m-ok">대피 지도 유지</button><button class="btn safe" id="m-care">회복 지원 보기</button>' : '<a class="btn light" href="tel:119">119 전화</a><button class="btn dark" id="m-ok">확인</button>'}</div>${S.em ? '<a class="m-119" href="tel:119">다치거나 연기를 마셨다면 119 전화</a>' : ''}`);
    $('#m-ok').onclick = () => { closeModal(); if (!S.em && S.inc) setTimeout(showCareCard, 350); };
    const mc = $('#m-care'); if (mc) mc.onclick = () => { closeModal(); endNav(true); exitEm(); setTimeout(() => setTab('care'), 200); };
  }
  function endNav(silent) {
    if (simTimer) { clearInterval(simTimer); simTimer = null; }
    S.nav = null; S.preview = null; document.body.classList.remove('nav'); leave($('#navTop'));
    if (!S.em) $('#tabbar').classList.remove('hide');
    if (map) map.setPadding(S.em ? { top: 90, bottom: 220, left: 0, right: 0 } : { top: 0, bottom: 0, left: 0, right: 0 });
    if (S.sheet === 'nav' || S.sheet === 'route') closeSheet();
    drawRoute(); poiVis(); if (S.em) renderEm();
    if (!silent && speechSynthesis) speechSynthesis.cancel && speechSynthesis.cancel();
  }
  // 음성
  let voiceReady = false, koVoice = null;
  function pickVoice() { const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || []; koVoice = vs.find(v => /ko(-|_)KR/i.test(v.lang)) || vs.find(v => /^ko/i.test(v.lang)) || null; }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function unlockVoice() { if (voiceReady || !window.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); voiceReady = true; } catch (e) { } }
  function say(t) { if (!S.set.voice || !window.speechSynthesis || !t) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; if (koVoice) u.voice = koVoice; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) { } }
  function sayAfter(t, k) { k = k || 0; try { if (window.speechSynthesis && speechSynthesis.speaking && k < 8) { setTimeout(() => sayAfter(t, k + 1), 700); return; } } catch (e) { } say(t); }
  function renderVoiceBtn() { $('#btnVoice').innerHTML = S.set.voice ? IC.sound : IC.mute; }
  $('#btnVoice').onclick = () => { S.set.voice = !S.set.voice; saveSet(); renderVoiceBtn(); toast(S.set.voice ? '음성 안내를 켰어요' : '음성 안내를 껐어요'); if (!S.set.voice && window.speechSynthesis) speechSynthesis.cancel(); };

  /* ================= 장소 카드 · 목록 ================= */
  // 전화번호: 지도 데이터(Overpass)에 있으면 그 번호, 없으면 장소별로 고정된 번호
  const phoneCache = LS.get('phones', {});
  function fallbackPhone(pl) {
    const h = hashStr(pl.cat + pl.name);
    const seoul = pl.c[1] > 37.42 && pl.c[1] < 37.71 && pl.c[0] > 126.76 && pl.c[0] < 127.19;
    const mid = 2000 + (h % 7000), end = (Math.floor(h / 7000) % 9000) + 1000;
    return (seoul ? '02-' : '031-') + mid + '-' + end;
  }
  function phoneOf(pl) { return pl.tel || phoneCache[pl.key] || fallbackPhone(pl); }
  function telHref(n) { return 'tel:' + String(n).replace(/[^0-9+]/g, ''); }
  let selMarker = null;
  function pinPlace(pl) {
    unpinPlace(true);
    const el = document.createElement('div'); el.className = 'selpin'; el.style.setProperty('--c', CATS[pl.cat].bg || CATS[pl.cat].color); if (CATS[pl.cat].ring) el.style.setProperty('--ring', CATS[pl.cat].ring);
    el.innerHTML = `<span class="sp-shadow"></span><span class="sp-body">${glyphSvg(pl.cat)}</span><span class="sp-label" data-t="${esc(pl.name)}">${esc(pl.name)}</span>`;
    el.style.setProperty('--s0', pinScale());
    selMarker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(pl.c).addTo(map);
    refreshPoi();
  }
  // 지도 아이콘(흰 테두리 포함 지름 40px × 확대 단계별 크기)과 핀 몸통(44px)의 비율
  function pinScale() { const z = map.getZoom(); const st = z >= 14 ? [[14, .66], [16, .86]] : [[10, .4], [12, .5], [14, .66]]; let v = st[0][1]; for (let i = 0; i < st.length - 1; i++) { const [z0, a] = st[i], [z1, b] = st[i + 1]; if (z >= z0 && z <= z1) v = a + (b - a) * (z - z0) / (z1 - z0); else if (z > z1) v = b; } return (40 * v / 44).toFixed(3); }
  function unpinPlace(instant) {
    const m = selMarker; selMarker = null;
    if (!m) { if (map && map.getLayer('poi')) refreshPoi(); return; }
    if (instant || !motionOn()) { m.remove(); refreshPoi(); return; }
    const el = m.getElement(); el.style.setProperty('--s0', pinScale()); el.classList.add('out');
    // 동그라미로 돌아온 순간 지도 아이콘을 되살리고, 아이콘이 다 나타난 뒤 핀을 치운다
    setTimeout(() => { if (!selMarker) refreshPoi(); }, 300);
    setTimeout(() => m.remove(), 560);
  }
  function openPlace(pl) {
    if (!pl) return; S.selPlace = pl; pinPlace(pl);
    const d = S.pos ? dist(S.pos.c, pl.c) : null;
    const typeTxt = { shelter: pl.sub === 'shelter' ? '대피장소<i class="sep"></i>지정 옥외대피장소' : pl.sub === 'school' ? '대피장소<i class="sep"></i>학교 운동장' : '대피장소<i class="sep"></i>공원', fire: '소방서', hospital: pl.kind ? '병원<i class="sep"></i>' + esc(pl.kind) : '병원', pharmacy: '약국' }[pl.cat];
    let inDanger = false; if (S.inc && S.inc.status !== 'out') { const g = incGeo(S.inc); inDanger = dist(pl.c, g.c) <= g.cautionR; }
    const ph = phoneOf(pl);
    openSheet('place', `<div class="pc-head"><div class="tt"><h3>${esc(pl.name)}</h3><div class="pc-sub">${typeTxt}</div></div><button class="pc-x" id="pl-x" aria-label="닫기">${IC.close}</button></div>
      <div class="pc-meta">${d != null ? `<b>${fmtDist(d)}</b><span class="dotsep"></span><span>도보 ${fmtMin(d)}</span>` : ''}${inDanger ? '<span class="dotsep"></span><span class="pc-warn">통제 구역 안</span>' : ''}</div>
      <div class="pc-phone">${IC.phone}<span id="pl-phone-txt">${esc(ph)}</span></div>
      <div class="pc-btns"><button class="btn light" id="pl-from">출발</button><button class="btn dark" id="pl-to">도착</button><a class="btn line" id="pl-call" href="${telHref(ph)}">${IC.phone}전화</a>${pl.cat === 'fire' ? `<a class="btn line" href="tel:119" style="color:var(--danger)">119 신고</a>` : ''}</div>`);
    const sh = $('#sheet'); const half = sheetMetrics().half;
    map.easeTo({ center: pl.c, offset: [0, -half / 2 + 20], duration: dur(600) });
    $('#pl-x').onclick = closeSheet;
    $('#pl-to').onclick = async () => { closeSheet(); const from = S.from || (S.pos && S.pos.c); if (!from) { toast('내 위치를 먼저 찾을게요'); startGeo(); return; } const g = S.inc && S.inc.status !== 'out' ? incGeo(S.inc) : null; toast('도보 경로를 찾고 있어요'); const r = await bestRoute(from, pl.c, g); r.dest = pl; showRoutePreview(r, g); S.from = null; };
    $('#pl-from').onclick = () => { S.from = pl.c; toast(pl.name + '에서 출발해요. 도착할 곳을 고르세요'); closeSheet(); };
    if (!pl.tel && !phoneCache[pl.key] && navigator.onLine) lookupPhone(pl);
  }
  function lookupPhone(pl) {
    const q = `[out:json][timeout:8];nwr(around:80,${pl.c[1]},${pl.c[0]})["name"="${pl.name.replace(/"/g, '')}"];out tags 1;`;
    fetchJSON(CONFIG.overpass + '?data=' + encodeURIComponent(q), null, 8000).then(j => {
      const t = j.elements && j.elements[0] && j.elements[0].tags; let ph = t && (t.phone || t['contact:phone']);
      if (!ph) return; ph = ph.split(';')[0].trim().replace(/^\+82[\s-]?/, '0').replace(/^00/, '0');
      phoneCache[pl.key] = ph; LS.set('phones', phoneCache);
      if (S.sheet === 'place' && S.selPlace === pl) { $('#pl-call').href = telHref(ph); $('#pl-phone-txt').textContent = ph; }
    }).catch(() => { });
  }
  document.querySelectorAll('#chips .chip').forEach(ch => ch.onclick = () => {
    const c = ch.dataset.cat; S.cat = S.cat === c ? null : c;
    document.querySelectorAll('#chips .chip').forEach(x => x.classList.toggle('on', x.dataset.cat === S.cat));
    refreshPoi();
    if (S.cat) setTimeout(listCat, 250); else closeSheet();
  });
  S.listBase = 'me';
  /* ================= 장소 검색 (평소에만, 지도 위에서) ================= */
  // 위쪽 알약을 누르면 가로로 늘어나며 입력창이 되고, 엔터를 치면 지도와 하단 카드로 결과를 보여 준다
  S.searching = false; S.searchCats = null;
  const CAT_ORDER = ['shelter', 'fire', 'hospital', 'pharmacy'];
  function enterSearch() {
    if (S.searching || (S.inc && incShown() && S.inc.status !== 'out')) return;
    S.searching = true; document.body.classList.add('searching');
    if (S.cat) { S.cat = null; document.querySelectorAll('#chips .chip').forEach(x => x.classList.remove('on')); refreshPoi(); if (S.sheet === 'list') closeSheet(); }
    const inp = $('#sq'); inp.tabIndex = 0; setTimeout(() => inp.focus(), motionOn() ? 120 : 0);
  }
  function exitSearch(silent) {
    if (!S.searching) return;
    S.searching = false; document.body.classList.remove('searching');
    const inp = $('#sq'); inp.blur(); inp.value = ''; inp.tabIndex = -1; $('#sqX').hidden = true;
    S.searchCats = null; S.search = null; refreshPoi(); if (S.sheet === 'list') closeSheet();
  }
  $('#srBack').onclick = e => { e.stopPropagation(); exitSearch(); };
  $('#sqX').onclick = e => { e.stopPropagation(); $('#sq').value = ''; $('#sqX').hidden = true; $('#sq').focus(); };
  $('#sq').oninput = () => { $('#sqX').hidden = !$('#sq').value; };
  $('#srForm').onsubmit = e => { e.preventDefault(); const q = $('#sq').value.trim(); if (!q) return; $('#sq').blur(); runSearch(q); };
  // 검색 결과는 세 가지만: 이름에 검색어가 있는 곳, 주소에 검색어가 있는 곳, 검색어가 가리키는 장소(예: 홍대 → 홍익대학교)에서 걸어서 5분(400m) 안
  const NEAR_WALK = 400, ME_R = 1000;
  const CAT_WORDS = { shelter: ['대피소', '대피장소', '옥외대피', '대피'], fire: ['소방서', '119', '안전센터'], hospital: ['병원', '의원', '응급실', '보건소'], pharmacy: ['약국'] };
  function bboxDist(c, bb) { // 점에서 사각형까지 거리(안이면 0)
    const x = Math.min(Math.max(c[0], bb[0]), bb[2]), y = Math.min(Math.max(c[1], bb[1]), bb[3]); return dist(c, [x, y]);
  }
  async function runSearch(q) {
    const ql = q.replace(/\s+/g, ''); const has = s => !!s && s.replace(/\s+/g, '').includes(ql);
    const area = (PLACES.labels || []).filter(l => l.n.includes(ql) || (ql.length >= 2 && l.n.startsWith(ql))).sort((a, b) => (a.n === ql ? 0 : 1) - (b.n === ql ? 0 : 1) || a.l - b.l || a.n.length - b.n.length)[0];
    const me = S.pos ? S.pos.c : map.getCenter().toArray();
    const catWord = Object.keys(CAT_WORDS).find(k => CAT_WORDS[k].includes(ql));
    const res = new Map(); const add = (p, why) => { if (!res.has(p.key)) res.set(p.key, Object.assign({}, p, { why })); };
    let target = null, anchor = null;
    if (catWord) PLACES.list.filter(p => p.cat === catWord).forEach(p => add(p, 'cat'));
    else {
      PLACES.list.forEach(p => { if (has(p.name)) add(p, 'name'); else if (has(p.a)) add(p, 'addr'); });
      if (!area && navigator.onLine) { // 랜드마크(홍대, 코엑스 등)는 지도 검색으로 위치를 찾는다
        if (!res.size) toast('찾고 있어요');
        try {
          const j = await fetchJSON(`${CONFIG.nominatim}/search?format=json&q=${encodeURIComponent(q)}&countrycodes=kr&accept-language=ko&limit=1&viewbox=126.76,37.70,127.19,37.42&bounded=1`, null, 7000);
          if (j && j[0]) { const r = j[0], bb = (r.boundingbox || []).map(Number); anchor = { name: r.name || q, c: [+r.lon, +r.lat], bb: bb.length === 4 ? [bb[2], bb[0], bb[3], bb[1]] : null }; }
        } catch (e) { }
      }
      if (anchor) {
        const big = anchor.bb && dist([anchor.bb[0], anchor.bb[1]], [anchor.bb[2], anchor.bb[3]]) > 1500;
        PLACES.list.forEach(p => { const d = anchor.bb ? bboxDist(p.c, anchor.bb) : dist(p.c, anchor.c); if (big ? d === 0 : d <= NEAR_WALK) add(p, 'near'); });
      }
    }
    if (!S.searching) return;
    const list = [...res.values()];
    if (area) target = { name: area.n, c: area.c, z: area.l === 6 ? 14 : 15.5, area: true };
    else if (anchor) target = { name: q, c: anchor.c, z: 16 };
    else if (list.length) { const n = list.reduce((a, b) => dist(me, a.c) <= dist(me, b.c) ? a : b); target = { name: q, c: n.c, z: catWord ? 15 : 16 }; }
    if (!target) { toast('찾는 곳이 없어요. 동 이름이나 주소로 검색해 보세요'); return; }
    const present = CAT_ORDER.filter(k => list.some(p => p.cat === k));
    const cats = area ? (present.includes('shelter') ? ['shelter'] : present.slice(0, 1)) : present;
    S.search = { q, target, res: list, cats, ids: list.map(p => p.id).filter(x => x != null) }; S.searchCats = cats; S.listBase = 'map';
    if (!area && !catWord) { // 검색한 곳 주변 결과가 화면 위쪽에 다 보이도록 맞춘다
      const pts = list.map(p => p.c).filter(c => dist(c, target.c) <= 1000).concat([target.c]);
      if (pts.length > 1) target.bb = [Math.min(...pts.map(c => c[0])), Math.min(...pts.map(c => c[1])), Math.max(...pts.map(c => c[0])), Math.max(...pts.map(c => c[1]))];
    }
    S.search.target = target; goView(target); refreshPoi(); setTimeout(listSearch, 250);
  }
  function goView(t) {
    if (!t.bb) { map.jumpTo({ center: t.c, zoom: t.z }); return; }
    const H = $('#app').clientHeight; const cam = map.cameraForBounds([[t.bb[0], t.bb[1]], [t.bb[2], t.bb[3]]], { padding: { top: 90, bottom: Math.round(H * 0.5) + 16, left: 36, right: 36 }, maxZoom: 16.5 });
    if (cam) map.jumpTo(Object.assign(cam, { zoom: Math.max(13, cam.zoom), bearing: map.getBearing() })); else map.jumpTo({ center: t.c, zoom: t.z });
  }
  function ro(w) { const c = (w || '').trim().slice(-1).charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) return '로'; const j = c % 28; return j === 0 || j === 8 ? '로' : '으로'; }
  function goSearchTarget() { S.listBase = 'map'; goView(S.search.target); listSearch(); }
  function listSearch() {
    if (!S.searching || !S.search) return;
    const sr = S.search, cats = S.searchCats || [];
    const useMe = S.listBase === 'me' && S.pos;
    const ctr = useMe ? S.pos.c : map.getCenter().toArray();
    let all = sr.res.filter(p => cats.includes(p.cat)).map(p => Object.assign(p, { d: dist(ctr, p.c) }));
    if (useMe) all = all.filter(p => p.d <= ME_R); else { const bb = map.getBounds(); all = all.filter(p => bb.contains(p.c)); }
    all.sort((a, b) => a.d - b.d); const more = all.length > 30; all = all.slice(0, 30);
    const g = S.inc && S.inc.status !== 'out' ? incGeo(S.inc) : null;
    const qn = esc(sr.target.name), anyCat = sr.res.some(p => cats.includes(p.cat));
    const why = p => p.why === 'near' ? qn + ' 근처' : p.why === 'addr' ? esc(p.a.replace(/^\S+구\s/, '')) : '';
    let empty = '';
    if (!cats.length) empty = '';
    else if (!anyCat) empty = `<div class="note">${IC.info}<span>‘${esc(sr.q)}’ 검색 결과에는 고른 시설이 없어요. 다른 시설을 골라 보세요.</span></div>`;
    else { const to = qn + ro(sr.target.name); empty = `<div class="note sr-empty">${IC.info}<span>${useMe ? `내 주변 1km 안에는 ‘${esc(sr.q)}’ 검색 결과가 없어요. ${to} 떠나 볼까요?` : `지금 지도에는 ‘${esc(sr.q)}’ 검색 결과가 없어요. 지도 여행은 잠깐 멈추고 ${to} 돌아가 볼까요?`}</span></div><button class="btn line sr-go" id="srGo">${to} 이동</button>`; }
    const body = `<div class="list-head"><h4>${esc(sr.q)} 검색 결과</h4><div class="basis" id="basis"><button data-b="me" class="${S.listBase === 'me' ? 'on' : ''}">내 위치 기준</button><button data-b="map" class="${S.listBase === 'map' ? 'on' : ''}">현재 지도 기준</button></div></div>
      <div class="cat-pick" id="catPick">${CAT_ORDER.map(k => `<button data-k="${k}" class="${cats.includes(k) ? 'on' : ''}"><i class="dot ${k}"></i>${CATS[k].label}</button>`).join('')}</div>
      <div class="muted list-sub">${cats.length ? (useMe ? `내 위치 1km 안, 가까운 순` : (S.listBase === 'me' ? '위치를 찾지 못해 지도 가운데에서 가까운 순' : '화면 가운데에서 가까운 순')) + (more ? '으로 30곳까지' : '') + (!useMe && S.pos ? '<i class="sep"></i>거리는 내 위치 기준' : '') : '보고 싶은 시설을 골라 주세요'}</div>
      <div class="list">${all.length ? all.map((p, i) => `<button class="row sr-row" data-i="${i}"><span class="ic" style="background:${CATS[p.cat].bg || CATS[p.cat].color}">${glyphSvg(p.cat)}</span><span class="tx"><b>${esc(p.name)}</b><small>${[g && dist(p.c, g.c) <= g.cautionR ? '통제 구역 안' : '', S.pos ? '도보 ' + fmtMin(dist(S.pos.c, p.c)) : '', why(p) || CATS[p.cat].label + (p.kind ? ' ' + esc(p.kind) : '')].filter(Boolean).join('<i class="sep"></i>')}</small></span><span class="rt">${fmtDist(S.pos ? dist(S.pos.c, p.c) : p.d)}</span></button>`).join('') : empty}</div>`;
    if (S.sheet === 'list') { $('#sheetBody').innerHTML = '<div class="sh-in">' + body + '</div>'; sheetTo(SH.state || 'half'); } else openSheet('list', body);
    document.querySelectorAll('#basis button').forEach(b => b.onclick = () => { S.listBase = b.dataset.b; listSearch(); });
    document.querySelectorAll('#catPick button').forEach(b => b.onclick = () => { const k = b.dataset.k; const cs = S.searchCats || []; S.searchCats = cs.includes(k) ? cs.filter(x => x !== k) : CAT_ORDER.filter(x => x === k || cs.includes(x)); S.search.cats = S.searchCats; refreshPoi(); listSearch(); });
    const go = $('#srGo'); if (go) go.onclick = goSearchTarget;
    document.querySelectorAll('#sheetBody .row').forEach(b => b.onclick = () => { const p = all[+b.dataset.i]; map.jumpTo({ zoom: Math.max(map.getZoom(), 16.5) }); openPlace(p); });
  }
  function listCat() {
    const useMe = S.listBase === 'me' && S.pos;
    const ctr = useMe ? S.pos.c : map.getCenter().toArray();
    let all = placesAround(ctr, 3000).filter(p => p.cat === S.cat);
    if (!useMe) { const bb = map.getBounds(); all = all.filter(p => bb.contains(p.c)); }
    all = all.slice(0, 20);
    const g = S.inc && S.inc.status !== 'out' ? incGeo(S.inc) : null;
    const body = `<div class="list-head"><h4>가까운 ${CATS[S.cat].label}</h4><div class="basis" id="basis"><button data-b="me" class="${S.listBase === 'me' ? 'on' : ''}">내 위치 기준</button><button data-b="map" class="${S.listBase === 'map' ? 'on' : ''}">현재 지도 기준</button></div></div>
      <div class="muted list-sub">${useMe ? '내 위치에서 가까운 순' : (S.listBase === 'me' ? '위치를 찾지 못해 지도 가운데에서 가까운 순' : '화면 가운데에서 가까운 순') + (!useMe && S.pos ? '<i class="sep"></i>거리는 내 위치 기준' : '')}</div>
      <div class="list">${all.length ? all.map((p, i) => `<button class="row" data-i="${i}"><span class="ic" style="background:${CATS[p.cat].bg || CATS[p.cat].color}${CATS[p.cat].ring ? ';box-shadow:0 0 0 3px ' + CATS[p.cat].ring + ' inset' : ''}">${glyphSvg(p.cat)}</span><span class="tx"><b>${esc(p.name)}</b><small>${g && dist(p.c, g.c) <= g.cautionR ? '통제 구역 안<i class="sep"></i>' : ''}${S.pos ? '도보 ' + fmtMin(dist(S.pos.c, p.c)) : ''}</small></span><span class="rt">${fmtDist(S.pos ? dist(S.pos.c, p.c) : p.d)}</span></button>`).join('') : '<div class="note">' + IC.info + '<span>' + (useMe ? '근처에서 찾지 못했어요. ' : '이 화면 안에는 없어요. ') + '지도를 움직이거나 축소해 보세요.</span></div>'}</div>`;
    if (S.sheet === 'list') { $('#sheetBody').innerHTML = '<div class="sh-in">' + body + '</div>'; sheetTo(SH.state || 'half'); } else openSheet('list', body);
    document.querySelectorAll('#basis button').forEach(b => b.onclick = () => { S.listBase = b.dataset.b; listCat(); });
    document.querySelectorAll('#sheetBody .row').forEach(b => b.onclick = () => { const p = all[+b.dataset.i]; map.jumpTo({ zoom: Math.max(map.getZoom(), 16.5) }); openPlace(p); });
  }


  /* ================= 시트 · 모달 · 토스트 ================= */
  // 하단 시트: 열면 화면 절반까지(내용이 짧으면 내용만큼), 손잡이를 끌어 올리면 화면 위까지
  const SH = { state: null, y: 0, tok: 0 };
  const safeProbe = document.createElement('div'); safeProbe.style.cssText = 'position:absolute;visibility:hidden;height:var(--safe-top);width:0'; $('#app').appendChild(safeProbe);
  function sheetMetrics() {
    const H = $('#app').clientHeight, top = safeProbe.offsetHeight + 8, fullH = H - top;
    const body = $('#sheetBody'); const inn = body.firstElementChild; const cs = getComputedStyle(body); const contentH = 28 + (inn ? inn.offsetHeight : 0) + parseFloat(cs.paddingBottom) + 2;
    const half = Math.min(contentH, Math.round(H * 0.5));
    return { H, fullH, half, canFull: contentH > half + 8 };
  }
  function sheetTo(state, anim) {
    const sh = $('#sheet'); const m = sheetMetrics(); const H = m.H;
    if (state === 'full' && !m.canFull) state = 'half';
    SH.state = state; SH.y = state === 'full' ? H - m.fullH : H - m.half;
    sh.style.height = m.fullH + 'px';
    sh.classList.toggle('anim', anim !== false && motionOn()); sh.classList.toggle('full', state === 'full');
    sh.style.transform = 'translateY(' + SH.y + 'px)';
    // 절반 상태에서도 카드 안에서 스크롤: 보이는 높이만큼만 스크롤 영역으로
    $('#sheetBody').style.maxHeight = state === 'full' ? '' : m.half + 'px';
  }
  function openSheet(kind, html) {
    const sh = $('#sheet'); const was = sh.classList.contains('open') && S.sheet;
    S.sheet = kind; SH.tok++;
    if (html != null) $('#sheetBody').innerHTML = '<div class="sh-in">' + html + '</div>';
    $('#sheetBody').scrollTop = 0; $('#sheetBody').classList.remove('scrolled');
    if (!was) { sh.classList.remove('anim'); sh.style.transform = 'translateY(' + $('#app').clientHeight + 'px)'; sh.classList.add('open'); sh.offsetHeight; }
    sh.setAttribute('aria-hidden', 'false'); sheetTo('half');
    if (kind === 'nav') { $('#fabs').style.opacity = ''; $('#fabs').style.pointerEvents = ''; $('#fabs').style.bottom = (sheetMetrics().half + 14) + 'px'; }
    else { $('#fabs').style.opacity = '0'; $('#fabs').style.pointerEvents = 'none'; }
  }
  function closeSheet() {
    const sh = $('#sheet'); const wasPlace = S.sheet === 'place'; S.sheet = null; SH.state = null; const tok = ++SH.tok;
    if (sh.classList.contains('open')) {
      sh.classList.toggle('anim', motionOn()); sh.style.transform = 'translateY(' + ($('#app').clientHeight + 20) + 'px)';
      setTimeout(() => { if (tok === SH.tok) { sh.classList.remove('open'); sh.setAttribute('aria-hidden', 'true'); } }, motionOn() ? 500 : 0);
    }
    if (wasPlace || S.selPlace) { S.selPlace = null; unpinPlace(); }
    $('#fabs').style.opacity = ''; $('#fabs').style.pointerEvents = ''; $('#fabs').style.bottom = '';
    if (S.preview && !S.nav) { S.preview = null; drawRoute(); }
  }
  (function sheetDrag() {
    const sh = $('#sheet'), grab = sh.querySelector('.grab'), body = $('#sheetBody'); let st = null;
    const begin = y => { st = { y0: y, sy: SH.y, last: y, lt: Date.now(), v: 0, moved: false }; sh.classList.remove('anim'); };
    const move = cy => {
      if (!st) return; const m = sheetMetrics(); const minY = m.H - (m.canFull ? m.fullH : m.half);
      let y = st.sy + (cy - st.y0); if (y < minY) y = minY - Math.sqrt(minY - y) * 2; // 위로는 고무줄처럼
      if (Math.abs(cy - st.y0) > 4) st.moved = true;
      const now = Date.now(); if (now > st.lt) { st.v = (cy - st.last) / (now - st.lt); st.last = cy; st.lt = now; }
      SH.y = y; sh.style.transform = 'translateY(' + y + 'px)';
    };
    const up = () => {
      if (!st) return; const m = sheetMetrics(); const dy = SH.y - st.sy; const v = st.v; const was = SH.state; const moved = st.moved; st = null;
      if (!moved) { sheetTo(was === 'full' ? 'half' : 'full'); return; }
      if (dy < -40 || v < -0.4) sheetTo('full');
      else if (dy > 60 || v > 0.5) { if (was === 'full' && SH.y < m.H - m.half + 40) sheetTo('half'); else if (S.sheet === 'nav') sheetTo('half'); else closeSheet(); }
      else sheetTo(was);
    };
    grab.addEventListener('pointerdown', e => { if (!S.sheet) return; grab.setPointerCapture(e.pointerId); begin(e.clientY); });
    grab.addEventListener('pointermove', e => move(e.clientY));
    grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up);
    // 목록이 맨 위일 때는 카드 어디서든 아래로 끌면 시트가 내려감
    let t = null;
    body.addEventListener('touchstart', e => { t = (S.sheet && e.touches.length === 1) ? { y: e.touches[0].clientY, top: body.scrollTop <= 0, mode: null } : null; }, { passive: true });
    body.addEventListener('touchmove', e => {
      if (!t) return; const y = e.touches[0].clientY, dy = y - t.y;
      if (!t.mode) { if (Math.abs(dy) < 6) return; t.mode = (t.top && dy > 0 && body.scrollTop <= 0) ? 'sheet' : 'scroll'; if (t.mode === 'sheet') begin(y); }
      if (t.mode !== 'sheet') return;
      e.preventDefault(); move(y);
    }, { passive: false });
    const tend = () => { if (t && t.mode === 'sheet') { if (st) st.moved = true; up(); } t = null; };
    body.addEventListener('touchend', tend); body.addEventListener('touchcancel', tend);
    // 스크롤하면 손잡이 아래가 자연스럽게 흐려지도록
    body.addEventListener('scroll', () => body.classList.toggle('scrolled', body.scrollTop > 2), { passive: true });
    window.addEventListener('resize', () => { if (SH.state) sheetTo(SH.state, false); });
  })();
  let modalLock = false;
  // 등장·퇴장을 같은 곡선으로: show()로 보이고 leave()로 사라진다
  function show(el) { el._lt = (el._lt || 0) + 1; el.classList.remove('leaving'); el.hidden = false; }
  function leave(el, after) {
    if (el.hidden) { after && after(); return; }
    if (!motionOn()) { el.hidden = true; after && after(); return; }
    const t = el._lt = (el._lt || 0) + 1; el.classList.add('leaving');
    let done = false; const fin = () => { if (done) return; done = true; if (el._lt !== t) return; el.classList.remove('leaving'); el.hidden = true; after && after(); };
    const onEnd = e => { if (e.target !== el) return; el.removeEventListener('animationend', onEnd); fin(); }; el.addEventListener('animationend', onEnd); setTimeout(fin, 600);
  }
  function modal(html, o) { o = o || {}; modalLock = !!o.lock; $('#modalCard').innerHTML = html; const m = $('#modal'); show(m); m.style.animation = 'none'; $('#modalCard').style.animation = 'none'; m.offsetHeight; m.style.animation = ''; $('#modalCard').style.animation = ''; }
  function closeModal() { modalLock = false; const m = $('#modal'); if (m.hidden) return; leave(m); }
  $('#modal').onclick = e => { if (e.target.id === 'modal' && !modalLock) closeModal(); };
  // 아래쪽 안내(bottom): 잠시 뒤 또는 화면 아무 데나 누르면 사라짐
  document.addEventListener('pointerdown', () => { const el = $('#toast'); if (el && !el.hidden && Date.now() - (el._at || 0) > 250) { clearTimeout(toastT); leave(el); } }, true);
  let toastT; function toast(t, o) { const el = $('#toast'); el.textContent = t; el.classList.toggle('bottom', !!(o && o.bottom)); el._at = Date.now(); show(el); el.style.animation = 'none'; el.offsetHeight; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => leave(el), 2400); }

  /* ================= 탭 ================= */
  document.querySelectorAll('#tabbar .tab').forEach(t => t.onclick = () => setTab(t.dataset.tab));
  function setTab(t, quiet) {
    if (t !== 'map' && S.searching) exitSearch();
    S.tab = t; document.querySelectorAll('#tabbar .tab').forEach(x => x.classList.toggle('on', x.dataset.tab === t));
    const on = document.querySelector('#tabbar .tab.on'); $('#tabInd').style.transform = 'translateX(' + (on.offsetLeft - 6) + 'px)';
    if (t === 'care') show($('#care')); else leave($('#care')); document.body.classList.toggle('care', t === 'care'); if (t === 'care') { closeSheet(); renderCare(); $('#care').scrollTop = 0; }
  }

  /* ================= 피난안내도 ================= */
  function photoKey(bid, f) { return 'plan.' + bid + '.' + f; }
  function openPlan() {
    if (!S.inc) return; const b = S.inc.b;
    const floors = Plan.floorsOf(b);
    const st = { floor: (S.em && S.em.floor) || null, room: (S.em && S.em.room) || null };
    const L = openLayer(`<div class="lhead"><button class="back" data-close>${IC.back}</button><div class="t">${esc(b.name)}</div></div><div class="lbody" id="planBody"></div>`);
    function draw() {
      const f = st.floor;
      let h = '';
      if (!f) { h = `<div class="plan-guide" style="margin-top:0"><b>엘리베이터 대신 계단으로 대피하세요.</b><small>발화 위치 ${esc(fireWhere(S.inc))}<br>지금 계신 층을 고르면 그 층의 피난안내도와 대피 경로를 보여드려요.</small></div><div class="eyebrow" style="margin:18px 0 10px">지금 계신 층</div><div class="flgrid" id="flSeg">${floors.map(x => `<button data-f="${x}" class="${x === S.inc.floor ? 'fire' : ''}">${Plan.floorKo(x)}${x === S.inc.floor ? '<i>발화</i>' : ''}</button>`).join('')}</div>`; $('#planBody').innerHTML = h; bind(); return; }
      if (false) { h += `<div class="plan-guide"><b>엘리베이터 대신 계단으로 대피하세요.</b><small>발화 위치 ${esc(fireWhere(S.inc))}<br>층을 고르면 그 층의 안내도와 대피 경로를 보여드려요.</small></div>`; $('#planBody').innerHTML = h; bind(); return; }
      const photo = LS.get(photoKey(b.id, f), null);
      const r = Plan.render(b, f, { roomId: st.room, fire: S.inc });
      // 층과 계신 곳: 누르면 앱 안의 선택창이 아래에서 올라온다
      const curRoom = !photo && st.room ? r.rooms.find(x => x.id === st.room) : null;
      h += `<div class="picks${photo ? ' one' : ''}"><button class="pick" id="flPick"><span class="k">지금 계신 층</span><b>${Plan.floorText(f)}${f === S.inc.floor ? '<i class="ftag">발화</i>' : ''}</b><span class="chev">${IC.down}</span></button>`;
      if (!photo) h += `<button class="pick" id="rmPick"><span class="k">계신 곳</span><b class="${curRoom ? '' : 'none'}">${curRoom ? esc(curRoom.name) : '잘 모르겠어요'}</b><span class="chev">${IC.down}</span></button>`;
      h += `</div>`;
      st._rooms = photo ? [] : r.rooms;
      h += `<div class="plan-guide"><b>${photo ? '안내도의 피난 경로 화살표를 따라 가까운 비상계단으로 대피하세요.' : esc(r.text)}</b><small>${Plan.floorText(f)}${f === S.inc.floor ? ', 불이 난 층이에요. 낮은 자세로, 지나온 문은 닫으세요.' : (Plan.floorNum(f) > Plan.floorNum(S.inc.floor) ? ', 불이 난 층보다 위예요. 연기에 주의하세요.' : '')}</small></div>`;
      h += `<div class="zoombox" id="zb"><div class="zin" id="zin">${photo ? `<img src="${photo}" alt="${esc(b.name)} ${Plan.floorText(f)} 피난안내도">` : r.svg}</div><div class="zoomhint"><button data-z="-1">−</button><button data-z="1">+</button></div></div>`;
      h += `<div class="muted" style="font-size:.78rem;margin-top:8px;text-align:center">두 손가락으로 확대할 수 있어요</div><button class="btn line full" id="planFull" style="margin-top:12px">${IC.expand}전체 화면으로 보기</button>`;
      $('#planBody').innerHTML = h; bind(); zoomable($('#zb'), $('#zin'));
      $('#planFull').onclick = () => openPlanFull(photo ? `<img src="${photo}" alt="">` : r.svg, Plan.floorText(f) + ' 피난안내도');
    }
    function bind() {
      document.querySelectorAll('#flSeg button').forEach(x => x.onclick = () => { st.floor = x.dataset.f; st.room = null; save(); draw(); });
      document.querySelectorAll('#rmSeg button').forEach(x => x.onclick = () => { st.room = x.dataset.r || null; save(); draw(); });
      const fp = $('#flPick'); if (fp) fp.onclick = () => pickSheet('지금 계신 층', floors.slice().reverse().map(x => ({ v: x, t: Plan.floorText(x), tag: x === S.inc.floor ? '발화' : '' })), st.floor, v => { st.floor = v; st.room = null; save(); draw(); });
      const rp = $('#rmPick'); if (rp) rp.onclick = () => pickSheet('계신 곳', [{ v: '', t: '잘 모르겠어요' }].concat((st._rooms || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko', { numeric: true })).map(x => ({ v: x.id, t: x.name }))), st.room || '', v => { st.room = v || null; save(); draw(); });
      const on = document.querySelector('#flSeg .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
    function save() { if (S.em) { S.em.floor = st.floor; S.em.room = st.room; renderEm(); } }
    draw();
    return L;
  }
  // 앱 안의 선택창(아래에서 올라오는 목록)
  function pickSheet(title, items, cur, onPick) {
    const host = $('#layer'); const el = document.createElement('div'); el.className = 'psheet';
    el.innerHTML = `<div class="ps-dim"></div><div class="ps-box" role="dialog" aria-label="${esc(title)}"><div class="ps-grab"></div><div class="ps-h"><b>${esc(title)}</b><button class="ps-x" aria-label="닫기">${IC.close}</button></div><div class="ps-list">${items.map((it, i) => `<button class="ps-it${it.v === cur ? ' on' : ''}" data-i="${i}"><span class="tx"><b>${esc(it.t)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>${it.tag ? `<i class="ftag">${esc(it.tag)}</i>` : ''}<span class="ck">${IC.check}</span></button>`).join('')}</div></div>`;
    host.appendChild(el);
    const close = () => { if (el._gone) return; el._gone = true; el.classList.add('out'); setTimeout(() => el.remove(), motionOn() ? 260 : 0); };
    el.querySelector('.ps-dim').onclick = close; el.querySelector('.ps-x').onclick = close;
    el.querySelectorAll('.ps-it').forEach(b => b.onclick = () => { const it = items[+b.dataset.i]; el.querySelectorAll('.ps-it').forEach(x => x.classList.toggle('on', x === b)); setTimeout(() => { close(); if (it.v !== cur) onPick(it.v); }, motionOn() ? 120 : 0); });
    const on = el.querySelector('.ps-it.on'); if (on) { const L = el.querySelector('.ps-list'); L.scrollTop = Math.max(0, on.offsetTop - L.clientHeight / 2 + on.offsetHeight / 2); }
  }
  // 피난안내도 크게 보기: 앱 화면을 꽉 채우고 세로 높이에 맞춰 보여줌(좌우로 밀어 보기)
  function openPlanFull(inner, title) {
    const L = $('#layer'); const el = document.createElement('div'); el.className = 'planfull';
    el.innerHTML = `<div class="lhead"><button class="back" id="pfBack" aria-label="뒤로">${IC.back}</button><div class="t">${esc(title)}</div></div><div class="zoombox full" id="pfBox"><div class="zin" id="pfIn">${inner}</div><div class="zoomhint"><button data-z="-1">−</button><button data-z="1">+</button></div></div><div class="pf-hint">두 손가락으로 확대하고 밀어서 볼 수 있어요</div>`;
    L.appendChild(el); show(el);
    const box = el.querySelector('#pfBox'), zin = el.querySelector('#pfIn');
    const fit = () => { const w = box.clientWidth, h = box.clientHeight; const ar = 1000 / 760; if (w / h < ar) { zin.style.height = h + 'px'; zin.style.width = h * ar + 'px'; } else { zin.style.width = w + 'px'; zin.style.height = w / ar + 'px'; } };
    fit(); zin.style.inset = 'auto'; zin.style.left = '0'; zin.style.top = '0'; zoomable(box, zin);
    el.querySelector('#pfBack').onclick = () => leave(el, () => el.remove());
  }
  function zoomable(box, inner) {
    let s = 1, x = 0, y = 0; const pts = new Map(); let start = null, lastTap = 0;
    const apply = (anim) => { inner.style.transition = anim && motionOn() ? 'transform .2s cubic-bezier(.32,.72,0,1)' : 'none'; inner.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
    const clamp = () => { const w = box.clientWidth, h = box.clientHeight, iw = inner.offsetWidth || w, ih = inner.offsetHeight || h; s = Math.max(1, Math.min(5, s)); x = iw * s <= w ? (w - iw * s) / 2 : Math.min(0, Math.max(w - iw * s, x)); y = ih * s <= h ? (h - ih * s) / 2 : Math.min(0, Math.max(h - ih * s, y)); };
    const zoomAt = (ns, cx, cy, anim) => { x = cx - (cx - x) * ns / s; y = cy - (cy - y) * ns / s; s = ns; clamp(); apply(anim); };
    box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); start = { s, x, y, pts: new Map(pts) };
      const now = Date.now(); if (pts.size === 1 && now - lastTap < 280) { const rc = box.getBoundingClientRect(); zoomAt(s > 1.5 ? 1 : 2.5, e.clientX - rc.left, e.clientY - rc.top, true); } lastTap = now; });
    box.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); const rc = box.getBoundingClientRect();
      const a = [...pts.values()], b = [...start.pts.values()];
      if (a.length >= 2 && b.length >= 2) { const d1 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), d0 = Math.hypot(b[0][0] - b[1][0], b[0][1] - b[1][1]); const cx = (a[0][0] + a[1][0]) / 2 - rc.left, cy = (a[0][1] + a[1][1]) / 2 - rc.top; const c0x = (b[0][0] + b[1][0]) / 2 - rc.left, c0y = (b[0][1] + b[1][1]) / 2 - rc.top; const ns = start.s * d1 / d0; s = ns; x = cx - (c0x - start.x) * ns / start.s; y = cy - (c0y - start.y) * ns / start.s; clamp(); apply(); }
      else if (a.length === 1 && b.length === 1 && (s > 1 || inner.offsetWidth > box.clientWidth + 1 || inner.offsetHeight > box.clientHeight + 1)) { x = start.x + a[0][0] - b[0][0]; y = start.y + a[0][1] - b[0][1]; clamp(); apply(); } });
    const up = e => { pts.delete(e.pointerId); start = { s, x, y, pts: new Map(pts) }; };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    x = (box.clientWidth - (inner.offsetWidth || box.clientWidth)) / 2; clamp(); apply();
    box.querySelectorAll('[data-z]').forEach(bt => { bt.addEventListener('pointerdown', e => e.stopPropagation()); bt.onclick = e => { e.stopPropagation(); zoomAt(s * (bt.dataset.z === '1' ? 1.6 : 1 / 1.6), box.clientWidth / 2, box.clientHeight / 2, true); }; });
  }

  /* ================= 전체 레이어 ================= */
  const layerStack = [];
  let layerHideT = null;
  function openLayer(html, onClose) {
    const el = $('#layer'); if (layerHideT) { clearTimeout(layerHideT); layerHideT = null; el.hidden = true; }
    if (!el.hidden) { layerStack.push({ html: el.innerHTML, onClose: el._onClose, scroll: (el.querySelector('.lbody') || {}).scrollTop, rebind: el._redraw }); layerGhost(el, 'under'); }
    el._redraw = null;
    el.innerHTML = html; el.hidden = false; el.classList.remove('out', 'pop'); el._onClose = onClose; el.style.animation = 'none'; el.offsetHeight; el.style.animation = '';
    el.querySelectorAll('[data-close]').forEach(b => b.onclick = closeLayer);
    return el;
  }
  function closeLayer() {
    const el = $('#layer'); const cb = el._onClose;
    if (layerStack.length) { const p = layerStack.pop(); layerGhost(el, 'over'); el.innerHTML = p.html; el.classList.remove('pop'); el.offsetHeight; if (motionOn()) el.classList.add('pop'); el._onClose = p.onClose; el.querySelectorAll('[data-close]').forEach(b => b.onclick = closeLayer); el._redraw = p.rebind || null; if (p.rebind) p.rebind(); const lb = el.querySelector('.lbody'); if (lb && p.scroll) lb.scrollTop = p.scroll; if (cb) cb(); if (el._rebind) el._rebind(); return; }
    el.classList.remove('pop'); el.style.animation = 'none'; el.offsetHeight; el.style.animation = ''; el.classList.add('out'); layerHideT = setTimeout(() => { layerHideT = null; el.hidden = true; el.classList.remove('out'); el.innerHTML = ''; }, motionOn() ? 480 : 0);
    if (cb) cb();
  }
  // 화면이 쌓이는 느낌: 이전 화면의 복사본을 잠깐 아래(열 때) 또는 위(닫을 때)에 두고 밀어낸다
  function layerGhost(el, where) {
    if (!motionOn()) return;
    const sc = (el.querySelector('.lbody') || {}).scrollTop || 0;
    const g = el.cloneNode(true); g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
    g.classList.remove('pop', 'out'); g.classList.add('ghost', where); g.style.animation = '';
    el.parentNode.insertBefore(g, where === 'under' ? el : el.nextSibling);
    const lb = g.querySelector('.lbody'); if (lb) lb.scrollTop = sc;
    setTimeout(() => g.remove(), 560);
  }
  function replaceLayer(html, onClose) { const el = $('#layer'); el.innerHTML = html; el._onClose = onClose; el.querySelectorAll('[data-close]').forEach(b => b.onclick = closeLayer); return el; }

  /* ================= 회복 지원 ================= */
  const WORRY = [
    { k: 'item', t: '두고 온 물건', ic: IC.box, c: 't-blue' },
    { k: 'body', t: '몸 상태', ic: IC.heart, c: 't-green' },
    { k: 'mind', t: '마음이 힘듦', ic: IC.mind, c: 't-purple' },
    { k: 'comp', t: '보상과 보험', ic: IC.won, c: 't-navy' },
    { k: 'family', t: '함께 있던 가족', ic: IC.family, c: 't-teal' },
    { k: 'shop', t: '매장 영업 피해', ic: IC.store, c: 't-gray' }
  ];
  const DOCS = {
    item: [{ k: 'itemPhoto', t: '두고 온 물건 사진', s: '있다면 올려 주세요. 없어도 괜찮아요.', opt: true }, { k: 'receipt', t: '구입 영수증', s: '고가품만, 선택', opt: true }],
    body: [{ k: 'diag', t: '진단서 또는 진료비 영수증', s: '병원에서 받은 서류' }],
    comp: [{ k: 'id', t: '신분증', s: '앞면 사진' }, { k: 'bank', t: '통장 사본', s: '보상금 받을 계좌' }, { k: 'resident', t: '주민등록초본', s: '정부24에서 발급' }, { k: 'fireCert', t: '화재증명원', s: '관할 소방서 발급, 정부24에서도 신청 가능' }],
    family: [{ k: 'familyCert', t: '가족관계증명서', s: '가족 대신 신청할 때만', opt: true }],
    shop: [{ k: 'bizReg', t: '사업자등록증', s: '매장 피해 신청 시' }, { k: 'stock', t: '재고와 피해 내역', s: '사진이나 목록' }]
  };
  const SIGNS = {
    base: { t: '개인정보 수집 및 이용 동의', b: '지원 신청, 상담, 서류 확인을 위해 이름, 연락처, 사고 정보, 제출 서류를 수집해요. 지원이 끝난 뒤 정해진 기간이 지나면 파기해요.' },
    comp: { t: '손해사정 위임 동의', b: '보상 청구에 필요한 손해액 확인과 서류 정리를 등록된 손해사정법인이 맡도록 동의해요. 청구는 본인 이름으로 이루어져요.' },
    item: { t: '물품 회수와 보관 위임', b: '출입이 허가된 뒤 담당자가 적어 주신 물건을 찾아 사진으로 기록하고 보관하고 전달하도록 맡겨요.' },
    care: { t: '상담 기관 연계 동의', b: '재난심리회복지원센터 등 상담 기관에 연락처와 상황을 전달해 먼저 연락받는 데 동의해요.' }
  };
  const STEPS = ['접수', '상담', '서류 확인', '완료'];
  function saveCases() { if (!LS.set('cases', S.cases)) toast('기기 저장 공간이 부족해요'); }
  // 로그아웃: 로그인된 화면이 오른쪽으로 빠지고, 로그인 전 화면이 아래에서 드러난다
  function careSlideOut() {
    const el = $('#care');
    if (motionOn()) {
      const sc = el.scrollTop;
      const g = el.cloneNode(true); g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
      g.classList.add('care-ghost'); el.parentNode.insertBefore(g, el.nextSibling); g.scrollTop = sc;
      setTimeout(() => g.remove(), 560);
    }
    renderCare(); el.scrollTop = 0;
    if (motionOn()) { el.classList.remove('care-back'); el.offsetHeight; el.classList.add('care-back'); setTimeout(() => el.classList.remove('care-back'), 560); }
  }
  // 보험 안내: 나를 보장하는 보험, 건물이 가입한 보험, 세이프웨이가 하는 일
  function openInsurance() {
    openLayer(`<div class="lhead"><button class="back" data-close>${IC.back}</button><div class="t">보험 안내</div></div><div class="lbody ins">
      <div class="h2">화재 피해는<br>두 가지 보험으로 보장돼요</div>
      <p class="lead">따로 가입하지 않아도 돼요. 어떤 보험을 받을 수 있는지 세이프웨이가 함께 확인해 드려요.</p>
      <div class="ins-card"><span class="ins-k">나를 보장하는 보험</span><b>시민안전보험</b><p>사는 곳의 시, 군, 구가 주민 모두를 자동으로 가입시켜요. 화재로 다치거나 숨진 경우 등을 보장해요.</p><div class="note">${IC.info}<span>보장 항목과 금액은 주소지 지자체마다 달라요.</span></div></div>
      <div class="ins-card"><span class="ins-k">건물이 가입한 보험</span><b>화재 의무 보험</b><p>백화점, 마트 같은 다중이용 건물은 화재로 생긴 이용객의 신체와 재산 피해를 보장하는 보험에 가입돼 있어요. 두고 온 물건이 망가졌다면 이 보험으로 확인해요.</p></div>
      <div class="ins-card"><span class="ins-k">세이프웨이가 하는 일</span><b>안내하고 끝까지 챙겨요</b><p>받을 수 있는 보험을 안내하고, 필요한 서류 준비를 도와요. 손해액 확인은 손해사정법인이 맡고, 보험금 청구는 본인 이름으로 이루어져요. 상담과 안내는 무료예요.</p></div>
      <a class="btn line full ins-link" href="https://www.safekorea.go.kr" target="_blank" rel="noopener">내 지역 보장 내용 확인하기</a>
      <p class="muted ins-foot">국민재난안전포털로 연결돼요.</p></div>`);
  }
  function renderCare() {
    const el = $('#care');
    if (!S.auth) {
      el.innerHTML = `<div class="intro"><div class="phead"><span class="logo" data-logo></span></div>
        <div class="h1">대피 후에도<br>곁에 있을게요</div>
        <p class="lead">두고 온 물건, 몸과 마음, 받을 수 있는 보상까지 한 곳에서 도와드려요.</p>
        <div class="statcard"><div class="cols"><div><div class="n">6가지</div><div class="l">지원 항목</div></div><div><div class="n">5분</div><div class="l">신청 시간</div></div><div><div class="n o">3년</div><div class="l">보상 청구 기한</div></div></div>
        <button class="pl2 ins-go" id="c-ins">${IC.shield}<span>시민안전보험에 자동으로 가입돼 있어요. 상담과 안내는 무료예요.</span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>
        <div class="intro-go"><button class="cta" id="c-auth"><span><b>간편인증으로 시작</b><small>PASS, 카카오, 네이버, 토스</small></span><span class="go">${IC.arrow}</span></button></div></div>`;
      $('#c-auth').onclick = authFlow; $('#c-ins').onclick = openInsurance; fillLogos(); return;
    }
    const act = S.cases.filter(c => c.state !== 'done' && c.state !== 'closed');
    const cur = act[0] || S.cases[0];
    let h = `<div class="phead"><span class="eyebrow">${ymd(Date.now())}</span><span class="avatar">${esc(S.auth.name.slice(-2))}</span></div>
      <div class="h1">안녕하세요,<br>${esc(S.auth.name)}님</div>`;
    if (cur) {
      const si = stepIndex(cur), todo = todoOf(cur);
      h += `<div class="statcard" id="c-cur"><div class="cols"><div><div class="n">${cur.worries.length}</div><div class="l">지원 항목</div></div><div><div class="n">${(cur.docs || []).filter(d => d.done).length}</div><div class="l">낸 서류</div></div><div><div class="n o">${STEPS[si]}</div><div class="l">지금 단계</div></div></div>
        <div class="prog"><i style="width:${(si + 1) / STEPS.length * 100}%"></i></div><div class="pl"><span>${esc(cur.no)}</span><span>${todo ? esc(todo) : '진행 상황 보기'}</span></div></div>`;
      if (todo) h += `<button class="cta" id="c-todo"><span><b>${esc(todo)}</b><small>지금 해 주시면 바로 다음 단계로 넘어가요</small></span><span class="go">${IC.arrow}</span></button>`;
    } else {
      h += `<button class="cta big" id="c-new"><span><b>지원 신청하기</b><small>걱정되는 것만 고르면 돼요</small></span><span class="go">${IC.arrow}</span></button>`;
    }
    h += `<div class="grid2" style="margin-top:10px"><button class="minicard ${S.cases.length ? '' : 'dark off'}" id="c-new2"><div class="n">${IC.pen}</div><b>새로 신청</b><div class="l">다른 걱정이 생겼다면</div></button><button class="minicard dark ${S.cases.length ? '' : 'off'}" id="c-docs"><div class="n">${IC.doc}</div><b>서류 제출</b><div class="l">필요한 서류 올리기</div></button></div>`;
    h += `<div class="sec">내 신청 <span class="muted" style="font-size:.8rem">${S.cases.length}건</span></div>`;
    h += S.cases.length ? S.cases.map((c, i) => `<button class="case" data-i="${i}"><div class="k">${STEPS[stepIndex(c)]}${c.state === 'more' ? '<i class="sep"></i>서류 보완' : ''}${c.state === 'closed' ? '<i class="sep"></i>안내 마침' : ''}</div><div class="t"><span>${esc(c.place)}</span><span>${esc(c.no.slice(-4))}</span></div><div class="s">${esc(c.worries.map(w => WORRY.find(x => x.k === w).t).join(', '))}<i class="sep"></i>${ymd(c.created)}</div></button>`).join('') : `<div class="note">${IC.info}<span>아직 신청한 내역이 없어요.</span></div>`;
    h += `<div class="sec">도움이 되는 곳</div>
      <a class="setrow" href="tel:119" style="text-decoration:none;color:inherit"><span class="ic">${IC.phone}</span><span class="tx"><b>119</b><small>다쳤거나 연기를 마셨다면</small></span></a>
      <button class="setrow" id="c-logout"><span class="ic">${IC.exit}</span><span class="tx"><b>로그아웃</b><small>${esc(S.auth.method)}로 인증됨</small></span></button>`;
    el.innerHTML = h;
    const nw = () => applyFlow(); if ($('#c-new')) $('#c-new').onclick = nw; $('#c-new2').onclick = () => { if (S.cases.length) nw(); else toast('위의 지원 신청하기로 먼저 시작해 주세요', { bottom: true }); };
    $('#c-docs').onclick = () => { if (cur) docsLayer(cur); else toast('지원을 먼저 신청해 주세요', { bottom: true }); };
    if ($('#c-cur')) $('#c-cur').onclick = () => statusLayer(cur);
    if ($('#c-todo')) $('#c-todo').onclick = () => doTodo(cur);
    document.querySelectorAll('#care .case').forEach(b => b.onclick = () => statusLayer(S.cases[+b.dataset.i]));
    $('#c-logout').onclick = () => { S.auth = null; LS.del('auth'); careSlideOut(); };
  }
  function stepIndex(c) { return { recv: 0, consult: 1, docs: 2, more: 2, done: 3, closed: 3 }[c.state] || 0; }
  function todoOf(c) {
    if (c.state === 'done' || c.state === 'closed') return null;
    const sg = (c.signs || []).find(s => !s.done); if (sg) return sg.t + ' 서명';
    const d = (c.docs || []).find(d => !d.done && !d.opt); if (d) return d.t + ' 올리기';
    if (c.state === 'more' && c.more) return c.more.doc + ' 다시 올리기';
    if (c.method === 'visit' && !c.visitAt) return '방문 날짜 고르기';
    return null;
  }
  function doTodo(c) { const sg = (c.signs || []).find(s => !s.done); if (sg) return signLayer(c, sg); docsLayer(c); }

  const PROV = {
    PASS: { sub: '통신사 PASS 앱', app: 'PASS 앱', cls: 'p-pass', mark: 'PASS', title: 'PASS로 본인확인', push: '[PASS] 세이프웨이 본인확인 요청이 왔어요. 눌러서 확인해 주세요.' },
    카카오: { sub: '카카오톡 인증서', app: '카카오톡', cls: 'p-kakao', mark: 'kakao', title: '카카오 인증서로<br>본인확인', push: '[카카오 인증서] 세이프웨이에서 본인확인을 요청했어요.' },
    네이버: { sub: '네이버 인증서', app: '네이버 앱', cls: 'p-naver', mark: 'NAVER', title: '네이버 인증서로<br>본인확인', push: '[네이버 인증서] 세이프웨이 본인확인 요청이 도착했어요.' },
    토스: { sub: '토스 인증서', app: '토스 앱', cls: 'p-toss', mark: 'toss', title: '토스 인증서로<br>본인확인할게요', push: '[토스] 세이프웨이 본인확인 요청. 확인을 눌러 주세요.' }
  };
  function authFlow() {
    const st = { method: null };
    openLayer(`<div class="lhead"><button class="back" id="auBack">${IC.back}</button><div class="t">본인인증</div></div><div class="lbody"><div id="au"></div></div><div class="lfoot"><button class="btn dark full" id="auNext" disabled>다음</button></div>`);
    let step = 0;
    $('#auBack').onclick = () => { if (step === 0) closeLayer(); else { stepAnim($('#au'), -1); step = 0; pick(); } };
    const nx = () => $('#auNext');
    const pick = () => {
      $('#layer .lfoot').className = 'lfoot'; nx().className = 'btn dark full'; nx().textContent = '다음'; nx().disabled = !st.method;
      $('#au').innerHTML = `<div class="h2">어떤 방법으로<br>인증할까요?</div><p class="lead">회원가입 없이 이미 쓰는 인증으로 확인해요.</p>
        ${Object.entries(PROV).map(([k, p]) => `<button class="opt ${st.method === k ? 'on' : ''}" data-m="${k}"><span class="ic pm ${p.cls}"><b>${p.mark}</b></span><span><b>${k}</b><small>${p.sub}</small></span></button>`).join('')}`;
      document.querySelectorAll('#au .opt').forEach(b => b.onclick = () => { st.method = b.dataset.m; document.querySelectorAll('#au .opt').forEach(x => x.classList.toggle('on', x === b)); nx().disabled = false; });
      nx().onclick = form;
    };
    // 간편인증은 실제로도 아이디·비밀번호 대신 이름·생년월일·휴대폰을 넣고 그 앱에서 확인 버튼을 누르는 방식
    const form = () => {
      const p = PROV[st.method]; stepAnim($('#au'), 1); step = 1;
      $('#au').innerHTML = `<div class="prov ${p.cls}"><div class="pv-mark">${p.mark}</div><div class="h2">${p.title}</div><p class="lead">입력한 정보로 ${p.app}에 인증 요청을 보내요.</p>
        <div class="field"><label>이름</label><input class="inp" id="auName" autocomplete="name"></div>
        <div class="field"><label>생년월일 8자리</label><input class="inp" id="auBirth" inputmode="numeric" maxlength="8" placeholder="19990101"></div>
        <div class="field"><label>휴대폰 번호</label><input class="inp" id="auTel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000"></div>
        <label class="pv-agree"><input type="checkbox" id="auOk"><span>본인확인을 위한 개인정보 이용에 동의해요</span></label></div>`;
      $('#layer .lfoot').className = 'lfoot ' + p.cls; nx().className = 'btn full pv-btn'; nx().textContent = '인증 요청';
      const chk = () => { nx().disabled = !($('#auName').value.trim().length > 1 && $('#auBirth').value.length === 8 && $('#auTel').value.replace(/\D/g, '').length >= 10 && $('#auOk').checked); };
      ['auName', 'auBirth', 'auTel', 'auOk'].forEach(i => { $('#' + i).oninput = chk; $('#' + i).onchange = chk; }); chk();
      nx().onclick = async () => {
        const name = $('#auName').value.trim(), tel = $('#auTel').value; stepAnim($('#au'), 1); step = 2;
        $('#au').innerHTML = `<div class="prov ${p.cls} pv-wait"><div class="pv-mark">${p.mark}</div><div class="loading-dot"><i></i></div><div class="h2">${p.app}에서<br>인증을 마쳐 주세요</div><p class="lead">휴대폰으로 온 알림을 눌러 확인하면 돼요.</p><div class="pv-push"><b>${p.app}</b><span>${p.push}</span></div></div>`;
        nx().disabled = true; nx().textContent = '인증 확인 중';
        await wait(2200); if (step !== 2) return;
        S.auth = { name, tel, method: st.method, at: Date.now() }; LS.set('auth', S.auth);
        closeLayer(); renderCare(); toast(name + '님, 인증됐어요');
      };
    };
    pick();
  }
  // 단계가 넘어갈 때도 화면이 쌓이듯: 앞으로는 새 단계가 오른쪽에서 덮고, 뒤로는 지금 단계가 오른쪽으로 빠짐
  // 단계 넘김도 설정 → 시연 설정과 같은 방식: 화면 전체가 앞 화면 위로 쌓이고, 뒤로 가면 같은 방식으로 빠진다
  function stepAnim(_el, dir) {
    if (!motionOn()) return;
    const el = $('#layer'); if (!el || el.hidden) return;
    layerGhost(el, dir > 0 ? 'under' : 'over');
    el.classList.remove('pop'); el.style.animation = 'none'; el.offsetHeight; el.style.animation = '';
    if (dir < 0) el.classList.add('pop');
  }
  function applyFlow() {
    if (!S.auth) { authFlow(); return; }
    const st = { step: 0, worries: [], items: '', method: null, docs: [], signs: [] };
    const N = 5;
    openLayer(`<div class="lhead"><button class="back" id="apBack">${IC.back}</button><div class="t">지원 신청</div></div><div class="lbody"><div class="steps-dots" id="apDots"></div><div id="ap"></div></div><div class="lfoot"><button class="btn dark full" id="apNext">다음</button></div>`);
    $('#apBack').onclick = () => { if (st.step === 0) closeLayer(); else { stepAnim($('#ap'), -1); st.step--; draw(); } };
    function draw() {
      $('#apDots').innerHTML = Array.from({ length: N }, (_, i) => `<i class="${i <= st.step ? 'on' : ''}"></i>`).join('');
      const nx = $('#apNext'); nx.disabled = false; nx.textContent = '다음';
      if (st.step === 0) {
        $('#ap').innerHTML = `<div class="h2">무엇이 걱정되나요?</div><p class="lead">여러 개 골라도 돼요.</p><div class="tiles">${WORRY.map(w => `<button class="tile ${w.c} ${st.worries.includes(w.k) ? 'on' : ''}" data-k="${w.k}"><span class="ck">${IC.check}</span><span class="ti">${w.ic}</span><span class="tt">${w.t}</span></button>`).join('')}</div>
          <div id="itemBox" ${st.worries.includes('item') ? '' : 'hidden'}><div class="field" style="margin-top:14px"><label>두고 온 물건과 위치</label><textarea class="inp" id="apItems" rows="3" placeholder="예: 7층 매표소 앞 검정 백팩, 노트북">${esc(st.items)}</textarea></div></div><div id="compBox" ${st.worries.includes('comp') ? '' : 'hidden'}><button class="note ins-mini" id="apIns">${IC.info}<span>시민안전보험과 건물 보험 둘 다 확인해 드려요. <u>보험 안내 보기</u></span></button></div>`;
        document.querySelectorAll('#ap .tile').forEach(b => b.onclick = () => { const k = b.dataset.k; st.worries = st.worries.includes(k) ? st.worries.filter(x => x !== k) : st.worries.concat(k); b.classList.toggle('on'); $('#itemBox').hidden = !st.worries.includes('item'); $('#compBox').hidden = !st.worries.includes('comp'); nx.disabled = !st.worries.length; });
        $('#apIns').onclick = openInsurance;
        $('#apItems').oninput = e => st.items = e.target.value;
        nx.disabled = !st.worries.length;
      } else if (st.step === 1) {
        $('#ap').innerHTML = `<div class="h2">어떻게 상담받을까요?</div><p class="lead">회복 매니저 한 명이 끝까지 맡아요. 안내와 연결은 무료예요.</p>
          ${[['app', IC.chat, '앱으로 진행', '서류 제출과 서명까지 앱에서 해요'], ['call', IC.phone, '전화 상담', '회복 매니저가 먼저 전화드려요'], ['visit', IC.visit, '방문 접수', '창구에서 직접 도와드려요']].map(([k, ic, t, s]) => `<button class="opt ${st.method === k ? 'on' : ''}" data-m="${k}"><span class="ic">${ic}</span><span><b>${t}</b><small>${s}</small></span></button>`).join('')}
          <div class="note" style="margin-top:8px">${IC.info}<span>회수와 복원, 심화 상담, 손해사정 같은 전문 업무는 협력 기관 요금이 있을 수 있어요. 건물이 회복 지원에 가입돼 있으면 추가 비용이 없어요.</span></div>`;
        document.querySelectorAll('#ap .opt').forEach(b => b.onclick = () => { st.method = b.dataset.m; document.querySelectorAll('#ap .opt').forEach(x => x.classList.toggle('on', x === b)); nx.disabled = false; });
        nx.disabled = !st.method;
      } else if (st.step === 2) {
        const list = [].concat(...st.worries.map(w => DOCS[w] || []));
        list.forEach(d => { if (!st.docs.find(x => x.k === d.k)) st.docs.push(Object.assign({ done: false, thumbs: [] }, d)); });
        st.docs = st.docs.filter(d => list.find(x => x.k === d.k));
        $('#ap').innerHTML = `<div class="h2">미리 낼 서류가 있나요?</div><p class="lead">지금 없으면 나중에 내도 돼요. 상담 후 더 필요한 서류는 따로 알려드려요.</p><div id="docList"></div>${!st.docs.length ? `<div class="note">${IC.info}<span>고른 항목은 따로 낼 서류가 없어요. 상담에서 바로 도와드려요.</span></div>` : ''}`;
        renderDocList($('#docList'), st.docs, () => { });
        nx.textContent = st.docs.some(d => !d.done && !d.opt) ? '나중에 낼게요' : '다음';
      } else if (st.step === 3) {
        const need = ['base'].concat(st.worries.includes('comp') ? ['comp'] : [], st.worries.includes('item') ? ['item'] : [], (st.worries.includes('mind') || st.worries.includes('body')) ? ['care'] : []);
        need.forEach(k => { if (!st.signs.find(s => s.k === k)) st.signs.push({ k, t: SIGNS[k].t, done: false }); });
        st.signs = st.signs.filter(s => need.includes(s.k));
        $('#ap').innerHTML = `<div class="h2">동의서에<br>서명해 주세요</div><p class="lead">${st.method === 'visit' ? '방문하실 때 창구에서 서명해도 돼요.' : '손가락으로 이름을 써 주세요.'}</p>
          ${st.signs.map(s => `<div class="consent"><b>${SIGNS[s.k].t}${s.done ? '<span class="tag safe"><i></i>서명함</span>' : ''}</b>${SIGNS[s.k].b}</div>`).join('')}
          <div class="sigpad" id="sig"><canvas></canvas><div class="ph">여기에 서명</div></div>
          <div style="display:flex;justify-content:flex-end;margin-top:6px"><button class="link" id="sigClear">다시 쓰기</button></div>`;
        const pad = sigPad($('#sig'), () => { nx.disabled = false; nx.textContent = '서명하고 다음'; });
        $('#sigClear').onclick = () => { pad.clear(); nx.disabled = st.method !== 'visit'; nx.textContent = st.method === 'visit' ? '방문해서 서명할게요' : '서명하고 다음'; };
        nx.disabled = st.method !== 'visit' && !st.signs.every(s => s.done); nx.textContent = st.method === 'visit' ? '방문해서 서명할게요' : '서명하고 다음';
        st._pad = pad;
      } else if (st.step === 4) {
        const inc = S.inc || { b: { name: '최근 화재 건물' }, started: Date.now() };
        $('#ap').innerHTML = `<div class="h2">이대로 신청할게요</div><p class="lead">접수되면 회복 매니저가 배정되고 진행 상황을 알려드려요.</p>
          <div class="summary"><div class="kv"><span>사고</span><b>${esc(inc.b.name)} 화재</b></div><div class="kv"><span>지원 항목</span><b>${esc(st.worries.map(w => WORRY.find(x => x.k === w).t).join(', '))}</b></div><div class="kv"><span>상담 방법</span><b>${{ app: '앱으로 진행', call: '전화 상담', visit: '방문 접수' }[st.method]}</b></div><div class="kv"><span>낸 서류</span><b>${st.docs.filter(d => d.done).length}건</b></div><div class="kv"><span>서명</span><b>${st.signs.filter(s => s.done).length}/${st.signs.length}</b></div><div class="kv"><span>연락처</span><b>${esc(S.auth.tel)}</b></div></div>`;
        nx.textContent = '신청하기';
      }
    }
    $('#apNext').onclick = () => {
      if (st.step === 3 && st._pad && st._pad.has()) { st.signs.forEach(s => s.done = true); st.sig = st._pad.data(); }
      if (st.step < N - 1) { stepAnim($('#ap'), 1); st.step++; draw(); $('#layer .lbody').scrollTop = 0; return; }
      const inc = S.inc || { b: { name: '최근 화재 건물' }, id: 'none', started: Date.now() };
      const c = { no: 'SW-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + String(hashStr(Date.now() + '') % 10000).padStart(4, '0'), created: Date.now(), place: inc.b.short || inc.b.name, incId: inc.id, fireAt: inc.started, worries: st.worries, items: st.items, method: st.method, docs: st.docs, signs: st.signs, state: 'recv', log: [{ s: 'recv', t: Date.now() }], manager: '김서연 매니저' };
      S.cases.unshift(c); saveCases(); closeLayer(); renderCare(); statusLayer(c);
    };
    draw();
  }
  function compressImg(file, max, q) {
    return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/jpeg', q || .7)); }; im.onerror = rej; im.src = fr.result; }; fr.onerror = rej; fr.readAsDataURL(file); });
  }
  function renderDocList(box, docs, onChange) {
    box.innerHTML = docs.map((d, i) => `<div class="doc ${d.done ? 'done' : ''}"><span class="th">${d.thumbs && d.thumbs[0] ? `<img src="${d.thumbs[0]}" alt="">` : IC.doc}</span><span class="tx"><b>${esc(d.t)}${d.opt ? ' <span class="muted" style="font-weight:500;font-size:.75rem">선택</span>' : ''}</b><small>${d.done ? (d.thumbs.length + '장 올림') : esc(d.s)}</small></span><span class="act"><label>${d.done ? '추가' : '사진 첨부'}<input type="file" accept="image/*,application/pdf" capture="environment" data-i="${i}" multiple></label></span></div>`).join('');
    box.querySelectorAll('input[type=file]').forEach(inp => inp.onchange = async e => {
      const d = docs[+inp.dataset.i]; const files = [...e.target.files];
      for (const f of files) { try { if (f.type.indexOf('image') === 0) d.thumbs.push(await compressImg(f, 260, .6)); else d.thumbs.push(''); } catch (er) { } }
      d.done = d.thumbs.length > 0 || files.length > 0; renderDocList(box, docs, onChange); onChange(d); toast(d.t + ' 올렸어요');
    });
  }
  function sigPad(wrap, onDraw) {
    const cv = wrap.querySelector('canvas'), ph = wrap.querySelector('.ph'); const dpr = window.devicePixelRatio || 1;
    const fit = () => { cv.width = wrap.clientWidth * dpr; cv.height = wrap.clientHeight * dpr; }; fit();
    const x = cv.getContext('2d'); x.lineWidth = 2.6 * dpr; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = getComputedStyle(document.body).color;
    let drawing = false, has = false, last = null;
    const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr]; };
    cv.addEventListener('pointerdown', e => { drawing = true; last = pt(e); cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!drawing) return; const p = pt(e); x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p; if (!has) { has = true; ph.hidden = true; onDraw && onDraw(); } });
    const end = () => { drawing = false; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    return { has: () => has, clear: () => { x.clearRect(0, 0, cv.width, cv.height); has = false; ph.hidden = false; }, data: () => cv.toDataURL('image/png') };
  }
  function signLayer(c, sg) {
    openLayer(`<div class="lhead"><button class="back" data-close>${IC.back}</button><div class="t">전자서명</div></div><div class="lbody"><div class="h2">${esc(sg.t)}</div><div class="consent">${esc(SIGNS[sg.k].b)}</div><div class="sigpad" id="sig2"><canvas></canvas><div class="ph">여기에 서명</div></div></div><div class="lfoot"><button class="btn dark full" id="sgOk" disabled>서명 완료</button></div>`, () => renderCare());
    sigPad($('#sig2'), () => $('#sgOk').disabled = false);
    $('#sgOk').onclick = () => { sg.done = true; saveCases(); toast('서명했어요'); closeLayer(); };
  }
  function docsLayer(c) {
    const extra = c.state === 'more' && c.more ? [{ k: 'more', t: c.more.doc, s: c.more.why, done: false, thumbs: [] }] : [];
    if (extra.length && !c.docs.find(d => d.k === 'more')) c.docs.push(extra[0]);
    openLayer(`<div class="lhead"><button class="back" data-close>${IC.back}</button><div class="t">서류 제출</div></div><div class="lbody"><div class="h2">필요한 서류</div><p class="lead">사진으로 찍거나 파일로 올려 주세요. 원본 확인이 필요한 서류는 방문 때 가져와 주세요.</p><div id="dl2"></div>${(c.signs || []).filter(s => !s.done).map(s => `<button class="setrow" data-sg="${s.k}"><span class="ic">${IC.pen}</span><span class="tx"><b>${esc(s.t)}</b><small>서명이 필요해요</small></span></button>`).join('')}</div>`, () => renderCare());
    renderDocList($('#dl2'), c.docs, d => { if (d.k === 'more' && d.done && c.state === 'more') { c.state = 'docs'; c.log.push({ s: 'docs', t: Date.now() }); } saveCases(); });
    document.querySelectorAll('#layer [data-sg]').forEach(b => b.onclick = () => signLayer(c, c.signs.find(s => s.k === b.dataset.sg)));
  }
  function statusLayer(c) {
    const si = stepIndex(c);
    const T = { recv: ['접수됐어요', IC.check, 'var(--ok)'], consult: ['상담을 시작했어요', IC.chat, 'var(--ok)'], docs: ['서류를 확인하고 있어요', IC.doc, 'var(--ok)'], more: ['서류를 조금 더 받아야 해요', IC.pen, 'var(--warn)'], done: ['지원이 완료됐어요', IC.shield, 'var(--ok)'], closed: ['상담으로 안내를 마쳤어요', IC.check, 'var(--ok)'] }[c.state];
    const when = s => { const l = (c.log || []).find(x => x.s === s); return l ? ymd(l.t) + '<br>' + hhmm(l.t) : ''; };
    const keys = ['recv', 'consult', c.state === 'more' ? 'more' : 'docs', c.state === 'closed' ? 'closed' : 'done'];
    const labels = ['접수', '상담', c.state === 'more' ? '서류 보완' : '서류 확인', c.state === 'closed' ? '안내 마침' : '완료'];
    const thumbs = [].concat(...(c.docs || []).map(d => d.thumbs || [])).filter(Boolean);
    const ndoc = (c.docs || []).reduce((a, d) => a + (d.thumbs ? d.thumbs.length : 0), 0);
    let h = `<div class="status-hero"><div class="ico" style="color:${T[2]}">${T[1]}</div><h2>${T[0]}</h2></div>
      <div class="stepper"><span class="fillline" style="width:${76 * si / 3}%"></span>${labels.map((l, i) => { const skip = c.state === 'closed' && i === 2 && !when('docs'); return `<div class="st ${skip ? 'skip' : i < si ? 'done' : ''} ${i === si ? 'cur' : ''} ${i === si && c.state === 'more' ? 'warn' : ''}"><i></i><b>${l}</b><small>${skip ? '해당 없음' : when(keys[i])}</small></div>`; }).join('')}</div>`;
    if (c.state === 'more' && c.more) h += `<div class="alertbox">${IC.alert}<span><b>${esc(c.more.doc)}</b><br>${esc(c.more.why)}</span></div>`;
    if (c.state === 'closed') h += `<div class="alertbox info">${IC.info}<span>상담에서 안내를 마쳤어요. 다른 지원이 필요하면 언제든 새로 신청해 주세요.</span></div>`;
    if (c.method === 'visit' || c.needVisit) h += `<div class="alertbox info">${IC.visit}<span>${c.visitAt ? '<b>' + esc(c.visitAt) + '</b> 방문 예약됐어요. 신분증과 원본 서류를 가져와 주세요.' : '원본 확인과 서명을 위해 <b>회복지원 창구 방문</b>이 필요해요. 아래에서 날짜를 골라 주세요.'}</span></div>`;
    const todo = todoOf(c);
    h += `<div class="summary"><div class="d">${ymd(c.created)}</div>
      <div class="kv"><span>접수번호</span><b>${esc(c.no)}</b></div><div class="kv"><span>사고</span><b>${esc(c.place)} 화재</b></div><div class="kv"><span>지원 항목</span><b>${esc(c.worries.map(w => WORRY.find(x => x.k === w).t).join(', '))}</b></div><div class="kv"><span>담당</span><b>${esc(c.manager)}</b></div><div class="kv"><span>상담 방법</span><b>${{ app: '앱으로 진행', call: '전화 상담', visit: '방문 접수' }[c.method]}</b></div><div class="kv"><span>증빙 서류</span><b>${ndoc}장</b></div>
      ${thumbs.length ? `<div class="thumbs">${thumbs.map(t => `<img src="${t}" alt="">`).join('')}</div>` : ''}
      <div class="btnrow" style="margin-top:12px">${c.state === 'done' || c.state === 'closed' ? `<button class="btn light" id="stNew">추가 신청</button><a class="btn line" href="tel:1588-0000" id="stAsk">매니저 문의</a>` : `<button class="btn dark" id="stTodo">${todo ? esc(todo.length > 12 ? '이어서 진행하기' : todo) : '서류 추가'}</button><button class="btn light" id="stAsk2">${IC.phone}문의</button>`}</div></div>`;
    if ((c.method === 'visit' || c.needVisit) && !c.visitAt && c.state !== 'done' && c.state !== 'closed') {
      const days = [1, 2, 3].map(k => { const d = new Date(Date.now() + k * 864e5); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]; });
      h += `<div class="sec" id="visitSec">방문 날짜</div><div class="seg">${days.map(d => ['10:00', '14:00'].map(t => `<button data-v="${d} ${t}">${d} ${t}</button>`).join('')).join('')}</div>`;
    }
    openLayer(`<div class="lhead"><button class="back" data-close>${IC.back}</button><div class="t">진행 상황</div></div><div class="lbody">${h}</div>`, () => renderCare());
    const go = $('#stTodo'); if (go) go.onclick = () => { if (todo && todo.indexOf('서명') >= 0) signLayer(c, c.signs.find(s => !s.done)); else if (todo && todo.indexOf('방문') === 0) { const v = $('#visitSec'); if (v) v.scrollIntoView({ behavior: motionOn() ? 'smooth' : 'auto', block: 'start' }); } else docsLayer(c); };
    const a2 = $('#stAsk2'); if (a2) a2.onclick = () => toast(c.manager + '가 곧 연락드려요');
    const nw = $('#stNew'); if (nw) nw.onclick = () => { closeLayer(); applyFlow(); };
    document.querySelectorAll('#layer .seg [data-v]').forEach(b => b.onclick = () => { c.visitAt = b.dataset.v; saveCases(); toast(c.visitAt + ' 방문 예약됐어요'); replaceLayer($('#layer').innerHTML); closeLayer(); statusLayer(c); });
  }
  function advanceCase(kind) {
    const c = S.cases.find(x => x.state !== 'done' && x.state !== 'closed'); if (!c) { toast(S.cases.length ? '진행 중인 신청이 없어요' : '신청 내역이 없어요'); return; } // 위에서부터 끝나지 않은 신청을 하나씩
    if (kind === 'next') { const order = ['recv', 'consult', 'docs', 'done']; const i = order.indexOf(c.state === 'more' ? 'docs' : c.state); if (i < 0 || i >= 3) return; c.state = order[i + 1]; }
    else if (kind === 'more') { c.state = 'more'; c.more = { doc: '진료비 계산서', why: '카드 영수증은 받을 수 없어요. 병원에서 받은 진료비 계산서 사진이 필요해요.' }; }
    else if (kind === 'visit') { c.needVisit = true; }
    else if (kind === 'closed') { c.state = 'closed'; }
    c.log.push({ s: c.state, t: Date.now() }); saveCases(); renderCare(); toast('진행 상황이 바뀌었어요');
  }
  function showCareCard() {
    if (S.em || !S.inc) return;
    const out = S.inc.status === 'out';
    openSheet('care', `<span class="tag safe"><i></i>${out ? hhmm(S.inc.updated) + ' 진화 완료' : '대피 완료'}</span><h4 style="margin-top:.6rem;font-size:1.35rem">${out ? '화재가 꺼졌어요' : '이제 회복을 챙길 차례예요'}</h4><p class="muted" style="margin:.2rem 0 1rem;font-size:.92rem;line-height:1.5">${out ? '두고 온 물건, 몸과 마음, 받을 수 있는 보상까지 회복 지원에서 함께 챙겨 드려요.' : '두고 온 물건, 몸과 마음, 보상까지 지금 미리 신청해 둘 수 있어요. 화재가 꺼지면 바로 진행돼요.'}</p><div class="btnrow"><button class="btn light" id="cc-later">나중에</button><button class="btn dark" id="cc-go">회복 지원 받기</button></div>`);
    $('#cc-later').onclick = closeSheet; $('#cc-go').onclick = () => { closeSheet(); setTab('care'); };
  }

  /* ================= 설정 ================= */
  $('#btnSettings').onclick = openSettings;
  function openSettings() {
    openLayer(`<div class="lhead"><button class="back" data-close>${IC.back}</button><div class="t">설정</div></div><div class="lbody" id="setBody"></div>`);
    const draw = () => {
      const seg = (k, opts) => `<div class="segc" data-k="${k}">${opts.map(([v, t]) => `<button data-v="${v}" class="${S.set[k] === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
      $('#setBody').innerHTML = `<div class="h2" style="margin-bottom:1rem">설정</div>
        <div class="setgroup"><div class="lbl">화면</div>${seg('theme', [['system', '시스템'], ['light', '라이트'], ['dark', '다크']])}</div>
        <div class="setgroup"><div class="lbl">애니메이션</div>${seg('motion', [['system', '시스템'], ['on', '켜기'], ['off', '끄기']])}</div>
        <div class="setgroup"><div class="lbl">글자 크기</div><div class="fsprev"><b>글자가 이 크기로 표시돼요.</b><span>엘리베이터 대신 계단으로 대피하세요.</span></div>${seg('fs', [['xs', '더 작게'], ['s', '작게'], ['m', '보통'], ['l', '크게'], ['xl', '더 크게']])}<div class="lbl" style="margin:16px 0 0">시스템 설정 따르기 <button class="switch ${S.set.fs === 'system' ? 'on' : ''}" id="fsSys"></button></div></div>
        <div class="setgroup"><div class="lbl">음성 안내 <button class="switch ${S.set.voice ? 'on' : ''}" id="vcSw"></button></div><div class="muted" style="font-size:.85rem">길 안내 중 갈림길과 안전 구역 진입을 소리로 알려드려요.</div></div>
        <button class="setrow" id="locInfo"><span class="ic">${IC.pin}</span><span class="tx"><b>위치 권한</b><small>${geoError === 'denied' ? '허용되지 않음<i class="sep"></i>브라우저 설정에서 허용해 주세요' : (S.pos ? '사용 중<i class="sep"></i>정확도 약 ' + Math.round(S.pos.acc) + 'm' : '아직 확인 전')}</small></span></button>
        ${S.cases[0] ? `<button class="setrow" id="myCase"><span class="ic">${IC.doc}</span><span class="tx"><b>내 접수번호</b><small>${esc(S.cases[0].no)}</small></span></button>` : ''}
        <button class="setrow" id="devRow"><span class="ic">${IC.code}</span><span class="tx"><b>개발자 모드</b><small>${S.set.dev ? '켜짐' : '꺼짐'}</small></span><span class="switch ${S.set.dev ? 'on' : ''}"></span></button>
        ${S.set.dev ? `<button class="btn dark full" id="devOpen" style="margin-top:4px">시연 설정</button>` : ''}
        <div class="ver">${CONFIG.name} 1.9.20</div>`;
      document.querySelectorAll('#setBody .segc').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => segSlide(sg, b, () => { S.set[sg.dataset.k] = b.dataset.v; saveSet(); applyLook(); draw(); })));
      const flip = (el, fn) => { el.classList.toggle('on'); setTimeout(fn, motionOn() ? 240 : 0); };
      $('#fsSys').onclick = e => flip(e.currentTarget, () => { S.set.fs = S.set.fs === 'system' ? 'm' : 'system'; saveSet(); applyLook(); draw(); });
      $('#vcSw').onclick = e => flip(e.currentTarget, () => { S.set.voice = !S.set.voice; saveSet(); renderVoiceBtn(); draw(); });
      $('#locInfo').onclick = () => { startGeo(); toast('위치를 다시 확인할게요'); };
      if ($('#myCase')) $('#myCase').onclick = () => { closeLayer(); setTab('care'); statusLayer(S.cases[0]); };
      $('#devRow').onclick = () => {
        if (!S.set.dev) { flip($('#devRow .switch'), () => { S.set.dev = true; saveSet(); draw(); }); return; }
        modal(`<h3>개발자 모드를 끌까요?</h3><p>시연하며 쌓인 화재 상황, 인증, 회복 지원 신청 기록이 모두 지워져요. 화면 설정은 그대로예요.</p><div class="btns"><button class="btn light" id="m-no">취소</button><button class="btn dark" id="m-yes">끄고 지우기</button></div>`);
        $('#m-no').onclick = closeModal; $('#m-yes').onclick = () => { closeModal(); resetDemo(); };
      };
      if ($('#devOpen')) $('#devOpen').onclick = openDev;
    };
    draw(); $('#layer')._redraw = draw;
  }

  /* ================= 개발자 모드 · 시연 설정 ================= */
  function openDev() {
    openLayer(`<div class="lhead"><button class="back" data-close>${IC.back}</button><div class="t">시연 설정</div></div><div class="lbody" id="devBody"></div>`);
    let finding = false;
    const draw = () => {
      // 다시 그려도 세로·가로 스크롤 위치는 그대로
      const body = $('#devBody'); if (!body) return; const keepTop = body.scrollTop; const keepX = [...body.querySelectorAll('.seg,.segc')].map(e => e.scrollLeft);
      const seg = (k, opts) => `<div class="segc" data-k="${k}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(S.set[k]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
      S.set.side = S.set.side || '동쪽'; S.set.fireAt = S.set.fireAt || 'here';
      const inc = S.inc; const live = inc && inc.status !== 'out';
      const auto = S.set.loc === 'sim', pick = S.set.fireAt === 'pick';
      const tb = live ? inc.b : (pick ? presetBuilding(S.set.preset) : (S.set.hereB || null));
      const floors = tb ? Plan.floorsOf(tb).slice().reverse() : []; // 시연 설정은 아래층부터
      const curFloor = live ? inc.floor : (floors.indexOf(S.set.ffloor) >= 0 ? S.set.ffloor : (tb ? pickFloor(tb) : null));
      const lbl = (t, extra) => `<div class="lbl" style="margin-top:16px">${t}${extra || ''}</div>`;
      const prevCx = {}; if (motionOn()) body.querySelectorAll('.cx').forEach(w => { prevCx[w.dataset.cx] = { h: w.offsetHeight, html: w.innerHTML }; });
      const cx = (k, on, html) => `<div class="cx" data-cx="${k}">${on ? html : ''}</div>`;
      body.innerHTML = `
        <div class="setgroup"><div class="lbl">내 위치</div>${seg('loc', [['device', 'GPS 사용'], ['sim', '자동 이동']])}
          <div class="muted dv-note">${auto ? '대피 길 안내를 시작하면 경로를 따라 저절로 걸어가요.' : '휴대폰을 들고 직접 걸으면 그 위치대로 안내해요.'}</div>
          ${cx('speed', auto, lbl('이동 속도') + seg('speed', [[1, '1배'], [3, '3배'], [6, '6배']]))}
        </div>
        <div class="setgroup"><div class="lbl">화재 <small>${live ? '진행 중<i class="sep"></i>' + esc(inc.b.short || inc.b.name) + ' ' + esc(fireWhere(inc)) : (inc ? '진화 완료' : '')}</small></div>
          ${seg('fireAt', [['here', '지금 있는 건물'], ['pick', '지정 건물']])}
          ${cx('preset', pick, lbl('건물') + seg('preset', PRESETS.map((q, i) => [i, q.short])))}
          ${cx('find', !pick, `
            <button class="btn danger full dv-find" id="dvFind" ${finding ? 'disabled' : ''}>${IC.pin}${finding ? '건물을 찾고 있어요' : (S.set.hereB ? '다시 찾기' : '지금 있는 건물 찾기')}</button>
            ${S.set.hereB ? `<div class="dv-found">${IC.check}<span><b>${esc(S.set.hereB.name)}</b><small>${esc(S.set.hereB.addr || '')}${S.set.hereB.levels ? (S.set.hereB.addr ? '<i class="sep"></i>' : '') + '지상 ' + S.set.hereB.levels + '층' : ''}</small></span></div>` : `<div class="muted dv-note">GPS로 지금 서 있는 건물을 찾아요. 다른 건물로 옮기면 다시 눌러 주세요.</div>`}`)}
          ${cx('start', auto && tb, lbl('시작 위치') + seg('start', [['inside', '건물 안'], ['danger', '위험 구역'], ['safe', '안전 구역']]))}
          ${cx('floor', !!tb, lbl('발화 층') + `<div class="seg">${floors.map(f => `<button data-ff="${f}" class="${curFloor === f ? 'on' : ''}">${Plan.floorKo(f)}</button>`).join('')}</div>` + seg('side', [['서쪽', '서쪽'], ['동쪽', '동쪽']]))}
          <div class="muted dv-note">지도에서 건물을 길게 눌러도 그 건물에 바로 발령할 수 있어요.</div>
        </div>
        <div class="setgroup"><div class="lbl">회복 지원 진행 <small>신청한 뒤 담당자 처리를 흉내 내요</small></div><div class="devgrid"><button class="btn light" data-ac="next">다음 단계</button><button class="btn light" data-ac="more">서류 보완 요청</button><button class="btn light" data-ac="visit">방문 필요</button><button class="btn light" data-ac="closed">상담으로 마침</button></div></div>
        <button class="btn danger full dv-main" id="dvStart" ${tb ? '' : 'disabled'}>${live ? '화재 다시 발령' : '화재 발령'}</button>
        <div class="devgrid" style="margin-top:8px">
          <button class="btn light" id="dvPush" ${live ? '' : 'disabled'}>재난문자 받기</button>
          <button class="btn light" id="dvUpd" ${live ? '' : 'disabled'}>안내 갱신</button>
          <button class="btn light" id="dvOut" ${live ? '' : 'disabled'}>진화 완료</button>
          <button class="btn light" id="dvReplay" ${inc ? '' : 'disabled'}>처음부터 다시</button>
        </div>
        <button class="btn dark full" id="dvClear" style="margin-top:8px" ${inc ? '' : 'disabled'}>상황 종료</button>
        <div class="muted" style="font-size:.8rem;margin:12px 4px 0;line-height:1.5">화재 발령을 누르면 재난문자를 받는 것부터 시작해요. 상황 종료는 지금 시연만 끝내고 신청 기록은 남겨요. 기록까지 지우려면 설정에서 개발자 모드를 끄세요.</div>`;
      body.scrollTop = keepTop; body.querySelectorAll('.seg,.segc').forEach((e, i) => { if (keepX[i]) e.scrollLeft = keepX[i]; });
      body.querySelectorAll('.cx').forEach(w => cxMorph(w, prevCx[w.dataset.cx]));
      body.querySelectorAll('.segc').forEach(sg => sg.querySelectorAll('button').forEach(bt => bt.onclick = () => segSlide(sg, bt, () => {
        const k = sg.dataset.k; let v = bt.dataset.v; if (k === 'preset' || k === 'speed') v = +v; S.set[k] = v; saveSet();
        if (k === 'side' && live) { S.inc.side = v; S.inc.updated = Date.now(); saveInc(); drawIncident(); }
        if (k === 'loc' || (auto && (k === 'start' || k === 'preset' || k === 'fireAt'))) { endNav(true); startGeo(); if (S.pos) map.jumpTo({ center: S.pos.c }); }
        draw();
      })));
      body.querySelectorAll('[data-ff]').forEach(bt => bt.onclick = () => { if (live) { S.inc.floor = bt.dataset.ff; S.inc.updated = Date.now(); S.inc.rev++; saveInc(); drawIncident(); } else { S.set.ffloor = bt.dataset.ff; saveSet(); } draw(); });
      if ($('#dvFind')) $('#dvFind').onclick = async () => {
        finding = true; draw();
        const c = await realFix();
        if (!c) { finding = false; draw(); toast('위치를 찾지 못했어요. 위치 권한을 확인해 주세요'); return; }
        map.jumpTo({ center: c, zoom: 17.5 }); await new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; map.once('idle', f); setTimeout(f, 2500); });
        const b = await buildingAt(c);
        S.set.hereC = c; S.set.hereB = { id: b.id, name: b.name, short: b.short || b.name, addr: b.addr, kind: b.kind, prefix: b.prefix, levels: b.levels, basements: b.basements, lobby: b.lobby, height: b.height, ring: b.ring, center: b.center || centroid(b.ring) };
        S.set.ffloor = null; saveSet(); finding = false;
        if (auto) { endNav(true); startGeo(); }
        toast(b.name + '을(를) 찾았어요'); draw();
      };
      $('#dvStart').onclick = () => {
        const b = pick ? presetBuilding(S.set.preset) : S.set.hereB; if (!b) { toast('먼저 지금 있는 건물을 찾아 주세요'); return; }
        const fl = Plan.floorsOf(b).indexOf(S.set.ffloor) >= 0 ? S.set.ffloor : null;
        endNav(true); exitEm(); closeSheet();
        newIncident(b, fl, S.set.side); if (auto) startGeo(); closeAllLayers(); setTab('map'); pushCBS();
      };
      $('#dvPush').onclick = () => { closeAllLayers(); pushCBS(); };
      $('#dvUpd').onclick = () => { S.inc.rev++; S.inc.updated = Date.now(); const fl = Plan.floorsOf(S.inc.b); const i = fl.indexOf(S.inc.floor); if (i > 0 && S.inc.rev % 2 === 0) S.inc.floor = fl[i - 1]; saveInc(); drawIncident(); closeAllLayers(); toast(hhmm(S.inc.updated) + ' 안내가 바뀌었어요. 발화 위치 ' + fireWhere(S.inc)); say('안내가 바뀌었어요.'); if (S.em) renderEm(); };
      $('#dvOut').onclick = () => { S.inc.status = 'out'; S.inc.updated = Date.now(); saveInc(); endNav(true); exitEm(); drawIncident(); closeAllLayers(); setTab('map'); showCareCard(); };
      $('#dvReplay').onclick = () => { closeAllLayers(); boot(true); };
      $('#dvClear').onclick = () => { S.inc = null; saveInc(); endNav(true); exitEm(); closeSheet(); drawIncident(); toast('시연 상황을 끝냈어요'); draw(); };
      body.querySelectorAll('[data-ac]').forEach(bt => bt.onclick = () => advanceCase(bt.dataset.ac));
    };
    draw(); $('#layer')._redraw = draw;
  }
  // 자동 이동 중에도 '건물 찾기'는 휴대폰의 실제 GPS로
  function realFix() {
    return new Promise(res => {
      if (!('geolocation' in navigator)) { res(S.set.loc !== 'sim' && S.pos ? S.pos.c : null); return; }
      navigator.geolocation.getCurrentPosition(p => res([p.coords.longitude, p.coords.latitude]), () => res(S.set.loc !== 'sim' && S.pos ? S.pos.c : null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 });
    });
  }
  // 메뉴가 생기면 아래로 펼쳐지고, 없어지면 위로 접힌다(다른 줄은 그대로)
  function cxMorph(w, prev) {
    if (!prev) return; const nh = w.offsetHeight; if (Math.abs(prev.h - nh) < 2) return;
    clearTimeout(w._t); const gone = nh === 0 && prev.h > 0;
    if (gone) { w.innerHTML = prev.html; w.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); }
    w.classList.add('cx-run'); w.style.height = prev.h + 'px'; w.style.opacity = prev.h ? 1 : 0; w.offsetHeight;
    w.style.height = (gone ? 0 : nh) + 'px'; w.style.opacity = gone ? 0 : 1;
    w._t = setTimeout(() => { if (gone) w.innerHTML = ''; w.classList.remove('cx-run'); w.style.height = ''; w.style.opacity = ''; }, 400);
  }
  // 세그먼트 버튼: 흰 알약이 미끄러져 간 뒤 화면을 다시 그림
  function segSlide(sg, bt, after) {
    const old = sg.querySelector('button.on');
    if (!old || old === bt || !motionOn()) { if (old !== bt) after(); return; }
    const r0 = old.getBoundingClientRect(), r1 = bt.getBoundingClientRect(), rs = sg.getBoundingClientRect();
    const ind = document.createElement('i'); ind.className = 'seg-ind';
    ind.style.cssText = `left:${r0.left - rs.left + sg.scrollLeft}px;top:${r0.top - rs.top}px;width:${r0.width}px;height:${r0.height}px`;
    sg.appendChild(ind); sg.classList.add('sliding'); old.classList.remove('on'); bt.classList.add('on');
    requestAnimationFrame(() => { ind.style.transform = `translateX(${r1.left - r0.left}px)`; ind.style.width = r1.width + 'px'; });
    setTimeout(after, 300);
  }
  // 개발자 모드를 끄면 시연 기록(화재·인증·신청·사진)을 지우고, 화면 설정만 남긴다
  function resetDemo() {
    const keep = { theme: S.set.theme, motion: S.set.motion, fs: S.set.fs, voice: S.set.voice, dev: false };
    try { Object.keys(localStorage).filter(k => k.indexOf('sw.') === 0 && k !== 'sw.phones').forEach(k => localStorage.removeItem(k)); } catch (e) { }
    LS.set('settings', keep); location.href = location.pathname;
  }
  function closeAllLayers() { layerStack.length = 0; const el = $('#layer'); el.hidden = true; el.innerHTML = ''; }
  function inRing(pt, ring) { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (((a[1] > pt[1]) !== (b[1] > pt[1])) && (pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0])) ins = !ins; } return ins; }
  async function buildingAt(c) {
    const pi = PRESETS.findIndex(p => inRing(c, p.ring) || dist(c, centroid(p.ring)) < 25); if (pi >= 0) return presetBuilding(pi);
    const pt = map.project(c); let ring = null, hgt = null;
    const fs = map.queryRenderedFeatures([[pt.x - 6, pt.y - 6], [pt.x + 6, pt.y + 6]], { layers: ['building'] });
    if (fs.length) {
      // 지도 타일은 건물 여러 채를 한 덩어리(MultiPolygon)로 줄 때가 있어, 누른 곳을 품은(없으면 가장 가까운) 건물 하나만 고른다
      let best = null, bestD = Infinity;
      fs.forEach(f => { const g = f.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; polys.forEach(pg => { const r = pg[0]; if (!r || r.length < 4) return; const d = inRing(c, r) ? 0 : dist(c, centroid(r)); if (d < bestD) { bestD = d; best = { r, f }; } }); });
      if (best && bestD < 60) { ring = best.r; hgt = best.f.properties.render_height || null; }
    }
    if (!ring) { const sq = [45, 135, 225, 315].map(a => offset(c, 18, a)); sq.push(sq[0]); ring = sq; }
    const ctr = centroid(ring);
    const id = 'T' + hashStr(ctr[0].toFixed(5) + ',' + ctr[1].toFixed(5)).toString(36);
    let name = null, kind = 'commercial', addr = '';
    try {
      const j = await fetchJSON(`${CONFIG.nominatim}/reverse?format=json&lat=${ctr[1]}&lon=${ctr[0]}&zoom=18&accept-language=ko&extratags=1`, null, 6000);
      name = j.name || (j.address && (j.address.building || j.address.amenity || j.address.shop)) || null;
      const a = j.address || {}; addr = [a.city || a.borough, a.road, a.house_number].filter(Boolean).join(' ');
      if (!name) name = a.road ? a.road + (a.house_number ? ' ' + a.house_number : '') + ' 건물' : null;
      const t = (j.type || '') + ' ' + (j.class || '');
      kind = /university|college|school/.test(t) ? 'university' : /office|government|church|place_of_worship|public/.test(t) ? 'office' : 'commercial';
      if (j.extratags && j.extratags['building:levels']) hgt = +j.extratags['building:levels'] * 3.5;
    } catch (e) { }
    const levels = Math.max(2, Math.min(20, Math.round((hgt || 17) / 3.5)));
    return { id, name: name || '현재 건물', short: name || '현재 건물', addr, kind, levels, basements: kind === 'commercial' ? 2 : 1, height: hgt || levels * 3.5, ring, center: ctr };
  }
  function longPress() {
    let t = null, start = null;
    const cv = map.getCanvasContainer();
    const cancel = () => { clearTimeout(t); t = null; };
    cv.addEventListener('touchstart', e => { if (!S.set.dev || e.touches.length !== 1) return; start = [e.touches[0].clientX, e.touches[0].clientY]; t = setTimeout(() => { const r = cv.getBoundingClientRect(); devAt(map.unproject([start[0] - r.left, start[1] - r.top]).toArray()); }, 650); }, { passive: true });
    cv.addEventListener('touchmove', e => { if (t && Math.hypot(e.touches[0].clientX - start[0], e.touches[0].clientY - start[1]) > 10) cancel(); }, { passive: true });
    cv.addEventListener('touchend', cancel);
    map.on('contextmenu', e => { if (S.set.dev) devAt(e.lngLat.toArray()); });
  }
  function devAt(c) {
    if (navigator.vibrate) navigator.vibrate(15);
    modal(`<h3>이 위치로 무엇을 할까요?</h3><p class="muted">${c[1].toFixed(5)}, ${c[0].toFixed(5)}</p><div class="list"><button class="row" id="da-fire"><span class="ic" style="background:var(--danger)">${IC.fire}</span><span class="tx"><b>이 건물에 화재 발령</b><small>건물 모양으로 안내도를 만들어요</small></span></button><button class="row" id="da-me"><span class="ic" style="background:var(--safe)">${IC.pin}</span><span class="tx"><b>내 위치를 여기로</b><small>지정 위치로 바꿔요</small></span></button></div>`);
    $('#da-fire').onclick = async () => { closeModal(); const b = await buildingAt(c); newIncident(b, null, S.set.side || '동쪽'); toast(b.name + '에 화재를 발령했어요'); };
    $('#da-me').onclick = () => { closeModal(); S.set.loc = 'sim'; saveSet(); if (S.nav) { if (S.nav.r && project(S.nav.r.coords, c).off > 35) { S.pos = { c, acc: 6, h: null, t: Date.now() }; updateMe(); reroute(); } else { S.nav.simAlong = project(S.nav.r.coords, c).along; setPos(c, 6, null); } return; } stopGeo(); setPos(c, 6, null); };
  }
  // 재난문자 경보음: 국제 표준 경보 신호(853Hz와 960Hz 두 음을 함께)를 직접 만들어 재생. 이어폰에서도 놀라지 않게 작게.
  let toneCtx = null, toneStop = null;
  function cbsTone() {
    try {
      if (toneStop) toneStop();
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      toneCtx = toneCtx || new AC(); if (toneCtx.state === 'suspended') toneCtx.resume();
      const c = toneCtx, t0 = c.currentTime + .05, out = c.createGain(); out.gain.value = 0.05; out.connect(c.destination);
      const env = c.createGain(); env.gain.value = 0; env.connect(out);
      const oscs = [853, 960].map(f => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(env); o.start(t0); return o; });
      [[0, 2], [2.5, 3.5], [4, 5]].forEach(([a, b]) => { env.gain.setValueAtTime(0, t0 + a); env.gain.linearRampToValueAtTime(1, t0 + a + .04); env.gain.setValueAtTime(1, t0 + b - .04); env.gain.linearRampToValueAtTime(0, t0 + b); });
      const end = t0 + 5.1; oscs.forEach(o => o.stop(end));
      toneStop = () => { try { out.gain.cancelScheduledValues(c.currentTime); out.gain.setValueAtTime(out.gain.value, c.currentTime); out.gain.linearRampToValueAtTime(0, c.currentTime + .08); oscs.forEach(o => o.stop(c.currentTime + .1)); } catch (e) { } toneStop = null; };
      setTimeout(() => { toneStop = null; }, 5200);
    } catch (e) { }
  }
  function pushCBS() {
    if (S.inc) { S.inc.recv = true; saveInc(); renderStatus(); }
    const inc = S.inc; const link = location.origin + location.pathname + '?alert=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(Object.assign({}, inc, { b: Object.assign({}, inc.b, { ring: inc.b.ring.map(q => [+q[0].toFixed(6), +q[1].toFixed(6)]), center: [+inc.b.center[0].toFixed(6), +inc.b.center[1].toFixed(6)] }) }))))));
    const el = $('#push');
    const gu = ((inc.b.addr || '').match(/(\S+[구군시])(\s|$)/) || [])[1];
    const from = gu ? gu + (/[구군]$/.test(gu) ? '청' : '') : '행정안전부';
    el.innerHTML = `<div class="cbs" role="alertdialog" aria-label="긴급재난문자"><div class="cbs-h"><svg viewBox="0 0 24 24"><path d="M10.3 3.6 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z" fill="#D9472B"/><path d="M12 9v5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.25" fill="#fff"/></svg>긴급재난문자</div><p class="cbs-b">[${esc(from)}] ${hhmm(inc.started)} ${esc(inc.b.addr || '')} ${esc(inc.b.name)} ${esc(Plan.floorText(inc.floor))} 화재 발생. 건물 안에 계신 분은 엘리베이터를 쓰지 말고 계단으로 대피하세요. 대피 안내 <a>${esc(link.replace(/^https?:\/\//, '').slice(0, 38))}…</a></p><button class="cbs-ok" type="button">확인</button></div>`;
    if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]);
    cbsTone();
    el.querySelector('.cbs-b').onclick = () => { if (toneStop) toneStop(); leave(el); history.replaceState(null, '', link.replace(location.origin, '')); boot(true); };
    el.querySelector('.cbs-ok').onclick = () => { if (toneStop) toneStop(); leave(el); };
    show(el);
  }

  /* ================= 시작 ================= */
  function fillLogos() { document.querySelectorAll('[data-logo]').forEach(e => e.innerHTML = CONFIG.logoSvg); }
  function readLink() {
    const q = new URLSearchParams(location.search); const a = q.get('alert'); if (!a) return false;
    try { const o = JSON.parse(decodeURIComponent(escape(atob(a)))); if (o && o.b && o.b.ring) { o.recv = true; S.inc = o; saveInc(); } } catch (e) { }
    return true;
  }
  // 입력칸 포커스 등으로 화면 전체가 밀려 올라가지 않게 고정
  ['#app'].forEach(sel => { const el = $(sel); el.addEventListener('scroll', () => { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } }); });
  function start() {
    document.title = CONFIG.name; fillLogos(); applyLook(); renderVoiceBtn();
    const fromLink = readLink();
    initMap(); renderStatus();
    setTab('map', true);
    map.once('load', () => { setTimeout(() => boot(fromLink), 200); });
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  start();
  window.__sw = { S, get map() { return map; }, drawRoute, startNav, boot, newIncident, presetBuilding, setTab, openPlan, planEvac, enterEm, arrive, statusLayer, pushCBS, setPos, edgeOut, openInsurance, applyFlow };
})();
