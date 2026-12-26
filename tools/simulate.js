/* Walks the whole decision tree: checks links, ending reachability and reading time.
   Run: node tools/simulate.js */
const S = require('../js/story.js'), N = S.nodes;
const zhLen = t => (t.match(/[\u4e00-\u9fff]/g) || []).length + (t.match(/[A-Za-z0-9]+/g) || []).length;
const enLen = t => t.split(/\s+/).length;
const shown = new Set(), errs = new Set();
let nodesUsed = new Set();
const add = (s, fx) => { const o = { ...s }; for (const k in fx || {}) o[k] = (o[k] || 0) + fx[k]; return o; };
function read(lines, s, c) { let z = c.z, e = c.e, n = c.n; for (const l of lines) { if (l[3] && l[3].if) { if (!l[3].if(s)) continue; shown.add(l); } z += zhLen(l[1]); e += enLen(l[2]); n++; } return { z, e, n, d: c.d }; }
const memo = new Map();
// memo on (node,state): returns map ending -> {count, min, max of counts}
function walk(id, s) {
  const key = id + JSON.stringify(s); if (memo.has(key)) return memo.get(key);
  const n = N[id]; if (!n) { errs.add('missing ' + id); return {}; }
  nodesUsed.add(id);
  const own = read(n.lines, s, { z: 0, e: 0, n: 0, d: 0 }), out = {};
  const merge = (r, extra) => { for (const k in r) { const v = r[k], o = out[k] = out[k] || { c: 0, zmin: 1e9, zmax: 0, zs: 0, es: 0, ns: 0, ds: 0 };
    const z = own.z + extra.z, e = own.e + extra.e, nn = own.n + extra.n;
    o.c += v.c; o.zmin = Math.min(o.zmin, v.zmin + z); o.zmax = Math.max(o.zmax, v.zmax + z); o.zs += v.zs + z * v.c; o.es += v.es + e * v.c; o.ns += v.ns + nn * v.c; o.ds += v.ds + extra.d * v.c; } };
  const zero = { z: 0, e: 0, n: 0, d: 0 };
  if (n.ending) { out[n.ending] = { c: 1, zmin: own.z, zmax: own.z, zs: own.z, es: own.e, ns: own.n, ds: 0 }; }
  else if (n.choices) {
    if (!n.choices.some(c => !c.req || c.req(s))) errs.add('dead end ' + id);
    for (const c of n.choices) { if (c.req && !c.req(s)) continue; if (id === 'w_release' && c.to === 'w_hold') continue;
      const t = add(s, c.fx); if (c.flag) t[c.flag] = 1; merge(walk(typeof c.to === 'function' ? c.to(t) : c.to, t), { ...zero, d: 1 }); } }
  else if (n.hub) { const o = n.hub.options; for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) { let t = add(add(s, o[i].fx), o[j].fx); t['h_' + o[i].id] = t['h_' + o[j].id] = 1; const r = read(o[j].lines, t, read(o[i].lines, t, zero)); merge(walk(n.hub.go, t), { ...r, d: 2 }); } }
  else if (n.alloc) { for (let a = 0; a <= 6; a++) for (let b = 0; a + b <= 6; b++) { const v = { cap: a, ali: b, int: 6 - a - b }; const t = add(s, n.alloc.apply(v)); t.cap = a; merge(walk(n.alloc.go, t), { ...zero, d: 2 }); } }
  else if (n.hold) { merge(walk(n.hold.done, s), { ...zero, d: 1 }); merge(walk(n.hold.release, s), { ...zero, d: 1 }); }
  else merge(walk(n.go, s), zero);
  memo.set(key, out); return out;
}
const r = walk('start', { A: 0, T: 0, O: 0, W: 0 });
const tot = Object.values(r).reduce((a, v) => a + v.c, 0);
console.log('paths', tot);
let zs = 0, es = 0, ns = 0, ds = 0;
for (const k of S.order) { const v = r[k]; if (!v) { errs.add('unreachable ' + k); continue; } zs += v.zs; es += v.es; ns += v.ns; ds += v.ds;
  console.log(k.padEnd(13), (v.c / tot * 100).toFixed(1).padStart(5) + '%', 'zh', v.zmin, '-', v.zmax); }
const z = zs / tot, e = es / tot, l = ns / tot, d = ds / tot;
// Reading speed for a click-through game: ~300 zh chars/min, ~200 en words/min; +0.8 s per click, 10 s per decision, 45 s for cards & report
const est = m => ((m * 60 + l * .8 + d * 10 + 45) / 60).toFixed(1);
console.log(`avg zh ${z | 0} chars, en ${e | 0} words, ${l | 0} lines, ${d.toFixed(1)} decisions → zh ${est(z / 300)} min, en ${est(e / 200)} min`);
for (const id in N) for (const l of N[id].lines) if (l[3] && l[3].if && !shown.has(l)) errs.add('line never shown: ' + l[2]);
for (const id in N) if (!nodesUsed.has(id)) errs.add('unused ' + id);
if (errs.size) { console.error([...errs]); process.exit(1); } console.log('OK');
