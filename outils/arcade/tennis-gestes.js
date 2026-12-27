// Lecture de l'effet dans le geste du doigt : des milliers de levers simulés, tremblés, glissés ou francs, passés à la fonction du jeu (lireEffet).
// Gestes fabriqués par le calcul, pas relevés sur de vrais doigts. Usage : node outils/arcade/tennis-gestes.js [gestes par cas : 4000]
const path = require('path'), R = path.join(__dirname, '..', '..'); globalThis.window = globalThis; require(path.join(R, 'arcade/socle.js')); require(path.join(R, 'arcade/jeux/tennis.js'));
const { lireEffet } = PharmacoArcadeNiveaux.tennis._coeur, N = +process.argv[2] || 4000, H = Math.random, g = () => { let a = 0; for (let i = 0; i < 6; i++) a += H(); return (a - 3) / 0.707; };
// Un geste : fait(t) donne le chemin voulu (t de -0.5 à 0, l'instant du lever), tremble : amplitude du tremblement (pixels du jeu) ; l'écran le relève hz fois par seconde et ne dit rien si rien ne bouge.
function geste(fait, tremble, hz) { const G = [], f = 6 + 5 * H(), p = H() * 6.3, q = H() * 6.3; let x0 = 1e9, y0 = 1e9; for (let t = -0.5 + H() / hz; t <= 0; t += 1 / hz) { const [x, y] = fait(t), X = x + tremble * (Math.sin(t * f * 6.3 + p) + 0.3 * g()), Y = y + tremble * (Math.sin(t * f * 6.3 + q) + 0.3 * g()); if (Math.hypot(X - x0, Y - y0) > 0.4) { G.push([t, X, Y]); x0 = X; y0 = Y; } } return lireEffet(G, 0); }
const u = (a, b) => a + (b - a) * H(), CAS = {
  // À plat attendu.
  'doigt immobile, tremblement léger (2 px)': [0, () => geste(() => [0, 0], 2, u(55, 120))],
  'doigt immobile, tremblement fort (6 px)': [0, () => geste(() => [0, 0], 6, u(55, 120))],
  'le doigt roule en se levant (5 à 16 px)': [0, () => { const a = u(0, 6.3), l = u(5, 16), d = u(0.03, 0.08); return geste(t => t < -d ? [0, 0] : [Math.cos(a) * l * (1 + t / d), Math.sin(a) * l * (1 + t / d)], 2, u(55, 120)); }],
  'levé en pleine visée lente (60 à 200 px/s)': [0, () => { const a = u(0, 6.3), v = u(60, 200); return geste(t => [Math.cos(a) * v * t, Math.sin(a) * v * t], 2, u(55, 120)); }],
  'levé en pleine visée rapide (200 à 600 px/s)': [0, () => { const a = u(0, 6.3), v = u(200, 600); return geste(t => [Math.cos(a) * v * t, Math.sin(a) * v * t], 2, u(55, 120)); }],
  'visée rapide qui vient de commencer (60 à 140 px en 0,15 à 0,3 s)': [0, () => { const a = u(0, 6.3), l = u(60, 140), d = u(0.15, 0.3); return geste(t => { const k = Math.max(0, 1 + t / d); return [Math.cos(a) * l * k, Math.sin(a) * l * k]; }, 2, u(55, 120)); }],
  // Effet attendu.
  'petit coup franc (45 à 90 px en 0,06 à 0,1 s)': [1, s => coup(s, 45, 90, 0.06, 0.1, 0.35)],
  'petit coup timide (28 à 45 px en 0,07 à 0,11 s)': [1, s => coup(s, 28, 45, 0.07, 0.11, 0.35)],
  'petit coup franc, écran lent (30 relevés par seconde)': [1, s => coup(s, 45, 90, 0.06, 0.1, 0.35, 30)],
  'petit coup franc après une visée (150 px/s)': [1, s => coup(s, 45, 90, 0.06, 0.1, 0.35, 0, 150)],
};
function coup(s, l0, l1, d0, d1, biais, hz, v) { const l = u(l0, l1), d = u(d0, d1), b = u(-biais, biais), a = u(0, 6.3); return geste(t => { const k = Math.max(0, 1 + t / d), m = v ? v * Math.min(t, -d) : 0; return [Math.cos(a) * m + Math.sin(b) * l * k, Math.sin(a) * m - s * Math.cos(b) * l * k]; }, 2, hz || u(55, 120)); }
let ko = 0; for (const nom in CAS) { const [eff, f] = CAS[nom]; let faux = 0, inverse = 0; for (let i = 0; i < N; i++) { const s = eff ? i % 2 ? 1 : -1 : 0, r = f(s); if (r !== s) faux++; if (eff && r === -s) inverse++; } const p = 100 * faux / N; console.log((eff ? 'EFFET ' : 'À PLAT ') + nom.padEnd(70), 'mal lus ' + p.toFixed(1) + ' %' + (eff ? ', à l\'envers ' + (100 * inverse / N).toFixed(1) + ' %' : '')); if (/immobile|roule|franc \(/.test(nom) && p > 3) ko = 1; }
process.exit(ko);
