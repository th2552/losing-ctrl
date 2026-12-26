/* Tiny chiptune synth. No audio files. */
(function () {
  let ac, master, on = true, mood = null, timer = 0, step = 0;
  const N = m => 440 * Math.pow(2, (m - 69) / 12);
  // chord roots (MIDI), scale pattern, tempo, waveform
  const MOOD = {
    title: { ch: [57, 53, 60, 55], pat: [0, 7, 12, 15, 12, 7, 15, 7], ms: 230, w: 'triangle' },
    1: { ch: [45, 45, 41, 43], pat: [0, null, 7, null, 12, null, 10, null], ms: 300, w: 'square' },
    2: { ch: [48, 55, 57, 53], pat: [0, 12, 7, 12, 4, 12, 7, 16], ms: 150, w: 'square' },
    3: { ch: [50, 46, 41, 48], pat: [0, 7, 14, 7, 12, 7, 15, null], ms: 240, w: 'triangle' },
    4: { ch: [53, 55, 52, 57], pat: [0, 7, 11, 14, 16, 14, 11, 7], ms: 210, w: 'triangle' },
    dark: { ch: [38, 38, 41, 37], pat: [0, null, null, 7, null, null, 6, null], ms: 420, w: 'triangle' },
    warm: { ch: [48, 53, 57, 55], pat: [0, 4, 7, 12, 16, 12, 7, 4], ms: 230, w: 'triangle' },
    alarm: { ch: [45, 46], pat: [12, 0, 12, 0, 13, 0, 13, 0], ms: 170, w: 'square' }
  };
  function note(f, t, d, w, v) { const o = ac.createOscillator(), g = ac.createGain(); o.type = w; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d); }
  function tick() {
    const m = MOOD[mood]; if (!m) return;
    timer = setTimeout(tick, m.ms);
    if (!on || document.hidden || !ac || ac.state !== 'running') return;
    const root = m.ch[Math.floor(step / 16) % m.ch.length], p = m.pat[step % m.pat.length], t = ac.currentTime + .02, v = m.w === 'square' ? .018 : .05;
    if (p != null) note(N(root + 12 + p), t, .35, m.w, v);
    if (step % 8 === 0) note(N(root - 12), t, 1.1, 'triangle', .09);
    step++;
  }
  window.SOUND = {
    get on() { return on; },
    unlock() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = on ? .9 : 0; master.connect(ac.destination); } if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch (e) { ac = null; } },
    set(v) { on = v; if (master) master.gain.value = v ? .9 : 0; },
    mood(m) { if (m === mood) return; mood = m; step = 0; clearTimeout(timer); tick(); },
    blip(who) { if (!ac || !on) return; note({ m: 880, q: 330, l: 520, z: 196, a: 440, y: 392, s: 1200 }[who] || 260, ac.currentTime, .04, 'square', .012); },
    fx(k) {
      if (!ac || !on) return; const t = ac.currentTime;
      if (k === 'pick') { note(660, t, .08, 'square', .03); note(990, t + .06, .12, 'square', .03); }
      if (k === 'no') note(140, t, .15, 'square', .03);
      if (k === 'alarm') for (let i = 0; i < 6; i++) note(i % 2 ? 620 : 880, t + i * .18, .16, 'square', .04);
      if (k === 'off') for (let i = 0; i < 14; i++) note(700 * Math.pow(.8, i), t + i * .09, .12, 'square', .03);
      if (k === 'card') [523, 659, 784, 1046].forEach((f, i) => note(f, t + i * .09, .25, 'square', .025));
    }
  };
})();
