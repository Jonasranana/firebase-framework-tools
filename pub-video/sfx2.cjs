// Musique et bruitages créés de zéro (synthèse), aucun échantillon extérieur.
// Sortie : music.wav et sfx.wav (stéréo 44,1 kHz, 23 s)
const fs = require('fs');
const VER = process.env.VER || 'dec';
const SR = 44100, DUR = VER === 'a15' ? 15.0 : 25.0, N = Math.round(SR * DUR);
const music = [new Float32Array(N), new Float32Array(N)];
const sfx = [new Float32Array(N), new Float32Array(N)];
let seed = 12345; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function add(buf, t0, len, fn, pan = 0, gain = 1) {
  const s0 = Math.round(t0 * SR), n = Math.round(len * SR);
  const gl = Math.cos((pan + 1) * Math.PI / 4) * gain, gr = Math.sin((pan + 1) * Math.PI / 4) * gain;
  for (let i = 0; i < n; i++) { const k = s0 + i; if (k < 0 || k >= N) continue; const v = fn(i / SR); buf[0][k] += v * gl; buf[1][k] += v * gr; }
}

// ---------- bruitages ----------
const pop = (t0, f0 = 950, g = 0.32) => add(sfx, t0, 0.15, t => { const f = f0 * (0.45 + 0.55 * Math.exp(-t * 40)); return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 32) * g; });
const tick = (t0, f = 2400, g = 0.06) => add(sfx, t0, 0.05, t => Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 90) * g);
const ding = (t0, f = 1318.5, g = 0.26) => add(sfx, t0, 1.6, t => {
  const p = [[1, 1, 1.4], [2.0, 0.45, 0.9], [2.76, 0.3, 0.6], [5.4, 0.12, 0.3]];
  return p.reduce((a, [r, A, d]) => a + A * Math.sin(2 * Math.PI * f * r * t) * Math.exp(-t / d * 2.2), 0) * Math.min(1, t / 0.002) * g;
});
const whoosh = (t0, d = 0.55, g = 0.22) => { let lp = 0; add(sfx, t0, d, t => { const p = t / d; const a = 0.04 + 0.5 * Math.sin(Math.PI * p); lp += a * (noise() - lp); return lp * Math.sin(Math.PI * p) * g * 2.2; }); };
const sweepDown = (t0, d = 1.2, g = 0.06) => add(sfx, t0, d, t => { const p = t / d; const f = 900 - 500 * p; return Math.sin(2 * Math.PI * (900 * t - 250 * t * t / d)) * Math.sin(Math.PI * p) * g; });
const check = t0 => { tick(t0, 1760, 0.08); tick(t0 + 0.07, 2637, 0.07); };


const thud = (t0, g = 0.5) => add(sfx, t0, 0.5, t => (Math.sin(2 * Math.PI * (40 * t + 50 * (1 - Math.exp(-t * 18)) / 18)) * Math.exp(-t * 7) + noise() * Math.exp(-t * 60) * 0.4) * g);
const sweepUp = (t0, d = 1.3, g = 0.05) => add(sfx, t0, d, t => { const p = t / d; return Math.sin(2 * Math.PI * (400 * t + 250 * t * t / d)) * Math.sin(Math.PI * p) * g; });
const chime = (t0, g = 0.08) => [1046.5, 1318.5, 1568, 2093].forEach((f, i) => add(sfx, t0 + i * 0.07, 1.0, t => Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 4) * Math.min(1, t / 0.003) * g));
const PLAN = (VER === 'presse' || ['cee', 'a27'].includes(VER))
  ? { P: 0, B: 5.4, C: 8.8, D: 12.1, E: 15.5, F: 18.3, G: 21.5 }
  : VER === 'dec'
  ? { A: 0, B: 3.5, C: 7.5, D: 11.0, E: 15.5, F: 18.5, G: 21.5 }
  : { H: 0, B: 4.2, C: 7.8, D: 11.1, E: 15.1, F: 18.1, G: 21.5 };
const P = PLAN;
// déclic d'appareil photo très discret (flashs de la scène presse)
const shutter = (t0, g = 0.035) => { let p = 0; add(sfx, t0, 0.05, t => { const n = noise(); const h = n - p; p = n; return h * Math.exp(-t * 120) * g; }); add(sfx, t0 + 0.035, 0.04, t => { const n = noise(); const h = n - p; p = n; return h * Math.exp(-t * 150) * g * 0.7; }); };

if (VER === 'a15') { // la même en 15 s
  const papier = (t0, d, g) => { let lp = 0; add(sfx, t0, d, t => { const p = t / d; lp += 0.35 * (noise() - lp); return lp * Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.02)), 1.5) * g; }); };
  thud(0.02, 0.10); thud(0.84, 0.10); papier(0.34, 0.32, 0.07); papier(1.08, 0.32, 0.07); papier(2.0, 0.45, 0.12);
  chime(2.55, 0.035); chime(4 + 1.15, 0.03); ding(6.344 + 0.72, 1318.5, 0.09);
  tick(8.688 + 1.32 / 1.43, 1200, 0.045); tick(8.688 + 2.3 / 1.43, 1200, 0.045); chime(8.688 + 2.8 / 1.43, 0.035);
} else if (VER === 'a27') { // pub 2027 (index27.html) : papier posé, coup de surligneur, puis seulement les moments clés
  const papier = (t0, d = 0.16, g = 0.10) => { let lp = 0; add(sfx, t0, d, t => { const p = t / d; lp += 0.35 * (noise() - lp); return lp * Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.02)), 1.5) * g; }); };
  thud(0.02, 0.10); thud(1.12, 0.10); papier(0.4, 0.4, 0.07); papier(1.62, 0.4, 0.07); papier(2.65, 0.5, 0.12);
  chime(3.6, 0.035); chime(5.4 + 1.8, 0.03); ding(9.425 + 1.0, 1318.5, 0.09);
  [0.55, 1.05, 1.55].forEach(t => tick(13.45 + t + 0.42, 2093, 0.025));
  tick(17.475 + 1.32, 1200, 0.045); tick(17.475 + 2.3, 1200, 0.045); chime(17.475 + 2.8, 0.035);
} else {
// bruitages discrets : seulement aux moments clés
{ const b = P.B; chime(b + 2.0, 0.035); }
{ const c = P.C; ding(c + 1.9, 1318.5, 0.10); }
{ const d = P.D; [0.85, 0.97, 1.09].forEach(t => tick(d + t + 0.55, 2093, 0.025)); }
if ('E' in P) { const e = P.E; tick(e + 0.9, 900, 0.04); chime(e + 1.2, 0.035); }
{ const f = P.F; tick(f + 1.0, 1200, 0.045); tick(f + 1.85, 1200, 0.045); chime(f + 2.4, 0.035); }

}
// ---------- écriture WAV ----------
function writeWav(path, buf, peak = 0.89) {
  let m = 0; for (const ch of buf) for (const v of ch) m = Math.max(m, Math.abs(v));
  const g = m > 0 ? peak / m : 1;
  const out = Buffer.alloc(44 + N * 4);
  out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) out.writeInt16LE(Math.round(Math.tanh(buf[c][i] * g) * 32000), 44 + i * 4 + c * 2);
  fs.writeFileSync(path, out);
}
writeWav(__dirname + '/sfx_' + VER + '.wav', sfx, 0.85);
console.log('ok');
