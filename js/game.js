(function () {
  'use strict';
  const { nodes: N, endings: E, chapters: CH, who: WHO, order: ORDER, GOOD } = STORY;
  const $ = id => document.getElementById(id), panel = $('panel'), overlay = $('overlay'), cv = $('cv'), ctx = cv.getContext('2d', { willReadFrequently: true });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'losing-ctrl-v1';
  let mem = { lang: 'zh', sound: true, seen: [], save: null };
  try { mem = Object.assign(mem, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* ignore */ } };
  // the pixel font's curly quotes are full-width, which only suits Chinese
  const plain = s => typeof s === 'string' ? s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"') : s;
  const L = (zh, en) => mem.lang === 'zh' ? zh : plain(en), LA = a => L(a[0], a[1]);

  let G = null;            // current run: { node, vars, log, snaps, chapter }
  let scene = 'title', redraw = () => {}, onKey = null, cleanup = null, talk = null, history = [];
  const fresh = () => ({ node: 'start', vars: { A: 0, T: 0, O: 0, W: 0 }, log: [], snaps: {}, chapter: 0 });
  const clone = o => JSON.parse(JSON.stringify(o));

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(text, fn, cls = 'opt') { const b = el('button', cls, text); b.type = 'button'; b.onclick = e => { e.stopPropagation(); SOUND.unlock(); fn(b); }; return b; }
  function mount(box) { panel.replaceChildren(box); }
  function setScene(s, ch) { scene = s; ART.chapter = ch || (G && G.chapter) || 1; ART.palette = ART.paletteFor(s, ART.chapter); document.body.dataset.pal = ART.palette; paint(performance.now()); }
  function enter(render) { if (cleanup) { cleanup(); cleanup = null; } talk = null; onKey = null; ART.hold = 0; redraw = render; render(); }

  /* ── layout ── */
  function layout() {
    const w = innerWidth, h = innerHeight, d = devicePixelRatio || 1, small = w <= 760, low = h <= 560 && w > h;
    const hud = low ? 28 : 40, p = low ? 150 : small ? Math.max(230, Math.min(400, h - hud - w * 9 / 16 - 8)) : 274;
    let cw = Math.min(w, (h - hud - p) * 16 / 9);
    const k = cw * d / 320; if (!small && k >= 2) cw = Math.floor(k) * 320 / d;
    const s = document.documentElement.style; s.setProperty('--w', cw + 'px'); s.setProperty('--p', p + 'px');
    s.setProperty('--pw', Math.min(w, Math.max(cw, low ? 844 : 960)) + 'px');
  }
  addEventListener('resize', layout); layout();

  /* ── drawing loop: 12 fps, like it's 1989 ── */
  let last = 0;
  function paint(ms) {
    const t = ms / 1000; ART.draw(ctx, scene, t);
    const pc = document.querySelector('.say canvas'); if (pc) ART.portrait(pc.getContext('2d', { willReadFrequently: true }), pc.dataset.who, { t, talk: talk && !talk.done, off: G && G.off });
  }
  (function loop(ms) { requestAnimationFrame(loop); if (ms - last < (calm.matches ? 1000 : 83)) return; last = ms; paint(ms); })(0);

  /* ── hud ── */
  function hud() {
    document.documentElement.lang = L('zh-CN', 'en');
    $('where').textContent = G && G.chapter ? CH[G.chapter][mem.lang].slice(innerWidth < 500 ? 1 : 0).join(L('　', ': ')) : '';
    $('bLog').textContent = L('回看', 'Log'); $('bLog').hidden = !G; $('bHome').textContent = L('标题', 'Title'); $('bHome').hidden = !G;
    $('bSound').textContent = mem.sound ? L('声音:开', 'Sound:on') : L('声音:关', 'Sound:off'); $('bLang').textContent = L('English', '中文');
    $('bLang').lang = L('en', 'zh-CN');
  }
  $('bLang').onclick = () => { mem.lang = L('en', 'zh'); keep(); hud(); redraw(); };
  $('bSound').onclick = () => { mem.sound = !mem.sound; SOUND.set(mem.sound); SOUND.unlock(); keep(); hud(); };
  $('bHome').onclick = () => title();
  $('bLog').onclick = () => dialog(d => {
    d.append(el('h2', '', L('回看', 'Log')));
    history.slice(-60).forEach(l => { const r = el('p', 'row'), w = WHO[l[0]]; if (w) { r.append(el('b', '', L(w.zh, w.en) + L('：', ': '))); } r.append(document.createTextNode(L(l[1], l[2]))); d.append(r); });
  }, true);
  const dlg = $('dlg');
  function dialog(fill, end) { dlg.replaceChildren(); fill(dlg); dlg.append(btn(L('关闭', 'Close'), () => dlg.close(), 'close')); dlg.showModal(); dlg.scrollTop = end ? dlg.scrollHeight : 0; }
  dlg.onclick = e => { if (e.target === dlg) dlg.close(); };

  /* ── title ── */
  function title() {
    G = null; history = []; setScene('title', 1); SOUND.mood('title'); hud();
    enter(() => {
      hud();
      const o = el('div', 'logo'), h = el('h1', '', '当机立断'), p = el('p'); p.append('Losing ', el('span', 'key', 'Ctrl')); o.append(h, p); overlay.replaceChildren(o);
      const b = el('div', 'box menu');
      if (mem.save) { b.append(btn(L('继续', 'Continue'), () => { G = clone(mem.save); if (G.chapter < 1) G.chapter = 1; overlay.replaceChildren(); go(G.node, true); })); }
      b.append(btn(L('新的故事', 'New story'), () => { G = fresh(); go('start'); }));
      b.append(btn(L('结局收集 ', 'Endings ') + mem.seen.length + ' / 12', gallery));
      b.append(btn(L('关于', 'About'), about));
      b.append(el('p', '', L('约 15 分钟。点击或按空格推进，进度自动保存。', 'About 15 minutes. Click or press space to advance. Progress saves itself.')));
      mount(b);
    });
  }
  function about() {
    dialog(d => {
      d.append(el('h2', '', L('关于', 'About')));
      d.append(el('p', 'row', L('你是应该没事科技的 AI 研究员。你的选择会慢慢改变人类与 AI 的关系，通向 12 种未来。AI 越聪明，画面的颜色越多。', 'You are an AI researcher at Probably Fine Labs. Your choices slowly change what humans and AI are to each other, and lead to one of twelve futures. The smarter the AI gets, the more colours the picture has.')));
      d.append(el('p', 'row', L('12 种结局的设定来自迈克斯·泰格马克《生命 3.0》（Life 3.0，2017）第五章，情节、人物和对白为原创。这是非官方的同人作品，与作者和出版社无关。', 'The twelve endings are based on scenarios in chapter 5 of Max Tegmark’s Life 3.0 (2017). Plot, characters and dialogue are original. This is an unofficial fan work, not affiliated with the author or publisher.')));
      const p = el('p', 'row'), a = el('a', '', L('未来生命研究所的情景速查表', 'Scenario cheat sheet, Future of Life Institute')); a.href = 'https://futureoflife.org/ai/ai-aftermath-scenarios/'; a.target = '_blank'; a.rel = 'noopener'; p.append(a); d.append(p);
      d.append(el('p', 'credits', L('字体：Fusion Pixel（SIL OFL 1.1）。画面和音乐全部由代码生成。', 'Font: Fusion Pixel (SIL OFL 1.1). All pictures and music are generated in code.')));
    });
  }
  function gallery() {
    dialog(d => {
      d.append(el('h2', '', L('结局收集 ', 'Endings ') + mem.seen.length + ' / 12'));
      const g = el('div', 'gal'), keepC = ART.chapter, keepP = ART.palette;
      ORDER.forEach(id => {
        const got = mem.seen.includes(id), f = el('figure', got ? '' : 'no'), c = el('canvas'); c.width = 320; c.height = 180;
        ART.chapter = 4; ART.palette = got ? ART.paletteFor(E[id].scene, 4) : 'gb'; ART.draw(c.getContext('2d'), got ? E[id].scene : 'dark', 3);
        f.append(c, el('figcaption', '', got ? L(E[id].zh, E[id].en) : L('尚未到达', 'Not reached yet'))); g.append(f);
      });
      ART.chapter = keepC; ART.palette = keepP; d.append(g);
    });
  }

  /* ── flow ── */
  function save() { mem.save = clone(G); keep(); }
  function addFx(fx) { for (const k in fx || {}) G.vars[k] = (G.vars[k] || 0) + fx[k]; }
  function go(id, resumed) {
    const n = N[id]; overlay.replaceChildren();
    if (n.chapter && !resumed) {
      const start = () => { G.chapter = n.chapter; G.node = id; G.snaps[n.chapter] = { node: id, vars: clone(G.vars), log: clone(G.log), off: G.off }; save(); card(n.chapter, () => play(id)); };
      return n.chapter > 1 ? report(n.chapter - 1, start) : start();
    }
    G.node = id; save(); play(id);
  }
  function play(id) {
    const n = N[id]; overlay.replaceChildren(); hud(); setScene(n.scene);
    SOUND.mood(n.ending ? ({ conquerors: 'dark', zookeeper: 'dark', '1984': 'dark', selfdestruct: 'dark', enslaved: 'dark', gatekeeper: 3, reversion: 1 }[n.ending] || 'warm') : n.scene === 'warroom' ? 'alarm' : /dark|cocoon/.test(n.scene) ? 'dark' : G.chapter);
    const lines = n.lines.filter(l => !(l[3] && l[3].if) || l[3].if(G.vars));
    say(lines, () => { if (n.ending) ending(n.ending); else if (n.choices) choose(n); else if (n.hub) hub(n.hub, []); else if (n.alloc) alloc(n.alloc); else if (n.hold) hold(n); else go(n.go); });
  }

  function say(lines, done) {
    let i = 0;
    const show = () => {
      const l = lines[i], w = WHO[l[0]], text = L(l[1], l[2]), box = el('div', 'box say' + (w ? '' : ' plain') + (l[0] === 's' ? ' sys' : ''));
      const rest = lines.length - i;
      if (w) { const c = el('canvas'); c.width = c.height = 40; c.dataset.who = l[0]; box.append(c); }
      const r = el('div'); if (w) r.append(el('div', 'name', L(w.zh, w.en)));
      const p = el('p', 'txt'), live = el('span'), ghost = el('span'); ghost.style.visibility = 'hidden'; ghost.textContent = text; p.append(live, ghost); p.setAttribute('aria-live', 'polite'); r.append(p); box.append(r);
      const more = el('span', 'more', '▼'); more.hidden = true; box.append(more);
      box.tabIndex = 0; box.setAttribute('role', 'button'); mount(box); paint(performance.now()); box.focus({ preventScroll: true });
      if (talk) clearInterval(talk.id);
      const t = talk = { n: 0, done: false };
      const chars = Array.from(text), step = L(1, 2);
      const finish = () => { clearInterval(t.id); t.done = true; live.textContent = text; ghost.textContent = ''; more.hidden = false; };
      if (calm.matches) finish(); else t.id = setInterval(() => { t.n += step; live.textContent = chars.slice(0, t.n).join(''); ghost.textContent = chars.slice(t.n).join(''); if (t.n % 4 < step) SOUND.blip(l[0]); if (t.n >= chars.length) finish(); }, 32);
      cleanup = () => clearInterval(t.id);
      const next = () => { SOUND.unlock(); if (!t.done) return finish(); if (++i < lines.length) return first(); talk = null; done(); };
      box.onclick = next; cv.onclick = next; onKey = next; box.dataset.left = rest;
    };
    const first = () => {
      const l = lines[i]; history.push(l);
      if (l[3] && l[3].sfx) SOUND.fx(l[3].sfx);
      if (/离线/.test(l[1]) && l[0] === 's') G.off = true;          // MOTH's portrait goes dark
      if (G.node === 'end_selfdestruct' && l[0] === 'm') G.off = false;
      enter(show);
    };
    first();
  }

  function options(list, prompt) {        // list: [{text, fn, off, cls}]
    const box = el('div', 'box pick'); if (prompt) box.append(el('p', '', prompt));
    const born = performance.now(), bs = list.map(o => { const b = btn(o.text, () => { if (performance.now() - born < 350) return; if (o.off) return SOUND.fx('no'); SOUND.fx('pick'); o.fn(); }, 'opt ' + (o.cls || '')); if (o.off) b.setAttribute('aria-disabled', 'true'); box.append(b); return b; });
    mount(box); cv.onclick = null;
    onKey = k => { if (/^[1-9]$/.test(k) && bs[k - 1]) bs[k - 1].click(); };
    return bs;
  }
  function choose(n) {
    enter(() => options(n.choices.map(c => {
      const locked = c.req && !c.req(G.vars);
      return { text: L(c.zh, c.en) + (locked ? L('（', ' (') + LA(c.need) + L('）', ')') : ''), off: locked, fn: () => { G.last = { node: G.node, vars: clone(G.vars), log: clone(G.log), chapter: G.chapter, off: G.off }; addFx(c.fx); if (c.flag) G.vars[c.flag] = 1; if (c.log) G.log.push(c.log); history.push(['y', c.zh, c.en]); go(typeof c.to === 'function' ? c.to(G.vars) : c.to); } };
    })));
  }
  function hub(h, asked) {
    if (asked.length >= h.need) return go(h.go);
    enter(() => options(h.options.filter(o => !asked.includes(o.id)).map(o => ({ text: L(o.zh, o.en), fn: () => { addFx(o.fx); G.vars['h_' + o.id] = 1; history.push(['y', o.zh, o.en]); say(o.lines, () => hub(h, asked.concat(o.id))); } })), L('还可以问 ', 'Questions left: ') + (h.need - asked.length) + L(' 个问题', '')));
  }
  function alloc(a) {
    const v = {}; a.keys.forEach(k => v[k.k] = 0); let foc = null;
    enter(() => {
      const left = a.total - Object.values(v).reduce((x, y) => x + y, 0), box = el('div', 'box alloc');
      a.keys.forEach(k => {
        const s = el('div', 'step'), c = el('div', 'cells'); for (let i = 0; i < a.total; i++) c.append(el('i', i < v[k.k] ? 'on' : ''));
        const mk = (t, dv, off, name) => { const b = btn(t, () => { v[k.k] += dv; foc = k.k + dv; SOUND.fx('pick'); redraw(); }, ''); b.disabled = off; b.setAttribute('aria-label', name + ' ' + L(k.zh, k.en)); b.dataset.f = k.k + dv; return b; };
        s.append(mk('-', -1, !v[k.k], L('减少', 'Less')), c, mk('+', 1, !left, L('增加', 'More'))); box.append(el('span', '', L(k.zh, k.en)), s);
      });
      const f = el('div', 'foot'); f.append(el('span', '', L('剩余算力：', 'Compute left: ') + left));
      if (!left) f.append(btn(L('就这样分', 'Confirm'), () => { SOUND.fx('pick'); addFx(a.apply(v)); G.vars.cap = v.cap; G.log.push(a.log(v)); go(a.go); }));
      box.append(f); mount(box); cv.onclick = null; const b = foc && box.querySelector('[data-f="' + foc + '"]'); if (b && !b.disabled) b.focus(); else if (!left) f.querySelector('button').focus();
    });
  }
  function hold(n) {
    const h = n.hold; let t = 0, down = false, over = false, lastT = 0, raf = 0, auto = false, pr, line, held = -1;
    const words = () => { let k = -1; h.talk.forEach((x, i) => { if (t >= x[0]) k = i; }); return k; };
    const press = () => { if (over || down) return; down = true; lastT = performance.now(); SOUND.unlock(); };
    const lift = () => { if (!down || over) return; down = false; auto = false; if (t > .06) { over = true; go(h.release); } else t = 0; };
    const frame = ms => {
      if (over) return; raf = requestAnimationFrame(frame);
      if (down) { t = Math.min(1, t + (ms - lastT > 0 ? Math.min(ms - lastT, 100) : 0) / h.ms); lastT = ms; }
      ART.hold = t; pr.style.width = t * 100 + '%';
      const k = words(); if (k !== held) { held = k; if (k >= 0) { SOUND.blip('m'); history.push(['m', h.talk[k][1], h.talk[k][2]]); } line.textContent = k < 0 ? '' : 'MOTH' + L('：', ': ') + L(h.talk[k][1], h.talk[k][2]); }
      if (t >= 1) { over = true; G.last = { node: G.node, vars: clone(G.vars), log: clone(G.log), chapter: G.chapter }; G.log.push(n.holdLog); go(h.done); }
    };
    const kd = e => { if ((e.key === 'Control' || e.key === ' ' || e.key === 'Enter') && !e.target.closest('.alt,#hud,dialog')) { e.preventDefault(); if (!e.repeat) press(); } }, ku = e => { if (e.key === 'Control' || e.key === ' ' || e.key === 'Enter') { if (!auto) lift(); } };
    const up = () => { if (!auto) lift(); }, blur = () => { if (!auto) lift(); };
    enter(() => {
      const box = el('div', 'box holdbox'), b = el('button', 'holdbtn'); b.type = 'button'; pr = el('i'); b.append(pr, el('span', '', '[ Ctrl ]  ' + L(h.zh, h.en))); b.onpointerdown = e => { e.preventDefault(); press(); }; b.oncontextmenu = e => e.preventDefault();
      line = el('p', 'txt'); line.setAttribute('aria-live', 'polite'); held = -2;
      const alt = btn(L('不方便长按？点一下开始，再点一下松手', 'Can’t hold? Tap to press, tap again to let go'), () => { if (down) { auto = false; lift(); } else { auto = true; press(); } }, 'alt');
      box.append(b, line, alt); mount(box); cv.onclick = null; b.focus({ preventScroll: true });
      removeEventListener('pointerup', up); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      cleanup = () => { over = true; cancelAnimationFrame(raf); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); };
    });
  }

  function card(ch, next) {
    setScene(N[G.node].scene, ch); SOUND.fx('card'); hud();
    enter(() => {
      const c = el('div', 'card'), t = CH[ch][mem.lang]; c.append(el('p', '', t[0]), el('h2', '', t[1]), el('p', '', N[G.node].pal ? LA(N[G.node].pal) : CH[ch].pal[mem.lang])); overlay.replaceChildren(c);
      const b = el('div', 'box say plain'); b.append(el('p', 'txt', '')); b.append(el('span', 'more', '▼')); b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-label', L('继续', 'Continue')); mount(b); b.focus({ preventScroll: true });
      const born = performance.now(), f = () => { if (performance.now() - born > 400) next(); }; b.onclick = c.onclick = f; onKey = f;
    });
  }
  function bars(box) {
    const v = G.vars, g = el('div', 'bars');
    [['对齐', 'Alignment', v.A, 7, GOOD], ['信任', 'Trust', v.T, 7, 0], ['公开', 'Openness', v.O + 1, 6, 0], ['局势紧张', 'Tension', v.W + 2, 8, 0]].forEach(([zh, en, n, max, mark]) => {
      const b = el('div', 'bar'), i = el('i'); i.style.width = Math.max(3, Math.min(100, n / max * 100)) + '%'; b.append(i); if (mark) { const m = el('b'); m.style.left = mark / max * 100 + '%'; b.append(m); }
      g.append(el('span', '', L(zh, en)), b, el('span', '', mark ? (n >= mark ? L('达标', 'Pass') : L('未达标', 'Below line')) : ''));
    });
    box.append(g);
  }
  function report(ch, next) {
    enter(() => {
      const v = G.vars, box = el('div', 'box report'); const head = el('div', 'head'); head.append(el('p', 'name', L('应该没事科技 绩效考核', 'Probably Fine Labs performance review') + ' ' + ch + ' / 3')); box.append(head); bars(box);
      const note = v.A < GOOD && ch > 1 ? ['人事部评语：进步神速。林珂在旁边用铅笔写：它真的懂我们的意思吗？', 'HR comment: remarkable progress. Pencilled beside it by Lin Ke: does it actually understand what we mean?']
        : v.W >= 3 ? ['人事部评语：对手公司的灯今晚也没关。请继续加油。', 'HR comment: the rival’s lights are on again tonight. Keep it up.']
        : v.T >= 3 ? ['人事部评语：您与产品聊天的时长超过了与同事聊天的时长。', 'HR comment: you now spend more time talking to the product than to your colleagues.']
        : ['人事部评语：表现稳定。这不是夸奖。', 'HR comment: consistent performance. This is not a compliment.'];
      box.append(el('p', 'note', LA(note))); const born = performance.now(), b = btn(L('签字', 'Sign'), () => { if (performance.now() - born < 400) return; SOUND.fx('pick'); next(); }); head.append(b); mount(box); cv.onclick = null; b.focus({ preventScroll: true });
    });
  }

  function ending(id) {
    const e = E[id]; if (!mem.seen.includes(id)) mem.seen.push(id); keep(); SOUND.fx('card');
    enter(() => {
      const box = el('div', 'box ending');
      box.append(el('p', 'name', L('结局 ', 'Ending ') + mem.seen.length + ' / 12'), el('h2', '', L(e.zh, e.en)), el('p', '', LA(e.book)), el('p', 'src', L('情景出自泰格马克《生命 3.0》，此处为转述。', 'Scenario from Tegmark’s Life 3.0, paraphrased.')));
      box.append(el('h3', '', L('你是这样走到这里的', 'How you got here'))); const ol = el('ol'); G.log.forEach(l => ol.append(el('li', '', LA(l)))); box.append(ol);
      if ((id === 'conquerors' || id === 'zookeeper')) box.append(el('p', 'src', L('MOTH 的对齐没有达标。它听见了你的话，却没有听懂你的意思。', 'MOTH’s alignment was below the line. It heard your words but not what you meant.')));
      const back = s => { G = Object.assign(fresh(), clone(G), clone(s)); };
      const a = el('div', 'acts');
      if (G.last) a.append(btn(L('回到最后的选择', 'Back to the last choice'), () => { const s = G.last; back(s); G.off = s.off; ART.hold = 0; go(s.node, true); }));
      [4, 3, 2].forEach(c => { if (G.snaps[c]) a.append(btn(L('倒带到第' + '一二三四'[c - 1] + '章', 'Rewind to chapter ' + c), () => { const s = G.snaps[c]; back(s); G.off = s.off; G.chapter = c; go(s.node, true); })); });
      a.append(btn(L('重新开始', 'Start over'), () => { G = fresh(); go('start'); }), btn(L('结局收集', 'Endings'), gallery), btn(L('回到标题', 'Title screen'), () => { mem.save = null; keep(); title(); }));
      box.append(a); mount(box); box.scrollTop = 0; cv.onclick = null;
    });
  }

  addEventListener('keydown', e => {
    if (dlg.open || e.metaKey || e.ctrlKey || e.altKey) return;
    const inBtn = e.target.closest && e.target.closest('button');
    if (e.key === ' ' || e.key === 'Enter') { if (inBtn || !onKey || e.repeat) return; e.preventDefault(); if (onKey.length === 0) onKey(); }
    else if (/^[1-9]$/.test(e.key) && onKey && onKey.length) onKey(e.key);
    else if (/^Arrow(Up|Down)$/.test(e.key)) { const b = [...panel.querySelectorAll('button:not(:disabled)')]; if (b.length) { e.preventDefault(); const i = b.indexOf(document.activeElement); b[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + b.length) % b.length].focus(); } }
  });
  SOUND.set(mem.sound); title();
})();
