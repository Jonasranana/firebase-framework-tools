// Musique pop-soul « feel good », composée et synthétisée ici (aucun échantillon extérieur).
// 120 BPM. Intro dramatique (la une) → groove dès 3,5 s → refrain → montée → final sur la scène 5.
const fs = require('fs');
const VER = process.env.VER || 'dec'; const REF = VER === 'y27' || (VER === 'presse' || ['cee', 'a27'].includes(VER)) ? 3 : 4;
const SR = 44100, DUR = VER === 'a15' ? 15.0 : 25.0, N = Math.round(SR * DUR);
const dry = [new Float32Array(N), new Float32Array(N)];
const wet = [new Float32Array(N), new Float32Array(N)]; // envoi vers la réverbération
let seed = 98765; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const TAU = 2 * Math.PI;
function add(t0, len, fn, { pan = 0, gain = 1, send = 0 } = {}) {
  const s0 = Math.round(t0 * SR), n = Math.round(len * SR);
  const gl = Math.cos((pan + 1) * Math.PI / 4) * gain * 1.41, gr = Math.sin((pan + 1) * Math.PI / 4) * gain * 1.41;
  for (let i = 0; i < n; i++) {
    const k = s0 + i; if (k < 0 || k >= N) continue;
    const v = fn(i / SR, i);
    dry[0][k] += v * gl; dry[1][k] += v * gr;
    if (send) { wet[0][k] += v * gl * send; wet[1][k] += v * gr * send; }
  }
}
const G0 = VER === 'a15' ? 4.0 : (VER === 'presse' || ['cee', 'a27'].includes(VER)) ? 5.4 : VER === 'y27' ? 4.2 : 3.5, BAR = VER === 'a15' ? 1.875 : (VER === 'presse' || ['cee', 'a27'].includes(VER)) ? (21.5 - 5.4) / 8 : VER === 'y27' ? (21.5 - 4.2) / 8 : 2.0, B = BAR / 4; // temps, mesure, début du groove
const at = (bar, beat) => G0 + bar * BAR + beat * B;

// ---------- instruments ----------
function piano(t0, m, len, vel = 1, pan = 0) {
  const f = mtof(m); const hs = [1, 2, 3, 4, 5, 6, 7];
  add(t0, len + 0.6, t => {
    let v = 0;
    for (const h of hs) v += Math.sin(TAU * f * h * 1.0006 * t) * Math.pow(h, -1.4) * Math.exp(-t * (1.6 + h * 1.3));
    const rel = t > len ? Math.exp(-(t - len) * 14) : 1;
    return v * Math.min(1, t / 0.003) * rel * 0.085 * vel;
  }, { pan, send: 0.35 });
}
function chordPiano(t0, notes, len, vel = 1) { notes.forEach((m, i) => piano(t0 + i * 0.006, m, len, vel, (i - 1.5) * 0.25)); }
function bass(t0, m, len, vel = 1) {
  const f = mtof(m);
  add(t0, len + 0.08, t => {
    const env = Math.min(1, t / 0.006) * Math.exp(-t * 2.2) * (t > len ? Math.exp(-(t - len) * 40) : 1);
    const x = Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 8) + 0.12 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 12);
    return Math.tanh(1.4 * x) * env * 0.21 * vel;
  });
}
function lead(t0, m, len, vel = 1) { // flûte sifflée chaleureuse
  const f = mtof(m);
  add(t0, len + 0.25, t => {
    const vib = 1 + 0.006 * Math.sin(TAU * 5.4 * t) * Math.min(1, Math.max(0, (t - 0.12) / 0.2));
    const env = Math.min(1, t / 0.03) * (t > len ? Math.exp(-(t - len) * 18) : 1) * (0.85 + 0.15 * Math.exp(-t * 5));
    const ph = TAU * f * t * vib;
    return (Math.sin(ph) + 0.18 * Math.sin(2 * ph) + 0.06 * Math.sin(3 * ph) + 0.01 * noise()) * env * 0.11 * vel;
  }, { pan: 0.05, send: 0.45 });
}
function glock(t0, m, vel = 1) {
  const f = mtof(m);
  add(t0, 1.2, t => (Math.sin(TAU * f * t) * Math.exp(-t * 3.5) + 0.4 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 9) + 0.2 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 16)) * Math.min(1, t / 0.002) * 0.05 * vel, { pan: 0.3, send: 0.5 });
}
function brass(t0, notes, len, vel = 1) { // cuivres : harmoniques qui s'ouvrent puis se referment
  notes.forEach((m, j) => {
    const f = mtof(m) * (1 + (j % 2 ? 0.0015 : -0.0015));
    add(t0, len + 0.3, t => {
      const bright = 1.8 * Math.min(1, t / 0.07) * Math.exp(-t * 2.5) + 0.35;
      const env = Math.min(1, t / 0.025) * (t > len ? Math.exp(-(t - len) * 9) : 1);
      let v = 0; for (let h = 1; h <= 12; h++) v += Math.sin(TAU * f * h * t) / h * Math.exp(-h / (2.2 * bright));
      return v * env * 0.05 * vel;
    }, { pan: (j - 1.5) * 0.3, send: 0.4 });
  });
}
function kick(t0, vel = 1) { add(t0, 0.35, t => Math.sin(TAU * (48 * t + 110 * (1 - Math.exp(-t * 28)) / 28)) * Math.exp(-t * 9) * 0.42 * vel + noise() * Math.exp(-t * 300) * 0.05); }
function snare(t0, vel = 1) {
  let lp = 0;
  add(t0, 0.25, t => { const n = noise(); lp += 0.55 * (n - lp); return ((n - lp * 0.6) * Math.exp(-t * 18) * 0.16 + Math.sin(TAU * 190 * t) * Math.exp(-t * 30) * 0.12) * vel; }, { pan: -0.05, send: 0.25 });
}
function clap(t0, vel = 1) {
  [0, 0.011, 0.022].forEach((d, i) => { let lp = 0; add(t0 + d, 0.16, t => { const n = noise(); lp += 0.35 * (n - lp); return (n - lp) * Math.exp(-t * (i === 2 ? 22 : 60)) * 0.13 * vel; }, { pan: 0.1, send: 0.35 }); });
}
function hat(t0, vel = 1, open = false) { let p = 0; add(t0, open ? 0.3 : 0.05, t => { const n = noise(); const h = n - p; p = n; return h * Math.exp(-t * (open ? 10 : 70)) * 0.05 * vel; }, { pan: 0.3 }); }
function tamb(t0, vel = 1) { let p = 0; add(t0, 0.12, t => { const n = noise(); const h = n - p; p = n; return h * (0.6 + 0.4 * Math.sin(TAU * 31 * t)) * Math.exp(-t * 30) * 0.045 * vel; }, { pan: -0.4 }); }
function crash(t0, vel = 1) { let p = 0; add(t0, 2.2, t => { const n = noise(); const h = n - p; p = n; return h * Math.exp(-t * 1.9) * 0.07 * vel; }, { send: 0.3 }); }
function timpani(t0, vel = 1) { add(t0, 1.2, t => (Math.sin(TAU * (55 * t + 30 * (1 - Math.exp(-t * 10)) / 10)) * Math.exp(-t * 3) * 0.5 + noise() * Math.exp(-t * 40) * 0.08) * vel, { send: 0.3 }); }
function riser(t0, len) { let lp = 0; add(t0, len, (t) => { const p = t / len; lp += (0.01 + 0.4 * p * p) * (noise() - lp); return lp * p * p * 0.5; }, { send: 0.3 }); }

// grelots de Noël (traîneau)
const NOEL = (process.env.NOEL ?? '1') === '1';
function sleigh(t0, vel = 1, long = false) {
  const parts = [2637, 3322, 4186, 5274, 6645].map(f => f * (1 + (noise() * 0.01)));
  let p = 0;
  add(t0, long ? 0.22 : 0.09, t => { let v = 0; for (const f of parts) v += Math.sin(TAU * f * t); const n = noise(); const h = n - p; p = n;
    return (v * 0.18 + h * 0.6) * Math.exp(-t * (long ? 16 : 40)) * 0.05 * vel; }, { pan: 0.35, send: 0.3 });
}
// ---------- intro : la une (0 → 3,5 s) ----------
// La♭ (coup de la une) → Si♭ (tampon) → Sol (montée) → Do (le groove démarre)
if (VER === 'a15') { // version de 15 s : deux titres graves, « Et pourtant… », puis le groove à 4 s
  [[0.03, [57, 60, 64], 33], [0.72, [53, 57, 60], 29], [1.4, [52, 56, 59], 28]].forEach(([t, ch, r], i) => { timpani(t, 0.42 + i * 0.05); chordPiano(t, [r + 12, ...ch.map(x => x - 12)], 0.6, 0.7); bass(t, r, 0.6, 0.9); });
  chordPiano(2.2, [48, 60, 64, 67], 0.8, 0.75); bass(2.2, 36, 0.8, 0.8); glock(2.3, 84, 0.6); glock(2.45, 88, 0.6);
  chordPiano(3.06, [43, 55, 59, 62], 0.85, 0.7); bass(3.06, 31, 0.85, 0.8); riser(2.9, 1.1);
  for (let i = 0; i < 8; i++) snare(3.4 + i * 0.075, 0.15 + 0.35 * i / 7);
} else if ((VER === 'presse' || ['cee', 'a27'].includes(VER))) {
  // ouverture grave : accords mineurs graves, sans cuivres, à chaque titre
  const hits = [[0.15, [57, 60, 64], 33], [0.8, [53, 57, 60], 29], [1.45, [50, 53, 57], 26], [2.1, [52, 56, 59], 28]];
  hits.forEach(([t, ch, r], i) => { timpani(t, 0.4 + i * 0.05); chordPiano(t, [r + 12, ...ch.map(x => x - 12)], 0.6, 0.7); bass(t, r, 0.6, 0.9); });
  chordPiano(2.6, [40, 52, 56, 59], 0.7, 0.5); bass(2.6, 28, 0.7, 0.7);
  // « Il est encore temps » : on remonte doucement vers le groove (à 5,4 s)
  chordPiano(3.3, [48, 60, 64, 67], 1.0, 0.75); bass(3.3, 36, 1.0, 0.8); glock(3.4, 84, 0.6); glock(3.55, 88, 0.6);
  chordPiano(4.4, [43, 55, 59, 62], 1.0, 0.7); bass(4.4, 31, 1.0, 0.8); riser(4.2, 1.2);
  for (let i = 0; i < 8; i++) snare(4.8 + i * 0.075, 0.15 + 0.35 * i / 7);
} else if (VER === 'y27') {
  // la facture grimpe : tension qui monte (accords mineurs), puis montée vers le groove à 4,2 s
  [[0.35, [57, 60, 64], 33, 0.45], [1.05, [58, 62, 65], 34, 0.5], [1.75, [59, 62, 66], 35, 0.6]].forEach(([t, ch, r, v]) => {
    timpani(t, 0.35); brass(t, ch.map(x => x + 12), 0.55, v); chordPiano(t, [r + 12, ...ch], 0.65, 0.75); bass(t, r, 0.65, 0.8); });
  crash(1.75, 0.3);
  chordPiano(2.4, [43, 55, 59, 62], 1.7, 0.7); bass(2.4, 31, 1.7, 0.8); riser(2.6, 1.6);
  for (let i = 0; i < 8; i++) snare(3.6 + i * 0.075, 0.15 + 0.35 * i / 7);
  brass(3.7, [55, 59, 62, 67], 0.45, 0.5);
} else {
timpani(0.3, 0.45); brass(0.3, [56, 60, 63, 68], 0.9, 0.6); chordPiano(0.3, [44, 56, 60, 63], 1.0, 0.9); bass(0.3, 32, 1.0, 1.1); crash(0.3, 0.35);
timpani(1.45, 0.4); brass(1.45, [58, 62, 65, 70], 0.5, 0.55); chordPiano(1.45, [46, 58, 62, 65], 0.5, 0.9); bass(1.45, 34, 0.5);
for (let i = 0; i < 12; i++) { const tt = 2.0 + i * 0.125; snare(tt, 0.25 + 0.75 * i / 11); if (i % 4 === 0) kick(tt, 0.7); }
chordPiano(2.0, [43, 55, 59, 62], 1.5, 0.7); bass(2.0, 31, 1.5, 0.9); riser(1.9, 1.6);
brass(3.0, [55, 59, 62, 67], 0.45, 0.8);

}
// ---------- groove (3,5 → 25 s) ----------
// Do – La m – Fa – Sol ; puis Fa – Sol – Mi m – La m ; montée Fa/Sol ; final Do
const A_ = [[36, [52, 55, 60, 64]], [33, [52, 57, 60, 64]], [29, [53, 57, 60, 65]], [31, [50, 55, 59, 62]]];
const COURT = VER === 'a15'; // 3 mesures, la montée, le final
const prog = COURT ? [A_[0], A_[1], A_[2], [29, [53, 57, 60, 65]], A_[0]] : [...A_, ...A_.slice(0, REF), [29, [53, 57, 60, 65]], [36, [52, 55, 60, 64]]];
const nBars = prog.length; // 3,5 → 23,5 s, puis le final résonne jusqu'à 25 s
for (let b = 0; b < nBars; b++) {
  const [root, ch] = prog[b];
  const refrain = COURT ? b === 2 : b >= 4 && b < 4 + REF, build = b === (COURT ? 3 : 4 + REF), fin = b === (COURT ? 4 : 5 + REF);
  if (fin) {
    // final : grand accord + cuivres + cymbale, puis rappel au bouton (23 s)
    crash(at(b, 0), 1); kick(at(b, 0)); brass(at(b, 0), [60, 64, 67, 72], 1.2, 1.1);
    chordPiano(at(b, 0), ch, 1.4, 1.1); bass(at(b, 0), root, 1.4, 1.1);
    for (let k = 0; k < 16; k++) tamb(at(b, k * 0.25), k % 2 ? 0.9 : 0.5); for (let k = 0; k < 8; k++) hat(at(b, k * 0.5 + 0.5), 0.6);
    chordPiano(at(b, 1.5), ch, 0.3, 0.8); chordPiano(at(b, 2.5), ch, 0.3, 0.8); bass(at(b, 1.5), root + 7, 0.4); bass(at(b, 2), root + 12, 0.4); bass(at(b, 2.5), root, 0.4); bass(at(b, 3.5), 35, 0.4, 0.8);
    lead(at(b, 0), 84, 0.9); lead(at(b, 1), 81, 0.45); lead(at(b, 1.5), 79, 0.45); lead(at(b, 2), 76, 0.9); lead(at(b, 3), 79, 0.45); lead(at(b, 3.5), 83, 0.45);
    kick(at(b, 2)); clap(at(b, 1), 0.9); clap(at(b, 3), 0.9); snare(at(b, 3), 0.8);
    chordPiano(at(b, 3), ch, 0.25, 0.8); bass(at(b, 3), root, 0.4);
    // dernière mesure partielle : accord tenu qui résonne
    chordPiano(at(b + 1, 0), [48, 55, 60, 64, 67], 1.4, 1.0); bass(at(b + 1, 0), 36, 1.4, 1.0); brass(at(b + 1, 0), [60, 64, 67, 72], 1.0, 0.9);
    glock(at(b + 1, 0), 84); glock(at(b + 1, 0.5), 79); glock(at(b + 1, 1), 76);
    crash(at(b + 1, 0), 0.6); kick(at(b + 1, 0));
    break;
  }
  // batterie
  for (let beat = 0; beat < 4; beat++) {
    if (beat === 0 || beat === 2) kick(at(b, beat));
    if (refrain && beat === 1) kick(at(b, 1.5), 0.6);
    if (beat === 1 || beat === 3) { snare(at(b, beat), 0.9); clap(at(b, beat), refrain ? 1 : 0.7); }
    hat(at(b, beat + 0.5), 0.8); hat(at(b, beat), 0.4);
    if (refrain || build) for (let s = 0; s < 4; s++) tamb(at(b, beat + s * 0.25), s % 2 ? 1 : 0.5);
  }
  if (b % 2 === 1) hat(at(b, 3.5), 0.7, true);
  if (b === 0 || b === 4) crash(at(b, 0), b ? 0.8 : 1);
  // piano : accord long + relances syncopées (style soul)
  if (build) {
    chordPiano(at(b, 0), ch, 0.9, 1); chordPiano(at(b, 2), [50, 55, 59, 62], 0.9, 1);
    for (let i = 0; i < 8; i++) snare(at(b, 2 + i * 0.25), 0.3 + 0.7 * i / 7);
    riser(at(b, 0), BAR); bass(at(b, 0), 29, 0.9); bass(at(b, 2), 31, 0.9);
    brass(at(b, 2), [55, 59, 62, 67], 0.9, 0.9);
    lead(at(b, 0), 77, 0.5); lead(at(b, 0.5), 76, 0.5); lead(at(b, 1), 74, 1); lead(at(b, 2), 79, 2);
    continue;
  }
  chordPiano(at(b, 0), ch, 0.7, 1); chordPiano(at(b, 1.5), ch, 0.3, 0.7); chordPiano(at(b, 2.5), ch, 0.3, 0.75); chordPiano(at(b, 3.5), ch, 0.4, 0.65);
  // basse groovy
  const fifth = root + 7, next = prog[b + 1] ? prog[b + 1][0] : 36;
  bass(at(b, 0), root, 0.65); bass(at(b, 0.75), root, 0.2, 0.7); bass(at(b, 1.5), fifth, 0.4); bass(at(b, 2), root + 12, 0.4, 0.8);
  bass(at(b, 2.5), root, 0.4); bass(at(b, 3), fifth, 0.4, 0.8); bass(at(b, 3.5), next + (next > root ? -1 : 1), 0.4, 0.8);
  // cuivres sur les temps forts du refrain
  if (refrain && b % 2 === 0) brass(at(b, 0), ch.map(x => x + 12), 0.35, 0.8);
  if (b === 2) brass(at(b, 0), ch.map(x => x + 12), 0.35, 0.6);
}
// grelots sur tout le groove (croches, doubles croches au refrain)
if (NOEL) for (let b = 0; b < prog.length - 1; b++) {
  const refrain = b >= 4 && b < 4 + REF;
  for (let s16 = 0; s16 < 16; s16++) {
    if (!refrain && s16 % 2) continue;
    const beat = s16 / 4; sleigh(at(b, beat), s16 % 4 === 0 ? 1 : 0.6, s16 === 4 || s16 === 12);
  }
}
// mélodie (accroche de 4 mesures, reprise une octave au-dessus avec glockenspiel au refrain)
const hook = [
  [0, 0, 76, 0.45], [0, 0.5, 79, 0.45], [0, 1, 81, 0.45], [0, 1.5, 79, 0.9], [0, 2.5, 76, 0.45], [0, 3, 74, 0.9],
  [1, 0, 72, 0.45], [1, 0.5, 74, 0.45], [1, 1, 76, 1.4],
  [2, 0, 77, 0.45], [2, 0.5, 81, 0.45], [2, 1, 84, 0.9], [2, 2, 81, 0.45], [2, 2.5, 79, 1.4],
  [3, 0, 77, 0.45], [3, 0.5, 76, 0.45], [3, 1, 74, 0.9], [3, 2, 79, 0.45], [3, 2.5, 81, 0.45], [3, 3, 83, 0.9],
];
hook.forEach(([bar, beat, m, len]) => { if (COURT && bar > 2) return; lead(at(bar, beat), m, len, 0.95); if (NOEL) glock(at(bar, beat), m + 12, 0.45); });
hook.forEach(([bar, beat, m, len], i) => {
  if (COURT || bar >= REF) return;
  const mm = (bar === 3 && i === hook.length - 1) ? 84 : m;
  lead(at(bar + 4, beat), mm, len, 1.0); lead(at(bar + 4, beat), mm - 12, len, 0.45); glock(at(bar + 4, beat), mm + 12, 0.8);
});

// ---------- réverbération (peignes + passe-tout) ----------
function reverb(inp, out, off) {
  const combs = [1557, 1617, 1491, 1422].map(d => ({ d: d + off, buf: new Float32Array(d + off), i: 0, lp: 0 }));
  const aps = [225, 556].map(d => ({ d: d + off, buf: new Float32Array(d + off), i: 0 }));
  for (let k = 0; k < N; k++) {
    let s = 0; const x = inp[k] * 0.12;
    for (const c of combs) { const y = c.buf[c.i]; c.lp = y * 0.7 + c.lp * 0.3; c.buf[c.i] = x + c.lp * 0.8; c.i = (c.i + 1) % c.d; s += y; }
    for (const a of aps) { const y = a.buf[a.i]; const v = -s + y; a.buf[a.i] = s + y * 0.5; a.i = (a.i + 1) % a.d; s = v; }
    out[k] += s;
  }
}
reverb(wet[0], dry[0], 0); reverb(wet[1], dry[1], 23);
// fondu de fin très court (la vidéo peut boucler)
for (let k = 0; k < N; k++) { const t = k / SR; const g = t > DUR - 0.6 ? Math.max(0, 1 - (t - DUR + 0.6) / 0.6) : 1; dry[0][k] *= g; dry[1][k] *= g; }

// ---------- écriture ----------
let m = 0; for (const ch of dry) for (const v of ch) m = Math.max(m, Math.abs(v));
const g = 1.25 / m; // légère saturation douce (tanh) pour la chaleur
const out = Buffer.alloc(44 + N * 4);
out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16);
out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
out.write('data', 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) out.writeInt16LE(Math.round(Math.tanh(dry[c][i] * g) * 0.88 * 32767), 44 + i * 4 + c * 2);
fs.writeFileSync(__dirname + '/music_' + VER + '.wav', out);
console.log('ok');
