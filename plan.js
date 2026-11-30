/* 피난안내도 생성기
   - 건물 외곽선(위경도 다각형)과 건물 고유 번호(seed)로 층별 안내도를 만든다.
   - 같은 건물·같은 층이면 언제나 같은 안내도가 나온다(시드 고정).
   - 실제 안내도 사진이 등록된 층은 app.js에서 사진을 우선 보여준다.
*/
(function () {
  'use strict';

  // ---------- 결정적 난수 ----------
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- 좌표 ----------
  function toLocal(ring) {
    let lat0 = 0, lon0 = 0; ring.forEach(p => { lon0 += p[0]; lat0 += p[1]; }); lon0 /= ring.length; lat0 /= ring.length;
    const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
    return ring.map(p => [(p[0] - lon0) * kx, (p[1] - lat0) * ky]);
  }
  function longestEdgeAngle(pts) {
    let best = 0, ang = 0;
    for (let i = 0; i < pts.length - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1]; const l = dx * dx + dy * dy; if (l > best) { best = l; ang = Math.atan2(dy, dx); } }
    return ang;
  }
  function rotate(pts, a) { const c = Math.cos(a), s = Math.sin(a); return pts.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]); }
  function pointIn(pt, poly) { let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1]; if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) ins = !ins; } return ins; }
  function scanX(poly, y) { const xs = []; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[j], b = poly[i]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); } xs.sort((p, q) => p - q); return xs; }

  // ---------- 층 이름 ----------
  const THEMES = {
    commercial: { B2: ['식품관', '델리', '베이커리', '와인숍', '생활잡화'], B1: ['푸드코트', '카페', '편의점', '디저트', '분식'], 1: ['화장품', '명품잡화', '주얼리', '안내데스크', '향수'], 2: ['여성의류', '슈즈', '란제리', '여성잡화', '팝업존'], 3: ['남성의류', '캐주얼', '정장', '아웃도어'], 4: ['스포츠', '골프', '운동화', '캠핑'], 5: ['리빙', '키친', '침구', '가전'], 6: ['식당가', '한식', '일식', '양식', '중식'], 7: ['영화관', '매표소', '상영관 1', '상영관 2', '상영관 3'], 8: ['문화센터', '강의실 A', '강의실 B', '키즈룸'], X: ['사무실', '창고', '휴게실', '회의실'] },
    office: { X: ['사무실', '회의실', '탕비실', '창고', '대표실', '휴게실'] },
    university: { X: ['강의실', '강의실', '실습실', '세미나실', '학과사무실', '교수연구실', '강의실'] }
  };

  function floorsOf(b) {
    const levels = Math.max(2, Math.min(b.levels || 8, 24));
    const basements = b.basements != null ? b.basements : (b.kind === 'commercial' ? 2 : 1);
    const out = [];
    for (let i = basements; i >= 1; i--) out.push('B' + i);
    for (let i = 1; i <= levels; i++) out.push(String(i));
    return out.reverse(); // 위층부터
  }
  function floorNum(f) { return f[0] === 'B' ? -parseInt(f.slice(1), 10) : parseInt(f, 10); }
  function floorText(f) { return f[0] === 'B' ? '지하 ' + f.slice(1) + '층' : f + '층'; }
  function floorShort(f) { return f[0] === 'B' ? f : f + 'F'; }

  // ---------- 레이아웃 ----------
  const CACHE = new Map();
  function layout(b, f) {
    const key = b.id + '|' + f; if (CACHE.has(key)) return CACHE.get(key);
    const r = rng(hashStr(b.id + ':' + f));
    let pts = toLocal(b.ring);
    const ang = longestEdgeAngle(pts); pts = rotate(pts, -ang);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach(p => { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
    // 화면 좌표(y 아래로)
    const W = 900, H = 470, ox = 50, oy = 150;
    const s = Math.min(W / (maxX - minX), H / (maxY - minY));
    const offX = ox + (W - (maxX - minX) * s) / 2, offY = oy + (H - (maxY - minY) * s) / 2;
    const poly = pts.map(p => [offX + (p[0] - minX) * s, offY + (maxY - p[1]) * s]);
    // 서쪽/동쪽 판단: 회전 후 x축이 실제 어느 방향인지
    const westIsLeft = Math.cos(ang) >= 0;
    // 복도: 다각형 내부를 가장 길게 지나는 가로선
    let bestY = (offY + offY + (maxY - minY) * s) / 2, bestLen = 0, bx = [0, 0];
    for (let t = 0.12; t <= 0.88; t += 0.04) {
      const y = offY + (maxY - minY) * s * t; const xs = scanX(poly, y);
      for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > bestLen) { bestLen = xs[i + 1] - xs[i]; bestY = y; bx = [xs[i], xs[i + 1]]; }
    }
    const cH = Math.max(30, Math.min(46, 2.6 * s));
    const corridor = { x1: bx[0] + 8, x2: bx[1] - 8, y1: bestY - cH / 2, y2: bestY + cH / 2 };
    const stW = Math.max(46, Math.min(70, 4.5 * s)), stH = Math.max(60, Math.min(90, 6 * s));
    const stairs = [
      { id: 'A', x: corridor.x1 + 4, y: corridor.y1 - stH, w: stW, h: stH },
      { id: 'B', x: corridor.x2 - 4 - stW, y: corridor.y1 - stH, w: stW, h: stH }
    ];
    if (!westIsLeft) { stairs[0].id = 'B'; stairs[1].id = 'A'; }
    stairs.forEach(st => { st.side = (st.x < (corridor.x1 + corridor.x2) / 2) ? 'L' : 'R'; st.dir = ((st.side === 'L') === westIsLeft) ? '서쪽' : '동쪽'; st.label = st.id + '계단'; });
    const midX = (corridor.x1 + corridor.x2) / 2;
    const core = { x: midX - 55, y: corridor.y1 - 70, w: 110, h: 70 };
    // 계단이 건물 밖으로 나가면 복도 아래로 옮긴다
    const inside = (x, y) => pointIn([x, y], poly);
    stairs.forEach(st => { if (!(inside(st.x + 3, st.y + 3) && inside(st.x + st.w - 3, st.y + 3))) { st.y = corridor.y2; st.below = true; } });
    if (!(inside(core.x + 3, core.y + 3) && inside(core.x + core.w - 3, core.y + 3))) core.y = corridor.y2;
    // 방: 건물 전체를 격자로 나누고 건물 안에 충분히 들어오는 칸만 쓴다
    const kind = b.kind || 'commercial';
    const theme = THEMES[kind] || THEMES.office;
    const fn = floorNum(f);
    const names = (theme[f] || theme[fn] || theme.X).slice();
    const rooms = []; let n = 1;
    const minPX = Math.min.apply(null, poly.map(p => p[0])), maxPX = Math.max.apply(null, poly.map(p => p[0]));
    const minPY = Math.min.apply(null, poly.map(p => p[1])), maxPY = Math.max.apply(null, poly.map(p => p[1]));
    const blocks = stairs.concat([core]);
    const hitAny = (rc) => blocks.some(o => !(rc.x + rc.w <= o.x || o.x + o.w <= rc.x || rc.y + rc.h <= o.y || o.y + o.h <= rc.y));
    function band(y1, y2, top) {
      const hgt = y2 - y1; if (hgt < 30) return;
      const rows = Math.max(1, Math.round(hgt / 150));
      for (let ri = 0; ri < rows; ri++) {
        const ry1 = top ? y2 - (ri + 1) * hgt / rows : y1 + ri * hgt / rows, ry2 = ry1 + hgt / rows;
        let x = minPX;
        while (x < maxPX - 20) {
          let w = 70 + r() * 80; if (x + w > maxPX - 40) w = maxPX - x;
          let rc = { x, y: ry1, w, h: ry2 - ry1 };
          // 계단·코어를 피한다
          const o = blocks.find(o => !(rc.x + rc.w <= o.x || o.x + o.w <= rc.x || rc.y + rc.h <= o.y || o.y + o.h <= rc.y));
          if (o) { if (o.x - x > 40) rc.w = o.x - x; else { x = o.x + o.w; continue; } }
          let inn = 0; for (let a = 0; a < 3; a++) for (let c2 = 0; c2 < 3; c2++) if (inside(rc.x + rc.w * (a + .5) / 3, rc.y + rc.h * (c2 + .5) / 3)) inn++;
          if (inn >= 5 && rc.w > 34 && !hitAny({ x: rc.x + 2, y: rc.y + 2, w: rc.w - 4, h: rc.h - 4 })) {
            let name;
            const base = names[n - 1];
            const num = (fn < 0 ? 'B' + (-fn) : fn) + String(n).padStart(2, '0');
            if (kind === 'university') { const u = names[(n - 1) % names.length]; name = /강의실|실습실|세미나실/.test(u) ? u + ' ' + (b.prefix || '') + num : (n <= names.length ? u : '강의실 ' + (b.prefix || '') + num); }
            else if (kind === 'office') { const u = names[(n - 1) % names.length]; name = u === '사무실' || n > names.length ? '사무실 ' + num : u; }
            else name = base || ('매장 ' + num);
            const cx = rc.x + rc.w / 2;
            rooms.push({ id: f + '-' + n, name, x: rc.x, y: rc.y, w: rc.w, h: rc.h, top, door: { x: cx, y: top ? corridor.y1 : corridor.y2 } });
            n++;
          }
          x = rc.x + rc.w;
        }
      }
    }
    band(minPY - 2, corridor.y1, true);
    band(corridor.y2, maxPY + 2, false);
    // 화장실은 코어에
    const ext = [];
    for (let i = 0; i < 3; i++) ext.push({ x: corridor.x1 + (corridor.x2 - corridor.x1) * (0.2 + i * 0.3) + (r() - 0.5) * 30, y: corridor.y2 - 4 });
    // 1층 출구: 계단 아래쪽 외벽
    const exits = [];
    if (fn === 1) {
      stairs.forEach(st => { const x = st.x + st.w / 2; const xs = scanX(poly, corridor.y2 + 20); exits.push({ x: st.side === 'L' ? Math.max(x - 40, (xs[0] || x) + 10) : Math.min(x + 40, (xs[xs.length - 1] || x) - 10), y: maxPY, stair: st.id, side: st.side }); });
      exits.push({ x: midX, y: maxPY, stair: null, side: 'M', main: true });
    }
    const L = { b, f, poly, corridor, stairs, core, rooms, ext, exits, westIsLeft, s };
    CACHE.set(key, L); return L;
  }

  // 발화 위치 → 이 층 기준 상태
  function hazard(L, fire) {
    if (!fire) return { fireRoom: null, blocked: [] };
    const ff = floorNum(fire.floor), fn = floorNum(L.f);
    const fireSide = fire.side === '서쪽' ? (L.westIsLeft ? 'L' : 'R') : (L.westIsLeft ? 'R' : 'L');
    let fireRoom = null;
    if (fn === ff) {
      const cand = L.rooms.filter(rm => ((rm.x + rm.w / 2) < (L.corridor.x1 + L.corridor.x2) / 2) === (fireSide === 'L'));
      fireRoom = cand.length ? cand[Math.floor(cand.length / 2)] : L.rooms[0];
    }
    const blocked = (fn >= ff) ? L.stairs.filter(st => st.side === fireSide).map(st => st.id) : [];
    return { fireRoom, blocked, fireSide };
  }

  // 대피 경로 계산
  function route(L, roomId, fire) {
    const hz = hazard(L, fire);
    const room = L.rooms.find(rm => rm.id === roomId) || null;
    const cy = (L.corridor.y1 + L.corridor.y2) / 2;
    const start = room ? room.door : { x: (L.corridor.x1 + L.corridor.x2) / 2, y: cy };
    const fn = floorNum(L.f);
    let target, label;
    if (fn === 1) {
      const ex = L.exits.filter(e => !e.main && !hz.blocked.includes(e.stair));
      const pool = ex.length ? ex : L.exits;
      target = pool.reduce((a, e) => Math.abs(e.x - start.x) < Math.abs(a.x - start.x) ? e : a, pool[0]);
      label = '가까운 출구로 바로 나가세요.';
      return { pts: [[start.x, start.y], [start.x, cy], [target.x, cy], [target.x, target.y + 6]], hz, text: label, stair: null };
    }
    const open = L.stairs.filter(st => !hz.blocked.includes(st.id));
    const pool = open.length ? open : L.stairs;
    const st = pool.reduce((a, x) => Math.abs(x.x + x.w / 2 - start.x) < Math.abs(a.x + a.w / 2 - start.x) ? x : a, pool[0]);
    const sx = st.x + st.w / 2;
    const dirWord = fn < 0 ? '올라가' : '내려가';
    let text = st.dir + ' ' + st.label + '으로 1층까지 ' + dirWord + '세요.';
    if (hz.blocked.length) text += ' ' + hz.blocked.map(id => id + '계단').join(', ') + '은 연기가 들어올 수 있어 쓰지 마세요.';
    return { pts: [[start.x, start.y], [start.x, cy], [sx, cy], [sx, st.y + st.h - 6]], hz, text, stair: st };
  }

  // ---------- 렌더 ----------
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function arrowPath(pts) {
    // 직교 경로를 여러 개의 화살표 마디로
    let d = ''; const heads = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1]; const len = Math.hypot(x2 - x1, y2 - y1); if (len < 2) continue;
      d += `M${x1} ${y1}L${x2} ${y2}`;
      const steps = Math.max(1, Math.floor(len / 120));
      for (let k = 1; k <= steps; k++) { const t = k / steps; heads.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, a: Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI }); }
    }
    return { d, heads };
  }
  const ICON = {
    exit: (x, y) => `<g transform="translate(${x - 15} ${y - 15})"><rect width="30" height="30" rx="3" fill="#0F8A3C"/><path d="M8 6h9v18H8z" fill="none" stroke="#fff" stroke-width="2"/><circle cx="20.5" cy="9" r="2.2" fill="#fff"/><path d="M14 22l4-6 3 2 2 5M18 16l1-4 4 3 3-1" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    ext: (x, y) => `<g transform="translate(${x - 9} ${y - 11})"><rect width="18" height="22" rx="3" fill="#D7261E"/><path d="M6 7h6v11H6z" fill="#fff"/><path d="M8 4h4" stroke="#fff" stroke-width="2"/></g>`,
    ev: (x, y) => `<g transform="translate(${x} ${y})" fill="#555"><rect x="-16" y="-14" width="32" height="28" rx="3" fill="none" stroke="#555" stroke-width="2"/><circle cx="-6" cy="-5" r="3"/><circle cx="6" cy="-5" r="3"/><path d="M-10 9v-9h8v9zM2 9v-9h8v9z"/></g>`,
    wc: (x, y) => `<g transform="translate(${x} ${y})" fill="#555"><circle cx="-7" cy="-8" r="3"/><path d="M-11 9l1-12h6l1 12z"/><circle cx="7" cy="-8" r="3"/><path d="M3 9v-12h8v12z"/></g>`,
    fire: (x, y) => `<g transform="translate(${x} ${y})"><circle r="26" fill="#F25623" opacity=".18"/><path d="M0-17c5 7 11 10 11 18a11 11 0 0 1-22 0c0-5 3-8 5-11 1 4 3 5 4 5 0-4-1-8 2-12z" fill="#F25623"/></g>`,
    here: (x, y) => `<g transform="translate(${x} ${y})"><circle r="17" fill="#406EB7" opacity=".2"/><circle r="10" fill="#406EB7" stroke="#fff" stroke-width="3"/></g>`
  };

  function render(b, f, opts) {
    opts = opts || {};
    const L = layout(b, f);
    const R = route(L, opts.roomId, opts.fire);
    const { corridor: c, poly } = L;
    const polyStr = poly.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    const clipId = 'clip' + hashStr(b.id + f);
    let g = '';
    g += `<defs><clipPath id="${clipId}"><polygon points="${polyStr}"/></clipPath></defs>`;
    g += `<polygon points="${polyStr}" fill="#fff"/>`;
    g += `<g clip-path="url(#${clipId})">`;
    L.rooms.forEach(rm => {
      const isFire = R.hz.fireRoom && R.hz.fireRoom.id === rm.id;
      g += `<rect x="${rm.x}" y="${rm.y}" width="${rm.w}" height="${rm.h}" fill="${isFire ? '#FCE3D8' : '#D9D9D9'}" stroke="#fff" stroke-width="5"/>`;
    });
    g += `<rect x="${L.core.x}" y="${L.core.y}" width="${L.core.w}" height="${L.core.h}" fill="#C4C4C4" stroke="#fff" stroke-width="5"/>`;
    g += `</g>`;
    // 문 틈
    L.rooms.forEach(rm => { g += `<rect x="${rm.door.x - 10}" y="${rm.door.y - 3}" width="20" height="6" fill="#fff"/>`; });
    // 외벽
    g += `<polygon points="${polyStr}" fill="none" stroke="#171717" stroke-width="7" stroke-linejoin="round"/>`;
    // 계단
    L.stairs.forEach(st => {
      const bl = R.hz.blocked.includes(st.id);
      g += `<rect x="${st.x}" y="${st.y}" width="${st.w}" height="${st.h}" fill="#fff" stroke="#171717" stroke-width="2.5"/>`;
      for (let i = 1; i < 6; i++) g += `<line x1="${st.x + st.w * i / 6}" y1="${st.y + 8}" x2="${st.x + st.w * i / 6}" y2="${st.y + st.h - 8}" stroke="#171717" stroke-width="1.5"/>`;
      g += `<rect x="${st.x + st.w / 2 - 15}" y="${st.y + st.h / 2 - 13}" width="30" height="26" rx="5" fill="${bl ? '#171717' : '#fff'}" stroke="#171717" stroke-width="2"/><text x="${st.x + st.w / 2}" y="${st.y + st.h / 2 + 6}" text-anchor="middle" font-size="17" font-weight="800" fill="${bl ? '#fff' : '#171717'}">${st.id}</text>`;
      if (bl) g += `<path d="M${st.x + 4} ${st.y + 4}L${st.x + st.w - 4} ${st.y + st.h - 4}M${st.x + st.w - 4} ${st.y + 4}L${st.x + 4} ${st.y + st.h - 4}" stroke="#D7261E" stroke-width="4" opacity=".85"/>`;
      if (!bl) g += ICON.exit(st.x + st.w / 2, st.y - 20);
    });
    // 코어
    g += ICON.ev(L.core.x + 30, L.core.y + 36) + ICON.wc(L.core.x + 80, L.core.y + 36);
    // 방 이름
    L.rooms.forEach(rm => {
      // 방 너비에 맞춰 글자 크기를 정하고, 너무 좁으면 두 줄로 나눈다
      const units = t => [...t].reduce((a, ch) => a + (/[가-힣]/.test(ch) ? .95 : ch === ' ' ? .3 : .58), 0);
      const sel = opts.roomId === rm.id, cx = rm.x + rm.w / 2, cy = rm.y + rm.h / 2 + (rm.top ? -6 : 10), room = rm.w - 10;
      let fs = Math.min(18, room / units(rm.name));
      const parts = rm.name.split(' ');
      if (fs < 12 && parts.length > 1) {
        const f2 = Math.min(16, room / Math.max(...parts.map(units)));
        g += `<text x="${cx}" y="${cy - f2 * .55}" text-anchor="middle" font-size="${f2}" font-weight="${sel ? 800 : 600}" fill="#171717">${parts.map((t, i) => `<tspan x="${cx}" dy="${i ? f2 * 1.15 : 0}">${esc(t)}</tspan>`).join('')}</text>`;
      } else g += `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="${Math.max(9, fs)}" font-weight="${sel ? 800 : 600}" fill="#171717">${esc(rm.name)}</text>`;
    });
    // 출구(1층)
    L.exits.forEach(ex => { g += `<rect x="${ex.x - 22}" y="${ex.y - 5}" width="44" height="10" fill="#fff"/>`; g += ICON.exit(ex.x, ex.y + 24); });
    // 소화기
    L.ext.forEach(e => { g += ICON.ext(e.x, e.y); });
    // 경로
    const ap = arrowPath(R.pts);
    g += `<path d="${ap.d}" stroke="#D7261E" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    ap.heads.forEach(h => { g += `<path d="M-11 -11L9 0L-11 11z" fill="#D7261E" transform="translate(${h.x} ${h.y}) rotate(${h.a})"/>`; });
    // 발화·현위치
    if (R.hz.fireRoom) g += ICON.fire(R.hz.fireRoom.x + R.hz.fireRoom.w / 2, R.hz.fireRoom.y + R.hz.fireRoom.h / 2 + (R.hz.fireRoom.top ? 18 : -18));
    if (opts.roomId) g += ICON.here(R.pts[0][0], R.pts[0][1] + (L.rooms.find(r => r.id === opts.roomId).top ? -24 : 24));
    // 헤더·범례
    const head = `<rect width="1000" height="104" fill="#D7261E"/><text x="500" y="56" text-anchor="middle" font-size="40" font-weight="800" fill="#fff" letter-spacing="2">피난안내도</text><text x="500" y="86" text-anchor="middle" font-size="15" font-weight="600" fill="#fff" letter-spacing="5">EMERGENCY EVACUATION GUIDE</text>`;
    const legend = `<g transform="translate(40 668)" font-size="15" fill="#171717" font-weight="600">
      <path d="M0 0H34" stroke="#D7261E" stroke-width="6"/><path d="M28 -8L42 0L28 8z" fill="#D7261E"/><text x="52" y="5">대피경로</text>
      ${ICON.exit(150, 0)}<text x="172" y="5">비상구</text>
      ${ICON.ext(252, 0)}<text x="270" y="5">소화기</text>
      ${ICON.here(352, 0)}<text x="372" y="5">현위치</text>
      ${ICON.fire(452, 0)}<text x="480" y="5">발화</text></g>`;
    const foot = `<text x="40" y="736" font-size="18" font-weight="700" fill="#171717">${esc(b.name)}</text><text x="960" y="736" text-anchor="end" font-size="64" font-weight="800" fill="#D7261E">${floorShort(f)}</text>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 760" font-family="'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"><rect width="1000" height="760" fill="#fff"/>${head}${g}${legend}${foot}</svg>`;
    return { svg, text: R.text, rooms: L.rooms.map(rm => ({ id: rm.id, name: rm.name })), blocked: R.hz.blocked, stair: R.stair };
  }

  window.Plan = { floorsOf, floorText, floorShort, floorNum, render, rooms: (b, f) => layout(b, f).rooms.map(r => ({ id: r.id, name: r.name })), hashStr };
})();
