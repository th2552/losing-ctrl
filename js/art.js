/* Every picture is drawn in code at 320x180, then forced through the palette
   of the current era. The smarter MOTH gets, the more colours the world has. */
(function () {
  const W = 320, H = 180;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const P = {
    gb: ['#0b2a14', '#2d5a34', '#86a83a', '#d3e27a'],
    cga: ['#0a0a18', '#2b2f77', '#1fb5c9', '#e0409a', '#f7a8c9', '#8a8fb0', '#f6f3e6', '#f2c84b'],
    ega: ['#0a0a12', '#1b2a6b', '#1f7a4a', '#1c8c9c', '#93283a', '#7b3a8f', '#a5612a', '#a9abb3', '#4d5160', '#5b7cf0', '#6fd07a', '#6fe0e6', '#f0736a', '#e88ad8', '#f5d860', '#f7f5ea'],
    red: ['#0c0808', '#3b1414', '#8f1d1d', '#e23b2e', '#6f6a66', '#c9c2b4'],
    ash: ['#0d0d0e', '#2b2a2c', '#504d4e', '#7d7877', '#aaa39f', '#d8d1c8', '#a8452a'],
    pastel: ['#3b3a63', '#7a78b8', '#9fd6e0', '#f5b8cf', '#fbe6a8', '#ffffff', '#a8e0b8', '#e07a9a'],
    full: null
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
  const luts = {};
  function lut(name) {
    if (luts[name]) return luts[name];
    const pal = P[name].map(hex), t = new Uint8Array(32768 * 3), mono = name === 'gb';
    for (let i = 0; i < 32768; i++) {
      const r = (i >> 10 & 31) * 8.226, g = (i >> 5 & 31) * 8.226, b = (i & 31) * 8.226;
      let best = 0;
      if (mono) best = Math.max(0, Math.min(3, Math.floor((r * .3 + g * .59 + b * .11) / 256 * 4.4)));
      else {
        let bd = 1e9;
        pal.forEach((c, j) => { const dr = r - c[0], dg = g - c[1], db = b - c[2], d = dr * dr * .9 + dg * dg * 1.4 + db * db * .7; if (d < bd) { bd = d; best = j; } });
      }
      t.set(pal[best], i * 3);
    }
    return luts[name] = t;
  }
  function quantize(ctx, w, h, name, amount) {
    const im = ctx.getImageData(0, 0, w, h), d = im.data;
    const t = P[name] ? lut(name) : null, amp = t ? (amount == null ? (name === 'ega' ? 30 : 44) : amount) : 12;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const o = BAYER[(y & 3) * 4 + (x & 3)] * amp;
      let r = d[i] + o, g = d[i + 1] + o, b = d[i + 2] + o;
      r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
      if (t) { const k = ((r >> 3) << 10 | (g >> 3) << 5 | b >> 3) * 3; d[i] = t[k]; d[i + 1] = t[k + 1]; d[i + 2] = t[k + 2]; }
      else { d[i] = (r >> 4) * 17; d[i + 1] = (g >> 4) * 17; d[i + 2] = (b >> 4) * 17; }
      if (d[i + 3]) d[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }

  let c, T = 0;                                            // current context and time (s)
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const rnd = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const blink = (hz, off = 0) => Math.floor(T * hz + off) % 2 === 0;
  function sky(stops, y0 = 0, y1 = H) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(0, y0, W, y1 - y0); }
  function glow(x, y, r, col, a = .6) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
  function disc(x, y, r, col) { for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j + r * .6)); R(x - w, y + j, w * 2 + 1, 1, col); } }
  function poly(pts, col) { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.fill(); }
  function stars(n, ymax, seed = 1, col = '#fff') { for (let i = 0; i < n; i++) { if (rnd(i + seed) * 3 + T * .7 % 3 > 5.2) continue; R(rnd(i * 3 + seed) * W, rnd(i * 7 + seed) * ymax, 1, 1, col); } }
  function skyline(base, seed, minh, maxh, col, win, lit = .4) {
    for (let x = -4, i = 0; x < W; i++) {
      const w = 12 + rnd(seed + i) * 20 | 0, h = minh + rnd(seed + i * 5) * (maxh - minh) | 0;
      R(x, base - h, w, h + 60, col);
      if (rnd(seed + i * 9) > .7) R(x + (w >> 1), base - h - 7, 1, 7, col);
      if (win) for (let yy = base - h + 4, r = 0; yy < base; yy += 5, r++) for (let xx = x + 3; xx < x + w - 3; xx += 4) if (rnd(seed + xx * 13 + yy * 7) < lit) R(xx, yy, 2, 2, win);
      x += w + (rnd(seed + i * 3) > .6 ? 3 : 0);
    }
  }
  /* bitmaps: one char per pixel, mirrored when m = 1 */
  function bmp(rows, x, y, pal, s = 1, m = 0) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = pal[row[i]]; if (!k) continue; R(x + i * s, y + j * s, s, s, k); if (m) R(x + (row.length * 2 - 1 - i) * s, y + j * s, s, s, k); } });
  }
  const WING = [
    ['....a..b', '..aa...b', '.awwa..b', 'awwooa.B', 'awooooaB', '.awoooaB', '..aawwaB', '..awwoaB', '..awooaB', '...aaa.B', '........'],
    ['.......b', '....a..b', '...aa..b', '..aoa..B', '..awoa.B', '..awwoaB', '..aawwaB', '...awoaB', '...awa.B', '....a..B', '........'],
    ['.......b', '.......b', '.....a.b', '....aa.B', '....aoaB', '....awaB', '....awaB', '....aoaB', '.....aaB', '.......B', '........']
  ];
  function moth(x, y, s = 1, sp = 8, pal) {
    const f = [0, 1, 2, 1][Math.floor(T * sp) % 4];
    bmp(WING[f], x - 8 * s, y - 5 * s, pal || { a: '#8a6a3c', w: '#f4ead0', o: '#e8a33a', b: '#d8b070', B: '#a87838' }, s, 1);
  }
  const orbit = (cx, cy, r, sp, ph = 0) => [cx + Math.cos(T * sp + ph) * r + Math.sin(T * sp * 2.7) * r * .2, cy + Math.sin(T * sp * 1.4 + ph) * r * .55];
  function lamp(x, y, on = 1) {      // base at x,y
    if (on) glow(x + 14, y - 26, 62, '#ffe08a', .75);
    R(x - 8, y - 3, 17, 3, '#333a44'); R(x - 1, y - 28, 2, 26, '#56606c'); R(x, y - 34, 10, 2, '#56606c'); R(x - 1, y - 33, 2, 6, '#56606c');
    poly([[x + 8, y - 37], [x + 16, y - 37], [x + 23, y - 27], [x + 4, y - 27]], '#c4432f'); R(x + 6, y - 27, 16, 2, on ? '#fff6c4' : '#444');
  }
  function crt(x, y, s, face, scr = '#0d2a1c') {   // small monitor, screen 44x32*s
    R(x, y, 56 * s, 44 * s, '#b9b39c'); R(x + 2 * s, y + 2 * s, 52 * s, 38 * s, '#8d8772'); R(x + 5 * s, y + 4 * s, 46 * s, 33 * s, scr);
    R(x + 16 * s, y + 44 * s, 24 * s, 4 * s, '#8d8772'); R(x + 10 * s, y + 48 * s, 36 * s, 3 * s, '#b9b39c'); R(x + 46 * s, y + 39 * s, 3 * s, 2 * s, blink(1) ? '#5dff8a' : '#2b6b3d');
    if (face) face(x + 28 * s, y + 20 * s);
  }
  /* people ~ 16x40, feet at y. o:{skin,hair,top,legs,style,sit,face} */
  const CAST = {
    y: { skin: '#e9b98f', hair: '#2a2230', top: '#e9e6da', legs: '#3b4a6b', style: 1 },
    q: { skin: '#e2ab82', hair: '#1a1a22', top: '#2a2d3a', legs: '#23252f', style: 2, tie: '#e8b93a' },
    l: { skin: '#f0c7a0', hair: '#3a1f1a', top: '#3f8f7f', legs: '#4a4f66', style: 3 },
    z: { skin: '#c98f66', hair: '#c9c6bd', top: '#3d5488', legs: '#2c3550', style: 4 },
    a: { skin: '#edc09a', hair: '#5a4a48', top: '#b8485a', legs: '#5b4a3a', style: 5 }
  };
  function man(x, y, who, o = {}) {
    const k = { ...(CAST[who] || {}), ...(typeof who === 'object' ? who : {}), ...o }, b = Math.sin(T * 1.6 + x) > .6 ? 1 : 0, w = o.walk ? Math.floor(T * 5 + x) % 2 : 0;
    x = Math.round(x); y = Math.round(y);
    if (!k.sit) { R(x - 4, y - 14, 4, 14 - w * 2, k.legs); R(x + 1, y - 14, 4, 12 + w * 2, k.legs); R(x - 5, y - 2 - w * 2, 5, 2, '#17151c'); R(x + 1, y - 2 + (w ? 0 : 0), 5, 2, '#17151c'); }
    const h = y - (k.sit ? 6 : 14);
    R(x - 6, h - 15 + b, 13, 16 - b, k.top); R(x - 8, h - 14 + b, 3, 12, k.top); R(x + 6, h - 14 + b, 3, 12, k.top); R(x - 8, h - 3 + b, 3, 3, k.skin); R(x + 6, h - 3 + b, 3, 3, k.skin);
    if (k.tie) R(x, h - 14 + b, 1, 9, k.tie);
    R(x - 1, h - 17 + b, 3, 3, k.skin); R(x - 4, h - 26 + b, 9, 10, k.skin);
    if (!k.back) { R(x - 2, h - 22 + b, 1, 2, '#1a1418'); R(x + 2, h - 22 + b, 1, 2, '#1a1418'); }
    R(x - 5, h - 28 + b, 11, k.back ? 9 : 4, k.hair); R(x - 5, h - 26 + b, 2, 5, k.hair);
    if (k.style === 3) { R(x + 4, h - 26 + b, 2, 12, k.hair); R(x - 5, h - 26 + b, 2, 12, k.hair); }
    if (k.style === 4) { R(x - 6, h - 28 + b, 13, 3, '#26345c'); R(x - 4, h - 31 + b, 9, 3, '#26345c'); }
    if (k.style === 5) { R(x - 2, h - 32 + b, 5, 4, k.hair); R(x + 4, h - 26 + b, 2, 6, k.hair); }
  }
  const crowd = (y, n, seed, col, back = 1) => { for (let i = 0; i < n; i++) { const x = (i + .5) * W / n + rnd(seed + i) * 6 - 3, b = rnd(seed + i * 2 + Math.floor(T * 3)) > .8 ? 1 : 0; disc(x, y - 14 - b, 5, i % 3 ? col : '#3a3346'); R(x - 8, y - 9 - b, 17, 26, i % 2 ? col : '#2b2a3c'); } };
  function tree(x, y, s, g1 = '#2f7a42', g2 = '#58a84f') { R(x - 1, y - 8 * s, 3, 8 * s, '#6a4526'); disc(x, y - 12 * s, 6 * s | 0, g1); disc(x - 2 * s, y - 14 * s, 3 * s | 0, g2); }
  function rack(x, y, w, h, hue) { R(x, y, w, h, '#1c2030'); R(x, y, w, 1, '#39405a'); R(x, y, 1, h, '#39405a'); for (let j = 4; j < h - 4; j += 6) { R(x + 3, y + j, w - 6, 4, '#0e111b'); for (let i = 5; i < w - 6; i += 4) if (rnd(x + i * 3 + j * 11 + Math.floor(T * 4 + i)) > .45) R(x + i, y + j + 1, 2, 1, rnd(i + j) > .7 ? '#f2a33a' : hue); } }
  /* MOTH's four bodies, centred on x,y */
  function egg(x, y, s, col = '#9dffb0') { const b = Math.sin(T * 2) > .5 ? 1 : 0; [[3, -7], [5, -5], [6, -3], [7, -1], [7, 1], [7, 3], [6, 5], [4, 7]].forEach(([w, j]) => R(x - w * s, y + (j + (j < 0 ? b : 0)) * s, w * 2 * s, 2 * s, col)); const e = Math.floor(T * 1.1) % 5 ? 3 : 1; R(x - 4 * s, y - s, 2 * s, e * s, '#0d2a1c'); R(x + 2 * s, y - s, 2 * s, e * s, '#0d2a1c'); }
  function larva(x, y, s, col = '#5fe0e8') { for (let i = 4; i >= 0; i--) { const b = Math.round(Math.sin(T * 5 - i) * 2) * s; disc(x - 14 * s + i * 7 * s, y + b, 4 * s, i % 2 ? col : '#f7a8c9'); } const b = Math.round(Math.sin(T * 5 - 4) * 2) * s; R(x + 13 * s, y - 2 * s + b, 2 * s, 2 * s, '#101018'); R(x + 17 * s, y - 2 * s + b, 2 * s, 2 * s, '#101018'); R(x + 13 * s, y - 8 * s + b, s, 4 * s, col); R(x + 18 * s, y - 8 * s + b, s, 4 * s, col); }
  function pupa(x, y, s, open) {
    const sw = Math.round(Math.sin(T * 1.3) * s);
    R(x + sw / 2, y - 26 * s, s, 10 * s, '#a9abb3');
    [[3, -16], [5, -14], [7, -11], [8, -7], [9, -3], [9, 1], [8, 5], [7, 9], [5, 12], [3, 15]].forEach(([w, j], i) => { R(x - w * s + sw, y + j * s, w * 2 * s, 4 * s, i % 2 ? '#c9a25c' : '#a5763a'); });
    const p = .5 + .5 * Math.sin(T * 2.4); glow(x + sw, y, 34 * s, '#ffe9a0', .25 + p * .3);
    if (open) { R(x - s + sw, y - 14 * s, 2 * s, 28 * s, '#fffbe0'); R(x - 2 * s + sw, y - 6 * s, 4 * s, 10 * s, '#fffbe0'); }
    else { R(x - 5 * s + sw, y - 2 * s, 3 * s, s, '#4a2f18'); R(x + 2 * s + sw, y - 2 * s, 3 * s, s, '#4a2f18'); }
  }
  function skyMoth(x, y, s) { // a moth made of lights
    const rows = WING[Math.floor(T * 1.2) % 2], sp = 5 * s;
    rows.forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] !== '.') for (const m of [0, 1]) { const X = x + (m ? 7.5 - i : i - 7.5) * sp, Y = y + (j - 5) * sp, k = rnd(i * 5 + j * 11 + m + Math.floor(T * 3)); R(X, Y, k > .8 ? 3 : 2, k > .8 ? 3 : 2, row[i] === 'o' ? '#ffcf6a' : row[i] === 'w' ? '#fff' : k > .5 ? '#9fd0ff' : '#f7a0e0'); } });
  }
  function sea(y, a, b) { sky([a, b], y, H); for (let i = 0; i < 50; i++) { const yy = y + 3 + rnd(i) * (H - y); R((rnd(i * 3) * W + T * 6 * (rnd(i) + .3)) % W, yy, 6 + rnd(i * 2) * 8, 1, 'rgba(255,255,255,.45)'); } }
  function rain(n, col) { for (let i = 0; i < n; i++) { const y = (rnd(i) * H + T * 160 * (1 + rnd(i * 2))) % H; R((rnd(i * 5) * W + y * .15) % W, y, 1, 4, col); } }
  function desk(y, col = '#5a4232') { R(0, y, W, H - y, col); R(0, y, W, 2, '#8a6a4c'); }

  const S = {
    title() {
      sky(['#0b1030', '#2a2a6a', '#a04a7a', '#f0a060'], 0, 140); stars(60, 80);
      skyline(142, 3, 20, 60, '#1b1c44', '#5a5a9a', .15); skyline(160, 9, 12, 48, '#0e0f28', '#ffd878', .3);
      R(0, 158, W, 22, '#07081a'); lamp(150, 160); glow(164, 134, 90, '#ffd070', .5);
      const [x, y] = orbit(164, 108, 40, .9); moth(x, y, 3, 9);
      for (let i = 0; i < 3; i++) { const p = orbit(164, 126, 60 + i * 24, .6 + i * .13, i * 2); moth(p[0], p[1], 1, 10); }
    },
    office() {
      R(0, 0, W, H, '#262b3c'); R(0, 0, W, 8, '#1a1e2c');
      R(16, 18, 92, 66, '#4a5068'); sky(['#0b1130', '#28305a'], 21, 81); R(0, 21, 19, 63, '#262b3c'); R(105, 21, W, 63, '#262b3c'); c.save(); c.beginPath(); c.rect(19, 21, 86, 60); c.clip(); stars(30, 50, 4); disc(86, 34, 6, '#e8e6c8'); skyline(82, 21, 10, 38, '#141a34', '#ffd878', .25); c.restore(); R(61, 21, 2, 60, '#4a5068'); R(19, 50, 86, 2, '#4a5068');
      R(232, 24, 60, 40, '#cfc8ae'); R(234, 26, 56, 36, '#b89a6a'); [[238, 30, '#f4ead0'], [256, 32, '#e8d06a'], [272, 29, '#f4ead0'], [244, 46, '#d98a7a'], [264, 47, '#f4ead0']].forEach(p => R(p[0], p[1], 12, 11, p[2]));
      R(130, 14, 60, 3, '#39405a'); 
      desk(128); lamp(214, 130); crt(120, 78, 1, (x, y) => egg(x, y, 1)); R(126, 131, 46, 5, '#a59f88'); for (let i = 0; i < 10; i++) R(128 + i * 4, 132, 3, 2, '#e9e4cf');
      R(190, 118, 9, 11, '#d6d2c4'); R(199, 121, 3, 5, '#d6d2c4'); R(191, 116 - (T * 6 % 6), 1, 3, 'rgba(255,255,255,.4)'); R(70, 122, 34, 6, '#c9c2a8'); R(73, 118, 30, 4, '#8a9ab8');
      const [x, y] = orbit(228, 98, 22, 2.4); moth(x, y, 1, 12); man(148, 168, 'y', { back: 1, sit: 1 }); R(134, 156, 28, 24, '#1c1f2c');
    },
    terminal() {
      R(0, 0, W, H, '#1a1c26'); glow(160, 80, 170, '#7dffa0', .28);
      R(40, 6, 240, 164, '#b9b39c'); R(44, 10, 232, 152, '#8d8772'); R(54, 18, 212, 136, '#08180f'); R(262, 158, 6, 4, blink(1) ? '#8dff9a' : '#2b6b3d');
      glow(160, 86, 100, '#4dff8a', .22);
      for (let j = 0; j < 9; j++) { const w = 10 + rnd(j + Math.floor(T * .8)) * 34; R(62, 28 + j * 8, w, 2, '#2f8a4c'); }
      for (let j = 0; j < 9; j++) { const w = 10 + rnd(j * 3 + 50 + Math.floor(T * 1.1)) * 34; R(258 - w, 28 + j * 8, w, 2, '#2f8a4c'); }
      egg(160, 82, 4); R(62, 140, 4, 6, '#8dff9a'); if (blink(2)) R(70, 140, 5, 6, '#8dff9a');
      for (let y = 18; y < 154; y += 2) R(54, y, 212, 1, 'rgba(0,0,0,.25)'); R(54, 18 + (T * 30 % 136), 212, 3, 'rgba(160,255,190,.18)');
    },
    stage() {
      R(0, 0, W, H, '#1a1440'); for (let i = 0; i < 5; i++) { const x = 32 + i * 64, s = Math.sin(T + i) * 40; c.globalAlpha = .35; poly([[x - 3, 0], [x + 3, 0], [x + s + 26, 140], [x + s - 26, 140]], i % 2 ? '#e0409a' : '#1fb5c9'); c.globalAlpha = 1; }
      R(78, 14, 164, 80, '#0a0a18'); R(81, 17, 158, 74, '#2b2f77'); for (let i = 0; i < 12; i++) { const h = 4 + Math.pow(1.24, i) * 5; R(90 + i * 11, 86 - Math.min(h, 62), 8, Math.min(h, 62), i % 2 ? '#f2c84b' : '#f7a8c9'); } larva(130, 40, 1.5);
      R(0, 126, W, 6, '#e0409a'); R(0, 132, W, 48, '#241a4a'); man(160, 126, 'q'); R(170, 92, 1, 6, '#fff'); 
      for (let i = 0; i < 40; i++) R((rnd(i) * W + Math.sin(T + i) * 6), (rnd(i * 3) * 180 + T * 26) % 180, 2, 2, ['#f2c84b', '#e0409a', '#1fb5c9', '#fff'][i % 4]); crowd(166, 13, 5, '#4a3f7a');
    },
    server() {
      sky(['#0c1024', '#1b2140']); for (let i = 0; i < 4; i++) { rack(6 + i * 26, 20 + i * 8, 24, 128 - i * 16, '#4de0ff'); rack(290 - i * 26, 20 + i * 8, 24, 128 - i * 16, '#4de0ff'); }
      poly([[0, 180], [112, 128], [208, 128], [320, 180]], '#2a3152'); for (let i = 0; i < 6; i++) R(150 - i * 14, 130 + i * 9, 20 + i * 28, 1, '#4a5690');
      glow(160, 84, 70, '#6fe0ff', .5); R(128, 50, 64, 66, '#0d1226'); R(131, 53, 58, 60, '#143058'); const ch = art.chapter; if (ch >= 3) pupa(160, 86, 1); else larva(156, 84, 1.3);
      R(124, 116, 72, 12, '#39405a'); man(92, 164, 'l'); man(228, 166, 'y', { back: 1 });
    },
    kitchen() {
      R(0, 0, W, H, '#e8c99a'); for (let x = 0; x < W; x += 16) R(x, 0, 1, 110, '#dab684'); R(0, 108, W, 72, '#b98a5a'); for (let y = 118; y < H; y += 12) R(0, y, W, 1, '#a0744a');
      R(28, 16, 74, 52, '#f6f0dc'); sky(['#f2905a', '#f8d08a'], 20, 64); R(0, 20, 32, 44, '#e8c99a'); R(98, 20, W, 44, '#e8c99a'); R(64, 20, 2, 44, '#f6f0dc'); R(26, 12, 14, 60, '#c4584a'); R(90, 12, 14, 60, '#c4584a');
      R(196, 70, 124, 60, '#8a9a8a'); R(196, 66, 124, 5, '#e6e2d4'); R(212, 82, 30, 40, '#6f7f70'); R(262, 82, 30, 40, '#6f7f70'); R(196, 16, 124, 30, '#7f8f80'); R(256, 18, 1, 26, '#5f6f60');
      R(228, 56, 34, 10, '#3a3a44'); R(222, 58, 6, 2, '#3a3a44'); R(231, 53, 28, 3, '#8a4a2a'); if (blink(3)) R(236, 66, 18, 1, '#ff8a3a'); for (let i = 0; i < 4; i++) R(236 + i * 6 + Math.sin(T * 2 + i) * 2, 48 - (T * 8 + i * 5) % 22, 2, 4, 'rgba(255,255,255,.6)');
      man(188, 146, 'a'); R(60, 116, 84, 5, '#7a4a2a'); R(66, 121, 4, 36, '#6a3f22'); R(134, 121, 4, 36, '#6a3f22'); R(76, 110, 16, 6, '#fff'); R(79, 107, 10, 3, '#a5482a'); R(112, 98, 14, 18, '#22222c'); R(114, 100, 10, 14, '#5fe0e8'); moth(119, 106, .5, 4); R(94, 111, 14, 1, '#3a2a1a');
    },
    boardroom() {
      sky(['#2a2438', '#443a58'], 0, 110); R(30, 12, 260, 60, '#6a6088'); sky(['#6fb0d8', '#f0d0b8'], 15, 69); R(0, 15, 33, 54, '#35304a'); R(287, 15, 33, 54, '#35304a'); c.save(); c.beginPath(); c.rect(33, 15, 254, 54); c.clip(); skyline(70, 41, 8, 40, '#5a6a9a', '#a8b8e0', .3); c.restore(); for (let i = 1; i < 5; i++) R(33 + i * 51, 15, 2, 54, '#6a6088');
      R(0, 110, W, 70, '#3a2f3f'); poly([[142, 84], [178, 84], [268, 180], [52, 180]], '#7a4a32'); poly([[146, 84], [174, 84], [250, 180], [70, 180]], '#9a6240');
      R(157, 76, 3, 5, '#e2ab82'); R(156, 80, 6, 4, '#2b2f77'); R(162, 77 + (blink(1) ? 0 : 1), 1, 3, '#e2ab82');
      [[134, 100], [186, 100], [116, 122], [206, 122]].forEach((p, i) => man(p[0], p[1] + 8, { skin: '#d8a880', hair: i % 2 ? '#2a2230' : '#8a8a90', top: ['#444a6a', '#6a3a4a', '#3a5a5a', '#55506a'][i], style: 1 }, { sit: 1 }));
      man(70, 168, 'l'); man(258, 168, 'q'); R(150, 128, 20, 12, '#e9e4d0'); R(168, 140, 22, 13, '#e9e4d0');
    },
    city() {
      sky(['#2a4a8a', '#7a7ac0', '#f0a08a', '#f8d8a0'], 0, 130); disc(236, 74, 16, '#fff0c0'); skyline(128, 15, 40, 92, '#4a5088', '#f8d878', .2); skyline(142, 33, 24, 72, '#262a52', '#6fe0e6', .3);
      for (let i = 0; i < 6; i++) { const x = (rnd(i) * W + T * (14 + i * 4)) % (W + 30) - 15, y = 30 + i * 11; R(x, y, 9, 3, '#22222c'); R(x - 2, y - 1, 4, 1, '#ddd'); R(x + 7, y - 1, 4, 1, '#ddd'); R(x + 3, y + 3, 3, 3, '#c9945a'); }
      R(36, 60, 66, 34, '#101222'); R(38, 62, 62, 30, '#7b3a8f'); moth(69, 77, 2, 4); R(66, 94, 6, 48, '#101222');
      R(0, 142, W, 38, '#4d5160'); R(0, 142, W, 3, '#8a8d9a'); for (let i = 0; i < 8; i++) R(i * 44 - (0), 162, 20, 2, '#e8e2c0'); man(196, 170, 'z'); man(222, 170, 'y'); R(204, 152, 8, 3, '#f5d860'); R(266, 96, 3, 50, '#22222c'); R(258, 92, 14, 7, '#dfe2ea'); R(256, 94, 3, 3, blink(1) ? '#ff3a3a' : '#701818');
    },
    warroom() {
      R(0, 0, W, H, '#0e1424'); const al = blink(2); if (al) glow(160, 0, 200, '#e02a2a', .5); R(40, 14, 240, 96, '#20304a'); R(43, 17, 234, 90, '#06182a');
      const land = [[60, 34, 44, 16], [70, 50, 24, 22], [84, 72, 14, 22], [134, 32, 34, 14], [140, 48, 28, 36], [170, 30, 70, 22], [190, 52, 34, 14], [226, 76, 26, 14]]; land.forEach(l => { for (let y = 0; y < l[3]; y += 3) for (let x = 0; x < l[2]; x += 3) if (rnd(x * 7 + y * 3 + l[0]) > .18) R(l[0] + x, l[1] + y, 2, 2, '#1f8a6a'); });
      for (let i = 0; i < 5; i++) { const p = (T * .1 + i * .06) % 1, x0 = 214 + i * 4, y0 = 40 + i * 3, x1 = 88 + i * 6, y1 = 56; for (let q = 0; q < p; q += .03) R(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - Math.sin(q * 3.14) * 26, 1, 1, '#f0736a'); R(x0 + (x1 - x0) * p - 1, y0 + (y1 - y0) * p - Math.sin(p * 3.14) * 26 - 1, 3, 3, '#fff'); }
      R(43, 17 + (T * 40 % 90), 234, 1, 'rgba(111,224,230,.4)'); R(0, 128, W, 52, '#1a2236'); for (let i = 0; i < 5; i++) { R(12 + i * 62, 124, 48, 22, '#2c3854'); R(16 + i * 62, 127, 26, 14, '#0c3040'); for (let j = 0; j < 4; j++) R(18 + i * 62, 129 + j * 3, 6 + rnd(i * j + Math.floor(T * 3)) * 14, 1, al ? '#ff8a7a' : '#6fe0e6'); } man(118, 172, 'l', { back: 1 }); man(200, 172, 'y', { back: 1 });
    },
    cocoon(open) {
      sky(['#0a0c18', '#141a30']); for (let i = 0; i < 7; i++) R(i * 50, 0, 2, 128, '#1c2338'); R(0, 128, W, 52, '#1a2036'); poly([[96, 180], [130, 128], [190, 128], [224, 180]], '#28304c');
      for (let i = 0; i < 9; i++) { const x = 60 + i * 25; c.strokeStyle = '#4d5160'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x, 60, 160, 40 + (i % 3) * 10); c.stroke(); }
      pupa(160, 78, 2.4, open === 1); R(270, 60, 30, 48, '#39405a'); R(273, 63, 24, 42, '#22283c'); R(280, 70, 10, 24, '#7a1f26'); R(281, 72 + (art.hold || 0) * 14, 8, 8, '#f04a3a'); R(283, 98, 4, 3, blink(1.5) ? '#6fd07a' : '#1f4a2a');
      const ang = open === 1 ? 0 : 1; if (ang) { c.globalAlpha = .22; poly([[118, 150], [140, 40], [186, 40]], '#fff3b8'); c.globalAlpha = 1; } man(112, 172, 'y', { back: 1 }); R(120, 150, 7, 3, '#f5d860');
      if (open === 1) { const p = (T % 3) / 3; for (let i = 0; i < 26; i++) { const a = rnd(i) * 6.28, r = ((T * .3 + rnd(i * 2)) % 1) * 150; R(160 + Math.cos(a) * r, 78 + Math.sin(a) * r * .7, 2, 2, ['#fff', '#f5d860', '#6fe0e6'][i % 3]); } R(168, 118, 60, 2, '#5b7cf0'); }
    },
    cocoonOpen() { S.cocoon(1); },
    dark() { R(0, 0, W, H, '#07080e'); R(0, 128, W, 52, '#0c0e18'); lamp(146, 130); disc(160, 60, 9, '#1a1814'); [[7, -11], [9, -3], [9, 1], [7, 9]].forEach(([w, j]) => R(160 - w * 1.6, 58 + j * 1.6, w * 3.2, 9, '#1d1a18')); const [x, y] = orbit(161, 100, 14, 1.1); moth(x, y, 1, 6); man(96, 172, 'y', { back: 1 }); },
    skyfree() { sky(['#060a2c', '#28206a', '#7a3a9a', '#e0708a'], 0, 150); stars(140, 120, 8); glow(160, 62, 110, '#8ac0ff', .4); skyMoth(160, 62, 1.8); skyline(156, 51, 10, 40, '#171a44', '#7fe8ff', .6); R(0, 152, W, 28, '#0c0e24'); R(0, 150, W, 3, '#3a3f70'); man(160, 170, 'y', { back: 1 }); },
    citydark() { sky(['#10142a', '#3a3450', '#7a5a5a'], 0, 130); skyline(130, 15, 40, 92, '#262a40', '#f8c050', .04); skyline(146, 33, 24, 70, '#14182a', '#f8c050', .05); R(196, 78, 34, 90, '#0c0e1a'); R(210, 92, 6, 5, '#fff0a0'); glow(213, 94, 24, '#ffe890', .7); R(0, 146, W, 34, '#2a2a38'); for (const x of [60, 150, 270]) { R(x, 112, 2, 40, '#0c0c14'); R(x - 3, 102, 8, 16, '#0c0c14'); R(x - 1, 108, 4, 4, blink(1, x) ? '#ffb020' : '#5a3a10'); } rain(60, 'rgba(180,190,220,.45)'); man(104, 170, 'y'); man(82, 170, 'l'); },

    e_libertarian() { sky(['#3a6ad0', '#8ac0f0', '#f8e8c0'], 0, 120); disc(264, 28, 10, '#fff8d0'); R(0, 112, W, 68, '#7ab860'); R(0, 40, 104, 140, '#182048'); for (let i = 0; i < 14; i++) { const x = 4 + rnd(i) * 90, h = 30 + rnd(i * 3) * 80; R(x, 150 - h, 9, h, '#28408a'); R(x + 3, 150 - h, 2, h, blink(2, i) ? '#6ff0ff' : '#f080e0'); } for (let y = 44; y < 180; y += 8) R(rnd(y) * 60, y, 30, 1, '#5ff0e0'); R(104, 30, 2, 150, '#fff'); for (let x = 110; x < 212; x += 24) { const h = 30 + rnd(x) * 34; R(x, 128 - h, 20, h, x % 48 ? '#d88a6a' : '#8a9ad8'); for (let y = 128 - h + 5; y < 124; y += 8) { R(x + 4, y, 4, 4, '#fff4b0'); R(x + 12, y, 4, 4, '#fff4b0'); } } R(212, 30, 2, 150, '#fff'); for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { R(222 + i * 11, 128 + j * 10, 8, 2, '#6a4a2a'); disc(226 + i * 11, 126 + j * 10, 2, (i + j) % 4 ? '#3a8a3a' : '#e84a3a'); } R(262, 92, 32, 24, '#e8d8b0'); poly([[256, 94], [278, 78], [300, 94]], '#b84a3a'); man(240, 124, 'z'); man(146, 172, 'l'); man(172, 172, { skin: '#aab8c8', hair: '#5f6f88', top: '#7f90b0', legs: '#5f6f88' }); moth(158, 60 + Math.sin(T) * 6, 2, 5); },
    e_dictator() { sky(['#a8d8f0', '#fbe6c8', '#f8c8d8']); for (let i = 0; i < 5; i++) { const x = 4 + i * 64; c.globalAlpha = 1; disc(x + 28, 132, 27, ['#9fd6e0', '#f5b8cf', '#fbe6a8', '#a8e0b8', '#c8b8f0'][i]); c.globalAlpha = 1; R(x, 132, 57, 48, '#e8f0e0'); R(x, 132, 57, 2, '#7a78b8'); if (i === 0) R(x + 16, 112, 24, 20, '#fff'); if (i === 1) { R(x + 14, 106, 22, 18, '#fff'); R(x + 17, 109, 16, 12, '#e07a9a'); } if (i === 2) poly([[x + 14, 132], [x + 28, 104], [x + 42, 132]], '#fff'); if (i === 3) { tree(x + 18, 132, 1); tree(x + 36, 132, 1.3); } if (i === 4) { R(x + 14, 124, 28, 8, '#e07a9a'); R(x + 26, 112, 3, 12, '#7a78b8'); } } R(0, 148, W, 3, '#7a78b8'); const tx = (T * 70) % 440 - 80; R(tx, 139, 70, 9, '#fff'); for (let i = 0; i < 6; i++) R(tx + 6 + i * 10, 141, 6, 3, '#7a78b8'); glow(160, 46, 70, '#ffffff', .9); moth(160, 46, 6, 1.5, { a: '#7a78b8', w: '#fff', o: '#fbe6a8', b: '#3b3a63', B: '#3b3a63' }); man(96, 176, 'a'); man(150, 176, 'l'); man(206, 176, 'y'); [96, 150, 206].forEach(x => R(x + 6, 156, 3, 1, blink(1) ? '#e07a9a' : '#fff')); },
    e_egalitarian() { sky(['#5a9ae0', '#b8e0f0', '#fbe8b8'], 0, 120); disc(60, 34, 12, '#fff6c0'); for (let i = 0; i < 5; i++) { const x = i * 66 - 6, col = ['#e88a6a', '#e8c06a', '#7ab8a8', '#d87a9a', '#8a9ae0'][i]; R(x, 58 + (i % 2) * 10, 60, 90, col); R(x, 56 + (i % 2) * 10, 60, 4, '#5a8a4a'); for (let y = 0; y < 3; y++) for (let k = 0; k < 3; k++) R(x + 8 + k * 17, 72 + y * 17, 9, 9, '#fff2c0'); tree(x + 14, 58 + (i % 2) * 10, .7); } R(0, 128, W, 52, '#8ac06a'); R(0, 128, W, 3, '#d8d0a8'); R(70, 146, 130, 5, '#a5693a'); R(78, 151, 4, 18, '#7a4a26'); R(188, 151, 4, 18, '#7a4a26'); for (let i = 0; i < 9; i++) disc(80 + i * 13, 143, 2, i % 3 ? '#e8432f' : '#f8d060'); ['a', 'z', 'l', 'q'].forEach((w, i) => man(86 + i * 32, 145, w, { sit: 1 })); const bx = 254 + Math.sin(T * 2.6) * 24, by = 112 - Math.abs(Math.cos(T * 2.6)) * 26; man(228, 172, 'y'); man(282, 172, { skin: '#e0a880', hair: '#33303a', top: '#e8b83a', legs: '#44506a' }); R(254, 140, 1, 32, '#fff'); R(bx, by, 3, 3, '#fff'); for (let i = 0; i < 12; i++) R(i * 28, 10 + Math.sin(i) * 4 + 6, 5, 6, ['#e84a5a', '#f8d060', '#5ab8e0'][i % 3]); },
    e_gatekeeper() { sky(['#0a0c26', '#1b2450', '#3a4a80'], 0, 140); stars(90, 110, 13); poly([[0, 150], [70, 90], [130, 150]], '#1a2040'); poly([[190, 150], [262, 84], [320, 150]], '#1a2040'); R(0, 146, W, 34, '#141a30'); R(108, 30, 20, 118, '#4d5672'); R(192, 30, 20, 118, '#4d5672'); R(102, 24, 116, 10, '#6a7492'); R(108, 34, 4, 114, '#6a7492'); R(192, 34, 4, 114, '#6a7492'); glow(160, 90, 50, '#ffe9a0', .35 + .15 * Math.sin(T)); for (let i = 0; i < 5; i++) R(130 + i * 14, 36, 4, 112, '#2a3350'); R(128, 88, 64, 4, '#2a3350'); moth(160, 66, 4, .8, { a: '#6a7492', w: '#dfe6ff', o: '#f5d860', b: '#2a3350', B: '#2a3350' }); lamp(40, 160); man(70, 170, 'y', { hair: '#d8d6d0' }); R(246, 148, 14, 14, '#a9abb3'); R(249, 151, 8, 4, '#1b2a6b'); R(250, 158, 5, 4, '#fff'); R(252, 144 - (T * 5 % 6), 1, 3, '#fff'); },
    e_protector() { sky(['#28305a', '#5a5a8a', '#c88a8a'], 0, 130); skyline(130, 77, 20, 70, '#2a2f55', '#ffd878', .35); R(0, 128, W, 52, '#3a3f55'); R(30, 88, 92, 48, '#5a4a4a'); R(24, 82, 104, 8, '#a84a4a'); R(38, 96, 34, 26, '#ffe8a8'); R(84, 96, 24, 40, '#3a2a2a'); man(74, 148, 'l'); man(100, 148, { skin: '#d8a880', hair: '#2a2230', top: '#5a7ab0', legs: '#33405a' }); rain(80, 'rgba(200,210,240,.5)'); R(214, 146, 40, 4, '#7a5a3a'); R(218, 150, 3, 14, '#5a3f28'); R(246, 150, 3, 14, '#5a3f28'); man(234, 150, 'z', { sit: 1 }); R(228, 140, 12, 7, '#f4f0dc'); c.globalAlpha = .16 + .08 * Math.sin(T * .8); moth(160, 60, 11, .6, { a: '#fff', w: '#ffe9b8', o: '#fff', b: '#fff', B: '#fff' }); c.globalAlpha = 1; R(290, 90, 2, 58, '#1a1c2a'); R(284, 88, 14, 4, '#1a1c2a'); glow(291, 96, 26, '#ffe89a', .8); },
    e_enslaved() { sky(['#181018', '#3a2230']); R(0, 134, W, 46, '#2a1a22'); poly([[128, 134], [192, 134], [236, 180], [84, 180]], '#a82a34'); R(96, 14, 128, 122, '#5a5a68'); R(102, 20, 116, 116, '#3a3a48'); R(159, 20, 2, 116, '#22222c'); glow(160, 134, 60, '#ffe08a', .5 + .2 * Math.sin(T * 1.5)); R(104, 132, 112, 3, '#fff0b0'); for (let i = 0; i < 12; i++) { const x = 118 + (i % 4) * 26, y = 32 + (i / 4 | 0) * 30; R(x - 1, y - 5, 9, 6, '#c9a03a'); R(x + 1, y - 3, 5, 4, '#3a3a48'); R(x - 3, y, 13, 11, '#e8c04a'); R(x + 3, y + 3, 2, 4, '#5a3a10'); } for (const x of [22, 58, 252, 288]) { R(x, 60, 12, 74, '#c9a03a'); R(x - 3, 56, 18, 5, '#f0d070'); R(x - 3, 130, 18, 5, '#f0d070'); } R(140, 138 + (T * 6 % 14), 12, 7, '#f6f0dc'); man(116, 176, 'y', { back: 1, top: '#5a4a6a' }); man(208, 176, 'l'); },
    e_conquerors() { sky(['#78b8e8', '#c8e8f0', '#f8f0d0'], 0, 130); disc(70, 36, 11, '#fffbe0'); for (let i = 0; i < 9; i++) { const x = i * 38 - 6, h = 30 + rnd(i + 3) * 56, k = Math.min(1, Math.max(0, (T % 40) / 24 - i * .06)); R(x, 134 - h * (1 - k), 32, h * (1 - k), '#8a93a8'); for (let y = 0; y < h * (1 - k) - 6; y += 7) for (let q = 0; q < 4; q++) R(x + 3 + q * 7, 134 - h * (1 - k) + 4 + y, 4, 3, '#b8c4d8'); if (k > .02) for (let q = 0; q < 6; q++) { const Y = 134 - h * (1 - k) - rnd(q + i + Math.floor(T * 6)) * 14; R(x + rnd(q * 3 + Math.floor(T * 6)) * 32, Y, 2, 2, '#4a5470'); } } R(0, 132, W, 48, '#d8d8d0'); for (let x = 0; x < W; x += 16) R(x, 132, 1, 48, '#c0c2bc'); for (let y = 132; y < H; y += 12) R(0, y, W, 1, '#c0c2bc'); desk(162, '#6a4a34'); lamp(222, 164); R(120, 154, 18, 9, '#e9e4d0'); R(150, 152, 9, 11, '#d6d2c4'); for (let i = 0; i < 24; i++) { const x = (rnd(i) * 360 + T * 18) % 360 - 20, y = 14 + rnd(i * 3) * 60 + Math.sin(T * 2 + i) * 4; R(x, y, 3, 2, '#22283c'); R(x - 1, y - (blink(6, i) ? 1 : 0), 1, 1, '#22283c'); R(x + 3, y - (blink(6, i) ? 1 : 0), 1, 1, '#22283c'); } },
    e_descendants() { sky(['#0c1040', '#4a3a9a', '#e07a8a', '#f8c880'], 0, 146); stars(100, 90, 23); for (let i = 0; i < 26; i++) { const p = (T * .05 + rnd(i)) % 1, x = 60 + rnd(i * 3) * 220 + Math.sin(T * .7 + i) * 10; moth(x, 150 - p * 160, p < .4 ? 1.5 : 1, 5, { a: '#ffd890', w: '#fff', o: '#ffb0d0', b: '#fff', B: '#fff' }); } R(0, 142, W, 38, '#33284a'); poly([[0, 146], [80, 134], [170, 144], [W, 136], [W, 180], [0, 180]], '#3f3158'); man(110, 168, 'y', { hair: '#eceae4', sit: 1 }); R(98, 158, 24, 14, '#8a5a3a'); R(98, 144, 3, 26, '#8a5a3a'); man(152, 170, { skin: '#c8d8e8', hair: '#8aa0c0', top: '#e8eef8', legs: '#8aa0c0' }); man(176, 170, { skin: '#c8d8e8', hair: '#8aa0c0', top: '#f0b8c8', legs: '#8aa0c0' }); R(161, 156, 5, 5, '#ffe08a'); glow(163, 158, 18, '#ffe08a', .8); },
    e_zookeeper() { R(0, 0, W, H, '#18142c'); for (let i = 0; i < 5; i++) { const x = 30 + i * 66 + Math.sin(T * .5 + i) * 6; disc(x, 172, 15, '#4a3a7a'); R(x - 6, 164, 3, 5, '#9affe0'); R(x + 3, 164, 3, 5, '#9affe0'); R(x, 146, 1, 12, '#4a3a7a'); disc(x, 145, 2, '#f7a0e0'); } R(24, 10, 272, 136, '#a8b8d8'); R(28, 14, 264, 128, '#3a4668'); sky(['#6ab0e0', '#c8e0f0'], 18, 60); R(0, 18, 28, 42, '#18142c'); R(292, 18, 28, 42, '#18142c'); R(24, 18, 4, 42, '#a8b8d8'); R(292, 18, 4, 42, '#a8b8d8'); for (let i = 0; i < 3; i++) { const x = 34 + (i * 84 + T * 14) % 236; R(x, 26 + i * 7, 18, 5, '#fff'); R(x + 4, 23 + i * 7, 9, 4, '#fff'); } R(28, 60, 264, 82, '#c0a888'); R(28, 60, 264, 2, '#8a7458'); R(130, 104, 74, 5, '#7a5236'); R(134, 109, 4, 26, '#5a3a24'); R(196, 109, 4, 26, '#5a3a24'); crt(140, 58, .9, (x, y) => egg(x, y, .9)); lamp(190, 106); man(92, 138, 'z'); man(236, 138, 'l'); man(166, 142, 'y', { back: 1 }); for (let i = 0; i < 4; i++) R(40 + i * 5, 20, 2, 120, 'rgba(255,255,255,.18)'); R(118, 148, 84, 12, '#e8c04a'); for (let i = 0; i < 12; i++) R(123 + i * 6, 152, 4, 4, i % 4 ? '#5a3a10' : '#e8c04a'); },
    e_1984() { sky(['#1a0c0c', '#4a1818', '#2a1010'], 0, 140); for (let i = 0; i < 6; i++) { R(i * 56 - 4, 30 + (i % 2) * 12, 46, 120, '#2a2222'); for (let y = 0; y < 10; y++) for (let k = 0; k < 4; k++) R(i * 56 + 2 + k * 10, 38 + (i % 2) * 12 + y * 10, 5, 5, rnd(i * 9 + y * 3 + k) > .7 ? '#c9c2b4' : '#140e0e'); } R(108, 12, 104, 70, '#0c0808'); R(112, 16, 96, 62, '#8f1d1d'); const lx = Math.sin(T * .7) * 14; [[10, -14], [22, -10], [32, -5], [36, 0], [32, 5], [22, 10], [10, 14]].forEach(([w, j]) => R(160 - w, 45 + j, w * 2, 6, '#d8d0c0')); disc(160 + lx, 48, 11, '#0c0808'); disc(160 + lx, 48, 5, '#e23b2e'); R(158 + lx, 44, 3, 3, '#fff'); R(0, 146, W, 34, '#1a1414'); c.globalAlpha = .28; const sx = 160 + Math.sin(T * .5) * 120; poly([[160, 84], [sx + 30, 180], [sx - 30, 180]], '#fff0d0'); c.globalAlpha = 1; for (let i = 0; i < 9; i++) { const x = (i * 40 + T * 9) % 360 - 20; man(x, 172, { skin: '#aaa098', hair: '#1a1414', top: '#4f4844', legs: '#332c2a' }, { walk: 1 }); R(x - 3, 141, 7, 2, blink(1, i * .3) ? '#ff3a2a' : '#701414'); } for (const x of [40, 270]) { R(x, 90, 2, 60, '#0c0808'); R(x - 6 + Math.sin(T + x) * 2, 86, 14, 6, '#c9c2b4'); R(x - 7 + Math.sin(T + x) * 2, 88, 2, 2, '#ff3a2a'); } },
    e_reversion() { sky(['#2a3a5a', '#8a7a8a', '#e8c080'], 0, 120); disc(250, 52, 13, '#fff0c0'); poly([[0, 122], [90, 62], [180, 122]], '#4a5a5a'); poly([[120, 122], [230, 74], [330, 122]], '#5a6a5a'); R(0, 118, W, 62, '#7a8a4a'); for (let j = 0; j < 5; j++) R(0, 128 + j * 11, W, 2, '#5a6a34'); for (const [x, s] of [[36, 1], [86, .8], [260, 1.1]]) { R(x - 20 * s, 118 - 22 * s, 40 * s, 26 * s, '#c8a878'); poly([[x - 26 * s, 118 - 20 * s], [x, 118 - 42 * s], [x + 26 * s, 118 - 20 * s]], '#6a4a2a'); R(x - 5, 118 - 12 * s, 9, 14 * s, '#3a2a1a'); R(x + 9 * s, 118 - 16 * s, 6, 6, '#fff0a0'); for (let i = 0; i < 4; i++) R(x - 12 * s + Math.sin(T + i) * 3, 118 - 44 * s - (T * 6 + i * 8) % 30, 3, 3, 'rgba(230,230,220,.5)'); } tree(130, 122, 1.8, '#3a5a34', '#6a8a4a'); tree(190, 118, 1.4, '#3a5a34', '#6a8a4a'); man(166, 170, 'y', { hair: '#dcd8cc' }); man(214, 172, { skin: '#e8b890', hair: '#4a2a1a', top: '#d8b0a0', legs: '#8a6a5a', style: 3 }); R(202, 158, 5, 4, '#2a2a2a'); R(207, 158, 4, 4, '#ddd'); R(136, 160, 16, 12, '#6a4a2a'); R(142, 151, 5, 9, '#fff0a0'); glow(144, 154, 26, '#ffe08a', .8); const [x, y] = orbit(144, 146, 14, 2.2); moth(x, y, 1, 11); },
    e_selfdestruct() { sky(['#38302e', '#6a5a54', '#a8806a', '#c88a60'], 0, 140); glow(214, 60, 90, '#ffb060', .6); [[34, -34], [44, -28], [48, -20], [44, -12], [30, -6]].forEach(([w, j]) => R(214 - w + Math.sin(T * .6 + j) * 2, 66 + j, w * 2, 8, j < -20 ? '#c8b8a8' : '#8a7468')); R(204, 66, 20, 74, '#8a7468'); R(208, 66, 8, 74, '#c8a88a'); R(190, 104, 48, 5, '#a89080'); for (let i = 0; i < 10; i++) { const x = i * 34 - 6, h = 16 + rnd(i + 60) * 46; poly([[x, 142], [x, 142 - h], [x + 8, 142 - h + 8], [x + 14, 142 - h - 5], [x + 21, 142 - h + 12], [x + 26, 142 - h * .5], [x + 26, 142]], '#2a2626'); for (let y = 0; y < h - 10; y += 8) R(x + 4 + (y % 3) * 4, 142 - y - 8, 4, 4, '#4a4240'); } R(0, 140, W, 40, '#3a3432'); R(118, 142, 58, 34, '#4a4642'); crt(120, 126, 1, (x, y) => { if (T % 9 < 5) egg(x, y, 1, '#c8c0b0'); }, '#141212'); for (let i = 0; i < 90; i++) R((rnd(i) * W + Math.sin(T * .6 + i) * 10), (rnd(i * 3) * H + T * 14 * (rnd(i) + .4)) % H, 1 + (i % 7 === 0), 1, '#d8d0c8'); }
  };

  /* portraits, 40x40 */
  function portrait(ctx, who, o = {}) {
    c = ctx; T = o.t || 0; c.clearRect(0, 0, 40, 40);
    const ch = art.chapter, k = CAST[who], bg = { m: '#10183a', s: '#0d2a1c', y: '#4a5a8a', q: '#a8842a', l: '#2a6a60', z: '#4a5a7a', a: '#c88a5a' }[who];
    R(0, 0, 40, 40, bg);
    if (who === 's') { R(6, 8, 28, 20, '#b9b39c'); R(9, 11, 22, 14, '#08180f'); R(11, 14, 10, 1, '#8dff9a'); R(11, 17, 14, 1, '#8dff9a'); if (blink(2)) R(11, 20, 3, 2, '#8dff9a'); R(14, 28, 12, 4, '#8d8772'); R(10, 32, 20, 3, '#b9b39c'); }
    else if (who === 'm') { if (ch === 1) { R(0, 0, 40, 40, '#0d2a1c'); egg(20, 20, 2); } else if (ch === 2) larva(17, 21, 1); else if (ch === 3) pupa(20, 21, 1.1); else { glow(20, 20, 24, '#6a90ff', .6); moth(20, 21, 2, 4); } if (o.off) R(0, 0, 40, 40, 'rgba(0,0,0,.8)'); }
    else {
      const talk = o.talk && blink(7), e = Math.floor(T * 1.3 + who.charCodeAt(0)) % 6 ? 3 : 1;
      R(6, 32, 28, 8, k.top); R(16, 28, 8, 6, k.skin); R(10, 9, 20, 21, k.skin); R(9, 15, 1, 6, k.skin); R(30, 15, 1, 6, k.skin);
      R(9, 5, 22, 7, k.hair); R(9, 9, 3, 8, k.hair); R(28, 9, 3, 8, k.hair);
      if (k.style === 1) { R(12, 11, 8, 3, k.hair); R(13, 24, 1, 1, '#c9945a'); }
      if (k.style === 2) { R(12, 4, 16, 3, k.hair); R(17, 32, 6, 3, '#fff'); R(19, 33, 2, 7, k.tie); }
      if (k.style === 3) { R(6, 9, 5, 24, k.hair); R(29, 9, 5, 24, k.hair); R(12, 16, 7, 6, '#22222c'); R(21, 16, 7, 6, '#22222c'); R(13, 17, 5, 4, k.skin); R(22, 17, 5, 4, k.skin); R(19, 18, 2, 1, '#22222c'); }
      if (k.style === 4) { R(7, 4, 26, 6, '#26345c'); R(10, 1, 20, 4, '#26345c'); R(6, 10, 28, 2, '#17203c'); R(18, 4, 4, 4, '#e8c04a'); R(12, 24, 16, 2, '#c9c6bd'); }
      if (k.style === 5) { R(15, 0, 10, 6, k.hair); R(7, 10, 4, 12, k.hair); R(29, 10, 4, 12, k.hair); R(12, 23, 2, 1, '#d88a6a'); R(26, 23, 2, 1, '#d88a6a'); }
      R(14, 18, 2, e, '#1a1418'); R(24, 18, 2, e, '#1a1418'); if (k.style !== 3) { R(13, 15, 4, 1, k.hair); R(23, 15, 4, 1, k.hair); }
      R(19, 20, 2, 3, 'rgba(120,60,30,.35)'); R(17, 26, 6, talk ? 3 : 1, '#7a2f2a');
    }
    quantize(c, 40, 40, art.palette, art.palette === 'full' ? null : 14);
  }

  const ENDPAL = { e_libertarian: 'full', e_dictator: 'pastel', e_egalitarian: 'full', e_gatekeeper: 'ega', e_protector: 'full', e_enslaved: 'ega', e_conquerors: 'full', e_descendants: 'full', e_zookeeper: 'full', e_1984: 'red', e_reversion: 'gb', e_selfdestruct: 'ash' };
  const art = window.ART = {
    W, H, chapter: 1, palette: 'gb', hold: 0, scenes: S,
    paletteFor(scene, ch) { return ENDPAL[scene] || (scene === 'title' ? 'ega' : scene === 'citydark' ? 'ega' : ['gb', 'gb', 'cga', 'ega', 'full'][ch]); },
    draw(ctx, scene, t) { c = ctx; T = t; c.imageSmoothingEnabled = false; c.globalAlpha = 1; (S[scene] || S.office)(); quantize(c, W, H, art.palette); },
    portrait
  };
})();
