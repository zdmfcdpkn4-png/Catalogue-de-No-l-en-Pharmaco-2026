// Banc du xylophone du blind test (xylophone.js) :
//   node outils/essai-xylophone.js "$PWD" [dossier des captures]    passe les contrôles, écrit captures et extraits sonores
//   node outils/essai-xylophone.js "$PWD" servir [port]              sert la page de démonstration (8765 par défaut)
// Aucun serveur d'api. Le banc n'a pas d'oreille : il contrôle le graphe audio (fréquences, instants programmés sur
// l'horloge audio), un rendu hors ligne (niveau, spectre, extinction) et la page. Le timbre se juge à l'écoute, sur la
// page de démonstration ou sur les extraits .wav du dossier. Gammes et ritournelle inventée seulement : aucun air du concours.
const http = require('http'), fs = require('fs'), path = require('path');
const repo = path.resolve(process.argv[2] || '.');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const f = path.join(repo, u.pathname === '/' ? 'outils/xylophone-demo.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store'); fs.createReadStream(f).pipe(res);
});
if (process.argv[3] === 'servir') {
  const port = Number(process.argv[4]) || 8765;
  server.listen(port, '0.0.0.0', () => console.log('Démonstration du xylophone : http://localhost:' + port + '/outils/xylophone-demo.html  (Ctrl+C pour arrêter)'));
  return;
}
const { chromium } = require('playwright');
const dossier = path.resolve(process.argv[3] || 'essai-xylophone');
fs.mkdirSync(dossier, { recursive: true });

// Témoins posés avant la page : chaque oscillateur démarré (fréquence, instant programmé, instant de la programmation),
// chaque arrêt, la séance audio d'iOS simulée, et les lames frappées.
const TEMOIN = () => {
  window.__osc = []; window.__stops = 0; window.__seances = [];
  const A = window.AudioContext;
  const d = A.prototype.createOscillator;
  A.prototype.createOscillator = function () {
    const o = d.call(this), c = this, s = o.start.bind(o), p = o.stop.bind(o);
    o.start = t => { window.__osc.push({ f: o.frequency.value, t, a: c.currentTime }); return s(t); };
    o.stop = t => { window.__stops++; return p(t); };
    return o;
  };
  // Règle des navigateurs, simulée en plus strict que Safari : Chromium sans tête laisse sortir le son sans geste, et
  // les appels du banc comptent pour lui comme des gestes. Ici un contexte créé hors d'un vrai évènement de toucher,
  // de clic ou de clavier reste suspendu, et resume() ne répond que pendant un tel évènement, pas un instant après.
  let geste = false;
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(e => window.addEventListener(e, v => { if (!v.isTrusted) return; geste = true; setTimeout(() => { geste = false; }, 0); }, true));
  // Pannes de Safari simulées (signalement du 25 décembre) : __fige, l'horloge du contexte rend toujours la même
  // valeur alors que son état reste « running » (__degel : suspendre la relance, parade connue) ; __sourd, le contexte
  // reste suspendu même dans un geste ; __lent, l'horloge ne démarre qu'après ce délai. __figer(degel) fige les
  // contextes ouverts, __pannes règle ceux qui seront créés ensuite.
  window.__ctxs = []; window.__pannes = {};
  window.AudioContext = class extends A {
    constructor(o) { super(o); window.__ctxs.push(this); this.__ne = performance.now(); Object.assign(this, window.__pannes); if (!geste) { this.__bloque = true; super.suspend(); } }
    get state() { return this.__bloque || this.__sourd ? 'suspended' : super.state; }
    get currentTime() { return this.__fige !== undefined ? this.__fige : this.__lent && performance.now() - this.__ne < this.__lent ? 0 : super.currentTime; }
    suspend() { if (this.__degel) this.__fige = undefined; return super.suspend(); }
    resume() { if (this.__sourd || (this.__bloque && !geste)) return new Promise(() => {}); this.__bloque = false; return super.resume(); }
  };
  window.__etats = () => window.__ctxs.map(c => Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get.call(c)); // l'état réel, sans la simulation
  window.__figer = degel => window.__ctxs.forEach(c => { if (c.state !== 'closed') { c.__fige = c.currentTime; c.__degel = Boolean(degel); } });
  let type = 'auto';
  Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { get type() { return type; }, set type(v) { type = v; window.__seances.push(v); } } });
  window.__lames = []; window.__mail = [];
  // Une frappe retire puis remet la classe « on » : une seule frappe comptée par élément et par lot de mutations.
  document.addEventListener('DOMContentLoaded', () => new MutationObserver(L => new Set(L.map(m => m.target)).forEach(n => {
    if (!n.classList || !n.classList.contains('on')) return;
    if (n.classList.contains('xy-l')) window.__lames.push(Array.from(n.parentNode.querySelectorAll('.xy-l')).indexOf(n));
    if (n.classList.contains('xy-m')) window.__mail.push(n.style.getPropertyValue('--x'));
  })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }));
};
const wav = (f32, sr) => {
  const b = Buffer.alloc(44 + f32.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + f32.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(f32.length * 2, 40);
  f32.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
};

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/outils/xylophone-demo.html';
  const br = await chromium.launch();
  const res = [];
  const ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK    ' : 'ÉCHEC ') + t); };
  const ouvrir = async (opt, params) => {
    const ctx = await br.newContext(opt); await ctx.addInitScript(TEMOIN);
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(base + '?' + (params || 'tempo=200')); await page.waitForSelector('.xy'); await page.evaluate(() => document.fonts.ready);
    return { ctx, page, errs };
  };
  const TEL = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const fins = page => page.evaluate(() => window.__fins.slice());
  const fin = (page, n) => page.waitForFunction(k => window.__fins.length >= k, n, { timeout: 15000 });
  const btn = page => page.evaluate(() => { const b = document.querySelector('.xy-btn'); return { t: b.textContent, d: b.disabled, go: b.classList.contains('go') }; });

  /* ---------- Téléphone : montage, lecture refusée sans geste, lecture d'une gamme ---------- */
  let { ctx, page, errs } = await ouvrir(TEL);
  await page.evaluate(() => { window.__vib = []; window.PharmacoVibre = n => { window.__vib.push(n); return true; }; });
  ok(await page.evaluate(() => typeof PharmacoXylophone.monter === 'function' && typeof PharmacoXylophone.eveil === 'function' && PharmacoXylophone.etendue.join() === '48,108'), 'interface : monter, eveil, étendue 48 à 108');
  ok(await page.evaluate(() => document.querySelectorAll('.xy .xy-l').length === 8 && Boolean(document.querySelector('.xy .xy-m')) && ['jouer', 'arreter', 'demonter'].every(k => typeof window.__x[k] === 'function')), 'montage : huit lames, une mailloche, { jouer, arreter, demonter }');
  ok(/mode silencieux/.test(await page.textContent('.xy-aide')) && await page.isVisible('.xy-aide'), 'rappel « Montez le volume et désactivez le mode silencieux » affiché');
  ok(await page.evaluate(() => !/[A-G]\d|do|ré|mi|fa|sol/i.test(document.querySelector('.xy-inst').textContent) && document.querySelector('.xy-inst').getAttribute('aria-hidden') === 'true'), 'lames sans nom de note, dessin masqué aux lecteurs d\'écran');
  await page.screenshot({ path: path.join(dossier, 'telephone-repos.png') });
  const r0 = await page.evaluate(() => window.__x.jouer()); await page.waitForTimeout(600);
  let b = await btn(page);
  ok(r0 === true && b.go && /Écouter/.test(b.t) && !b.d && (await fins(page)).length === 0 && (await page.evaluate(() => window.__osc.length)) === 0, 'sans geste du joueur : aucun son programmé, bouton « Écouter » mis en avant');
  await page.screenshot({ path: path.join(dossier, 'telephone-ecouter.png') });
  const t1 = Date.now(); await page.click('.xy-btn'); await page.waitForTimeout(250);
  b = await btn(page);
  ok(b.d && /Écoute en cours/.test(b.t) && !b.go, 'toucher « Écouter » : la lecture part, bouton neutralisé pendant l\'écoute');
  ok(await page.evaluate(() => window.__x.jouer()) === false, 'jouer() pendant une lecture : refusé');
  ok(await page.evaluate(() => window.__seances.slice(-1)[0]) === 'playback', 'séance audio « playback » pendant la lecture (parade au mode silencieux de l\'iPhone)');
  await page.waitForTimeout(700); await page.screenshot({ path: path.join(dossier, 'telephone-lecture.png') });
  await fin(page, 1); const d1 = (Date.now() - t1) / 1000;
  const osc = await page.evaluate(() => window.__osc.slice());
  const GAMME = [72, 74, 76, 77, 79, 81, 83, 84], hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // Par note, des oscillateurs démarrés au même instant : la fondamentale (la plus grave au-dessus de 250 Hz, le choc
  // sur le bâti est à 210 Hz), sa douzième, les modes hauts, le tube ; le témoin de fin de lecture est créé le premier.
  const groupes = new Map(); osc.slice(1).forEach(o => { const k = o.t.toFixed(6); groupes.set(k, (groupes.get(k) || []).concat(o)); });
  const G = Array.from(groupes.values()), fond = G.map(g => g.filter(o => o.f > 250).sort((a, b) => a.f - b.f)[0]);
  const NB = G[0].length;
  ok(G.length === 8 && G.every(g => g.length === NB) && fond.every((o, i) => Math.abs(o.f - hz(GAMME[i])) < 0.01) && G.every((g, i) => g.some(o => Math.abs(o.f - 3 * hz(GAMME[i])) < 0.05) && g.some(o => o.f > 5 * hz(GAMME[i]))), 'graphe : huit notes de ' + NB + ' oscillateurs, fondamentales exactes (MIDI 72 à 84), partiel à la douzième, modes hauts');
  const pas = fond.slice(1).map((o, i) => o.t - fond[i].t);
  ok(pas.every(p => Math.abs(p - 0.3) < 1e-9), 'horloge : notes espacées de 60/tempo à la nanoseconde près (0,3 s à 200), sur l\'horloge audio');
  ok(osc.every(o => o.a <= fond[0].t && o.t >= o.a), 'toute la lecture est programmée d\'avance, avant la première note');
  ok(Math.abs(d1 - (8 * 0.3 + 0.45 + 0.12)) < 0.6, 'durée de la lecture conforme (' + d1.toFixed(2) + ' s pour 2,97 s attendues, marge du banc comprise)');
  let F = await fins(page);
  ok(F.length === 1 && F[0].lecture === 1 && F[0].restantes === 2, 'onFin({ lecture: 1, restantes: 2 }) à la fin de la première lecture');
  const lames = await page.evaluate(() => window.__lames.slice()), mail = await page.evaluate(() => window.__mail.slice());
  ok(lames.length === 8 && lames.every((l, i) => !i || l >= lames[i - 1]) && lames[0] < lames[7] && new Set(mail).size > 3, 'dessin : une lame frappée par note, de gauche à droite pour une gamme montante, la mailloche se déplace (lames ' + lames.join(' ') + ')');
  ok(await page.evaluate(() => window.__seances.slice(-1)[0]) === 'auto', 'séance audio rendue (« auto ») à la fin de la lecture');
  ok(await page.evaluate(() => window.__vib.join()) === 'tic', 'vibration : un seul « tic », au lancement');

  /* ---------- Réécoutes ---------- */
  b = await btn(page); ok(b.t === 'Réécouter (2)' && !b.d, 'bouton « Réécouter (2) » après la première lecture');
  await page.click('.xy-btn'); await fin(page, 2); F = await fins(page); b = await btn(page);
  ok(F[1].lecture === 2 && F[1].restantes === 1 && b.t === 'Réécouter (1)', 'première réécoute décomptée : il en reste 1');
  await page.click('.xy-btn'); await fin(page, 3); F = await fins(page); b = await btn(page);
  ok(F[2].lecture === 3 && F[2].restantes === 0 && b.d && b.t === 'Plus de réécoute', 'seconde réécoute : il n\'en reste plus, bouton neutralisé');
  ok(await page.evaluate(() => window.__x.jouer()) === false && (await page.evaluate(() => window.__osc.length)) === 3 * (8 * NB + 1), 'réécoutes épuisées : jouer() refusé, rien de programmé');
  ok(await page.evaluate(() => window.__vib.join()) === 'tic,tic,tic', 'un « tic » par lecture, pas par note');

  /* ---------- Arrêt, onglet masqué, démontage ---------- */
  await page.click('#choix button:nth-child(3)'); await page.waitForTimeout(500); // arpèges : le clic réveille, monte et joue
  let n = await page.evaluate(() => window.__fins.length), st = await page.evaluate(() => window.__stops);
  await page.evaluate(() => window.__x.arreter()); await page.waitForTimeout(150);
  const nl = await page.evaluate(() => window.__lames.length); await page.waitForTimeout(900);
  b = await btn(page);
  ok((await page.evaluate(() => window.__fins.length)) === n && (await page.evaluate(() => window.__stops)) > st && (await page.evaluate(() => window.__lames.length)) === nl && b.t === 'Réécouter (2)' && !b.d, 'arreter() : sources coupées, plus aucune lame frappée, pas d\'onFin, réécoutes intactes');
  await page.click('.xy-btn'); await page.waitForTimeout(300);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(200); b = await btn(page);
  ok(b.t === 'Réécouter (1)' && !b.d, 'onglet à l\'arrière-plan : lecture arrêtée, la réécoute entamée reste décomptée');
  await page.evaluate(() => { delete document.hidden; });
  ok(await page.evaluate(() => { window.__x.demonter(); return !document.querySelector('.xy') && window.__x.jouer() === false; }), 'demonter() : élément vidé, jouer() refusé ensuite');
  ok(errs.length === 0, 'téléphone : aucune erreur de page' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await ctx.close();

  /* ---------- Le parcours prévu : éveil dans le geste, lecture après l'attente du serveur ---------- */
  ({ ctx, page, errs } = await ouvrir(TEL, 'tempo=200&relectures=0'));
  await page.evaluate(() => { document.querySelector('.eg-q').addEventListener('click', () => { PharmacoXylophone.eveil(); setTimeout(() => { window.__r = window.__x.jouer(); }, 700); }); });
  await page.click('.eg-q'); await page.waitForTimeout(1000); b = await btn(page);
  ok(await page.evaluate(() => window.__r) === true && b.d && !b.go && /Écoute en cours/.test(b.t), 'eveil() dans le geste puis jouer() 0,7 s plus tard (attente du serveur) : la lecture part sans autre toucher');
  await fin(page, 1); b = await btn(page);
  ok(b.d && b.t === 'Plus de réécoute' && (await fins(page))[0].restantes === 0, 'relectures : 0, aucune réécoute offerte');
  ok(await page.evaluate(() => { const p = PharmacoXylophone._partition([[30, 1], [null, 1], [120, .5], [60]], 120); return p.coups.map(c => c.m + '@' + c.t).join() === '54@0,108@1,60@1.25' && p.duree === 1.75; }), 'partition : silence respecté, hauteurs hors étendue ramenées par octaves, durée absente = un temps');
  ok(await page.evaluate(() => { const L = n => PharmacoXylophone._partition(n, 100).coups.map(c => c.l).join(''); return L([[60, 1], [62, 1], [64, 1]]) === '135' && L([[60, 1], [84, 1], [72, 1]]) === '074' && L(Array.from({ length: 25 }, (_, i) => [60 + i, 1])).length === 25; }), 'lames : petit ambitus centré, grand ambitus réparti sur les huit lames');
  ok(errs.length === 0, 'parcours prévu : aucune erreur de page' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await ctx.close();

  /* ---------- Son bloqué : horloge audio figée, contexte qui ne se réveille pas (signalement du 25 décembre) ---------- */
  const etat = page => page.evaluate(() => ({ t: document.querySelector('.xy-etat').textContent, bl: document.querySelector('.xy').classList.contains('bloque'), vis: document.querySelector('.xy-etat').getBoundingClientRect().height > 0, joue: document.querySelector('.xy').classList.contains('joue') }));
  const ctxs = page => page.evaluate(() => window.__etats());
  // 1. Horloge figée dès le départ, état « running » : la lecture est arrêtée sans être décomptée, « Écouter » revient.
  ({ ctx, page, errs } = await ouvrir(TEL));
  await page.evaluate(() => { window.__pannes = { __fige: 0 }; });
  await page.click('.xy-btn'); await page.waitForTimeout(300);
  b = await btn(page);
  ok(b.d && /Écoute en cours/.test(b.t), 'horloge figée : la lecture croit partir (état « running »)');
  await page.waitForTimeout(900); b = await btn(page); let e = await etat(page);
  ok(b.go && !b.d && /Écouter/.test(b.t) && e.bl && e.vis && !e.joue && /Le son est bloqué : touchez « Écouter »/.test(e.t), 'horloge figée 0,6 s : lecture arrêtée, bouton « Écouter » mis en avant, « Le son est bloqué : touchez « Écouter ». »');
  ok((await fins(page)).length === 0 && (await page.evaluate(() => window.__seances.slice(-1)[0])) === 'playback', 'panne : pas de fin de lecture annoncée, séance audio gardée « playback » pour la reprise');
  await page.screenshot({ path: path.join(dossier, 'telephone-son-bloque.png') });
  await page.waitForTimeout(1200); b = await btn(page);
  ok(b.go && (await page.evaluate(() => window.__ctxs.length)) === 1, 'parade sans toucher (suspendre, reprendre) restée sans effet : le bouton reste, pas de boucle');
  await page.evaluate(() => { window.__pannes = {}; });
  await page.click('.xy-btn'); await page.waitForTimeout(300); b = await btn(page); e = await etat(page);
  let cs = await ctxs(page);
  ok(cs.length === 2 && cs[0] === 'closed' && cs[1] === 'running' && b.d && /^Écoute en cours/.test(b.t) && !e.bl, 'toucher « Écouter » : contexte fermé, contexte neuf ouvert dans le geste, la lecture repart (' + cs.join(', ') + ')');
  await fin(page, 1); F = await fins(page); b = await btn(page);
  ok(F.length === 1 && F[0].lecture === 1 && F[0].restantes === 2 && b.t === 'Réécouter (2)', 'la lecture en panne n\'est pas décomptée : première lecture, deux réécoutes intactes');
  ok((await page.evaluate(() => window.__seances.slice(-1)[0])) === 'auto' && errs.length === 0, 'séance audio rendue à la fin, aucune erreur de page' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  // 2. Horloge figée en cours d'air, que suspendre puis reprendre relance : l'air repart seul, sans toucher.
  await page.click('#choix button:nth-child(1)'); await page.waitForTimeout(700); // un lecteur neuf : la parade n'est tentée qu'une fois par lecteur
  await page.evaluate(() => window.__figer(true)); await page.waitForTimeout(400);
  ok((await btn(page)).d, 'horloge figée en cours d\'air : rien avant 0,6 s');
  await fin(page, 2); F = await fins(page); cs = await ctxs(page);
  ok(F[1].lecture === 1 && F[1].restantes === 2 && cs.length === 2 && cs[1] === 'running', 'panne en cours d\'air levée par la parade : l\'air repart seul sur le même contexte, sans toucher, et n\'est compté qu\'une fois');
  // 3. Seconde panne du même lecteur : la parade n'est plus tentée, le bouton attend le toucher.
  await page.click('.xy-btn'); await page.waitForTimeout(500);
  await page.evaluate(() => window.__figer(true)); await page.waitForTimeout(1400); b = await btn(page); e = await etat(page);
  ok(b.go && e.bl && (await fins(page)).length === 2, 'seconde panne du même lecteur : pas de reprise automatique, « Écouter » attend le toucher');
  await page.click('.xy-btn'); await fin(page, 3); F = await fins(page); cs = await ctxs(page);
  ok(F[2].lecture === 2 && F[2].restantes === 1 && cs.length === 3 && cs[1] === 'closed' && cs[2] === 'running', 'toucher : troisième contexte, la réécoute est jouée et comptée une fois');
  await ctx.close();
  // 4. Contexte qui ne se réveille pas, même dans un geste : le second toucher en ouvre un autre.
  ({ ctx, page, errs } = await ouvrir(TEL));
  await page.evaluate(() => { window.__pannes = { __sourd: true }; window.__x.jouer(); window.__pannes = {}; }); await page.waitForTimeout(500);
  await page.click('.xy-btn'); await page.waitForTimeout(600); b = await btn(page); e = await etat(page);
  ok(b.go && !e.bl && /Touchez « Écouter »/.test(e.t) && (await page.evaluate(() => window.__ctxs.length)) === 1, 'contexte sourd : un premier toucher ne lance rien, le bouton reste');
  await page.click('.xy-btn'); await page.waitForTimeout(300); b = await btn(page); cs = await ctxs(page);
  ok(cs.length === 2 && cs[0] === 'closed' && b.d && /^Écoute en cours/.test(b.t), 'second toucher : contexte neuf, la lecture part');
  await fin(page, 1); ok((await fins(page))[0].lecture === 1 && errs.length === 0, 'contexte sourd : lecture menée à son terme, aucune erreur de page' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await ctx.close();
  // 5. Sortie lente à s'ouvrir (horloge qui ne démarre qu'après 1 s) : déclarée en panne une fois, puis tolérée.
  ({ ctx, page, errs } = await ouvrir(TEL));
  await page.evaluate(() => { window.__pannes = { __lent: 1300 }; });
  await page.click('.xy-btn'); await page.waitForTimeout(1000); b = await btn(page);
  ok(b.go, 'sortie lente (1,3 s) : première lecture déclarée en panne à 0,6 s');
  await page.waitForTimeout(1300); await page.click('.xy-btn'); await page.waitForTimeout(1900); b = await btn(page);
  ok(b.d && /^Écoute en cours/.test(b.t), 'sortie lente : après une panne le délai passe à 1,5 s, la lecture suivante n\'est pas coupée');
  await fin(page, 1); F = await fins(page);
  ok(F.length === 1 && F[0].lecture === 1 && errs.length === 0, 'sortie lente : l\'air finit par jouer, pas de panne sans fin');
  await ctx.close();

  /* ---------- Mailloche réaliste (demande du pharmacien, 13 décembre) ---------- */
  // Tête propre à chaque instrument, contact au bon endroit, geste complet (élan, contact, rebond), manche qui plie,
  // ombre sur la lame, lame qui vibre ; les animations ne touchent qu'aux transformations et à l'opacité (coût minime).
  const TETES = { xylophone: 15, marimba: 21, vibraphone: 19, glockenspiel: 12, celesta: 12 };
  for (const tb of Object.keys(TETES)) {
    ({ ctx, page, errs } = await ouvrir(TEL, 'tempo=120&timbre=' + tb));
    const g = await page.evaluate(() => {
      const m = document.querySelector('.xy-m'), i = m.querySelector('i'), em = m.querySelector('em'), om = m.querySelector('b');
      const centre = () => { const r = em.getBoundingClientRect(), o = m.getBoundingClientRect(); return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top]; };
      const repos = centre();
      i.style.transform = 'translateY(0) rotate(36deg)'; const contact = centre(); i.style.transform = '';
      return { parts: Boolean(i && em && om && m.querySelector('s')), tete: em.offsetWidth, repos, contact };
    });
    const R = TETES[tb] / 2;
    ok(g.parts && Math.abs(g.tete - TETES[tb]) < 0.6 && Math.abs(g.contact[0]) < 1.5 && Math.abs(g.contact[1] + R) < 1.5 && g.repos[1] < g.contact[1] - 10,
      tb + ' : tête de ' + Math.round(g.tete) + ' px, posée sur le point visé au contact (' + g.contact.map(v => v.toFixed(1)).join(', ') + '), levée de ' + Math.round(g.contact[1] - g.repos[1]) + ' px en garde');
    await page.click('.xy-btn'); await page.waitForTimeout(260);
    const a = await page.evaluate(() => { const m = document.querySelector('.xy-m'), n = s => getComputedStyle(m.querySelector(s)).animationName, l = document.querySelector('.xy-l.on'); return { bras: n('i'), manche: n('s'), tete: n('em'), ombre: n('b'), lame: l ? getComputedStyle(l).animationName : '', duree: l ? getComputedStyle(l).animationDuration : '' }; });
    const rigide = tb === 'glockenspiel' || tb === 'celesta';
    ok(a.bras === 'xy-bras' && a.manche === (rigide ? 'xy-manche-r' : 'xy-manche') && a.tete === (rigide ? 'xy-tete-r' : 'xy-tete') && a.ombre === 'xy-ombre' && a.lame === 'xy-f' && errs.length === 0,
      tb + ' : geste complet (' + [a.bras, a.manche, a.tete, a.ombre].join(', ') + '), lame qui vibre ' + a.duree);
    if (tb === 'xylophone') {
      // Le geste : contact à 23 % de 0,3 s (69 ms), alors que la mailloche part 70 ms avant la note ; élan avant, rebond après.
      const k = await page.evaluate(() => {
        const r = []; for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; } for (const x of rs) if (x.type === 7 && /^xy-(bras|manche|tete|ombre|manche-r|tete-r|f)$/.test(x.name)) r.push(x); }
        const props = new Set(); r.forEach(kf => Array.from(kf.cssRules).forEach(c => Array.from(c.style).forEach(p => props.add(p))));
        const bras = r.find(x => x.name === 'xy-bras'), ang = Array.from(bras.cssRules).map(c => [c.keyText, +/rotate\((\d+)deg\)/.exec(c.style.transform)[1]]);
        return { props: [...props].sort(), ang };
      });
      const A = Object.fromEntries(k.ang);
      ok(A['23%'] === 36 && A['9%'] > A['0%'] && A['34%'] > A['23%'] && A['44%'] < A['34%'] && A['44%'] > A['23%'] && A['100%'] === A['0%'],
        'geste : garde ' + A['0%'] + '°, élan ' + A['9%'] + '°, contact ' + A['23%'] + '° à 69 ms (la mailloche part 70 ms avant la note), rebond ' + A['34%'] + '°, retombée ' + A['44%'] + '° sans retoucher la lame');
      ok(k.props.every(p => /^(transform|opacity|filter|box-shadow|animation-timing-function)$/.test(p)),
        'animations de la mailloche et de la lame : transformations, opacité et éclat seulement (' + k.props.join(', ') + ')');
      await page.locator('.xy').screenshot({ path: path.join(dossier, 'mailloche-xylophone.png') });
    }
    await ctx.close();
  }

  /* ---------- Mouvement réduit ---------- */
  ({ ctx, page, errs } = await ouvrir(Object.assign({ reducedMotion: 'reduce' }, TEL)));
  await page.click('.xy-btn'); await page.waitForTimeout(450);
  const calme = await page.evaluate(() => { const l = document.querySelector('.xy-l.on'), m = document.querySelector('.xy-m'); return { cls: document.querySelector('.xy').classList.contains('calme'), mail: getComputedStyle(m).display, anim: l ? getComputedStyle(l).animationName : '', tr: l ? getComputedStyle(l).transform : '', mouv: window.__mail.length }; });
  ok(calme.cls && calme.mail === 'none' && calme.anim === 'xy-fc' && calme.tr === 'none' && calme.mouv === 0, 'mouvement réduit : la lame s\'éclaire sans bouger, mailloche retirée');
  await page.screenshot({ path: path.join(dossier, 'telephone-mouvement-reduit.png') });
  await fin(page, 1); ok((await page.evaluate(() => window.__lames.length)) === 8 && errs.length === 0, 'mouvement réduit : huit lames éclairées, aucune erreur');
  await ctx.close();

  /* ---------- Ambiance de soirée ---------- */
  ({ ctx, page, errs } = await ouvrir(TEL, 'tempo=200'));
  const so = await page.evaluate(() => { const sc = document.querySelector('.xy-sc'), pj = Array.from(document.querySelectorAll('.xy-pj')); return { sc: Boolean(sc), cache: sc && sc.getAttribute('aria-hidden'), dans: Boolean(sc && sc.querySelector('.xy-inst')), pj: pj.length, lp: document.querySelectorAll('.xy-lp').length, anim: pj.map(e => getComputedStyle(e).animationName).join(), clic: pj.map(e => getComputedStyle(e).pointerEvents).join() }; });
  ok(so.sc && so.cache === 'true' && so.dans && so.pj === 3 && so.lp === 3 && so.anim === 'xy-pj,xy-pj,xy-pj' && so.clic === 'none,none,none', 'ambiance de soirée par défaut : scène masquée aux lecteurs d\'écran, trois projecteurs qui balaient, sans prise sur les touchers');
  await page.click('.xy-btn'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => document.querySelector('.xy').classList.contains('joue') && document.querySelector('.xy-sc').classList.contains('pop')) && errs.length === 0, 'pendant l\'air : projecteurs renforcés, la scène s\'éclaire à chaque frappe, aucune erreur');
  await page.locator('.xy').screenshot({ path: path.join(dossier, 'ambiance-soiree.png') });
  await ctx.close();
  ({ ctx, page, errs } = await ouvrir(TEL, 'tempo=200&ambiance=non'));
  await page.click('.xy-btn'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !document.querySelector('.xy-sc') && !document.querySelector('.xy-pj') && Boolean(document.querySelector('.xy > .xy-inst')) && window.__lames.length > 0) && errs.length === 0, 'ambiance « non » : l\'instrument seul, lecture inchangée');
  await ctx.close();
  ({ ctx, page, errs } = await ouvrir(Object.assign({}, TEL, { reducedMotion: 'reduce' }), 'tempo=200'));
  ok(await page.evaluate(() => Array.from(document.querySelectorAll('.xy-pj')).every(e => getComputedStyle(e).animationName === 'none') && getComputedStyle(document.querySelector('.xy-sc'), '::after').animationName === 'none'), 'ambiance en mouvement réduit : projecteurs et lumières fixes');
  await ctx.close();

  /* ---------- 320 px de large ---------- */
  ({ ctx, page, errs } = await ouvrir({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'tempo=200&air=Ritournelle'));
  await page.evaluate(() => { document.querySelector('h1').remove(); document.querySelectorAll('.choix').forEach(e => e.remove()); document.querySelector('label').remove(); });
  await page.click('.xy-btn'); await page.waitForTimeout(600);
  const g = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), x = r('.xy'), o = Array.from(document.querySelectorAll('.eg-opt')).map(e => e.getBoundingClientRect()), l = Array.from(document.querySelectorAll('.xy-l')).map(e => e.getBoundingClientRect()); return { sw: document.documentElement.scrollWidth, xl: x.left, xr: x.right, xh: x.height, bas: Math.max.apply(null, o.map(e => e.bottom)), lmin: Math.min.apply(null, l.map(e => e.width)), ldr: l[7].right, bh: r('.xy-btn').height }; });
  ok(g.sw <= 320 && g.xl >= 0 && g.xr <= 320 && g.ldr <= g.xr, '320 px : pas de débordement horizontal');
  ok(g.xh <= 300 && g.bas <= 568, '320 x 568 : xylophone de ' + Math.round(g.xh) + ' px de haut, les quatre propositions restent à l\'écran (bas à ' + Math.round(g.bas) + ' px)');
  ok(g.lmin >= 20 && g.bh >= 44, '320 px : lames lisibles (' + g.lmin.toFixed(0) + ' px), bouton de 44 px au moins');
  await page.screenshot({ path: path.join(dossier, 'telephone-320.png') });
  ok(errs.length === 0, '320 px : aucune erreur de page');
  await ctx.close();

  /* ---------- Ordinateur ---------- */
  ({ ctx, page, errs } = await ouvrir({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }, 'tempo=200&air=Ritournelle'));
  await page.click('.xy-btn'); await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(dossier, 'ordinateur-lecture.png') });
  await fin(page, 1); ok(errs.length === 0 && (await page.evaluate(() => window.__lames.length)) === 16, 'ordinateur : ritournelle jouée (16 notes, silences sautés), aucune erreur');

  /* ---------- Rendu hors ligne : niveau, spectre, extinction ; extraits à écouter ---------- */
  const rendu = (notes, tempo, timbre) => page.evaluate(async ([N, T, I]) => {
    const p = PharmacoXylophone._partition(N, T), sr = 44100, c = new OfflineAudioContext(1, Math.ceil((p.duree + 1.2) * sr), sr);
    PharmacoXylophone._tracer(c, PharmacoXylophone._chaine(c), p, 0.05, I); // la chaîne de la page : salle et limiteur compris
    return Array.from((await c.startRendering()).getChannelData(0));
  }, [notes, tempo, timbre]);
  const rms = (x, a, z) => { let s = 0; for (let i = a; i < z; i++) s += x[i] * x[i]; return Math.sqrt(s / (z - a)); };
  const raie = (x, f, a, z) => { let re = 0, im = 0; for (let i = a; i < z; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / 44100); im += x[i] * Math.sin(2 * Math.PI * f * i / 44100); } return 2 * Math.hypot(re, im) / (z - a); };
  const la = await rendu([[69, 4]], 120), S = 44100, d0 = Math.round(0.05 * S);
  const a1 = raie(la, 440, d0, d0 + 4410), a3 = raie(la, 1320, d0, d0 + 4410), faux = Math.max(raie(la, 880, d0, d0 + 4410), raie(la, 660, d0, d0 + 4410));
  ok(la.every(Number.isFinite) && a1 > 0.1 && a3 > a1 * 0.03 && a3 < a1 && faux < a1 * 0.08, 'la 440 rendu hors ligne : raie à 440 Hz dominante, douzième à 1320 Hz présente, rien à l\'octave ni à la quinte (440 : ' + a1.toFixed(3) + ', 1320 : ' + a3.toFixed(3) + ')');
  const e0 = rms(la, d0, d0 + 2205), e1 = rms(la, d0 + Math.round(0.8 * S), d0 + Math.round(0.9 * S)), e2 = rms(la, d0 + Math.round(1.8 * S), d0 + Math.round(1.9 * S));
  ok(e1 < e0 * 0.2 && e2 < e0 * 0.01, 'extinction courte : ' + (20 * Math.log10(e1 / e0)).toFixed(0) + ' dB à 0,8 s, ' + (20 * Math.log10(e2 / e0)).toFixed(0) + ' dB à 1,8 s');
  // Le limiteur de la page retarde tout le son de quelques millisecondes : la montée se mesure depuis le premier signal.
  const deb = la.findIndex(v => Math.abs(v) > 0.004), att = la.findIndex((v, i) => i >= deb && Math.abs(v) > 0.05);
  ok(deb > 0 && att - deb < 0.005 * S && deb - d0 < 0.012 * S, 'attaque de mailloche : le son monte en moins de 5 ms (' + ((att - deb) / S * 1000).toFixed(1) + ' ms), ' + ((deb - d0) / S * 1000).toFixed(1) + ' ms de retard dû au limiteur');
  const extraits = { gamme: [[72, 1], [74, 1], [76, 1], [77, 1], [79, 1], [81, 1], [83, 1], [84, 2]], etendue: Array.from({ length: 21 }, (_, i) => [48 + i * 3, .5]), rapide: Array.from({ length: 25 }, (_, i) => [72 + i, .25]) };
  let cretes = [];
  for (const k of Object.keys(extraits)) {
    const x = await rendu(extraits[k], 120), cr = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    cretes.push(k + ' ' + cr.toFixed(2)); fs.writeFileSync(path.join(dossier, 'xylophone-' + k + '.wav'), wav(x, S));
    ok(cr > 0.15 && cr < 0.9 && x.every(Number.isFinite), 'rendu « ' + k + ' » : crête à ' + cr.toFixed(2) + ' (ni muet ni saturé), extrait écrit');
  }
  /* ---------- Les six timbres et les effets de jeu ---------- */
  ok(await page.evaluate(() => PharmacoXylophone.timbres.join()) === 'xylophone,marimba,vibraphone,celesta,glockenspiel,harpe', 'six timbres : xylophone, marimba, vibraphone, célesta, glockenspiel, harpe');
  const spectre = {};
  for (const tb of ['xylophone', 'marimba', 'vibraphone', 'celesta', 'glockenspiel', 'harpe']) {
    const x = await rendu([[69, 6]], 120, tb), cr = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), a = Math.round(0.056 * S), z = a + 4410;
    spectre[tb] = { f: raie(x, 440, a, z), d: raie(x, 1320, a, z), q: raie(x, 1760, a, z), b: raie(x, 440 * 2.76, a, z), o: raie(x, 880.9, a, z), tenue: rms(x, a + S, a + S + 4410) / rms(x, a, a + 4410), cr };
    const g = await rendu(extraits.gamme, 120, tb); fs.writeFileSync(path.join(dossier, 'timbre-' + tb + '.wav'), wav(g, S));
  }
  const sp = spectre;
  ok(Object.values(sp).every(v => v.cr > 0.12 && v.cr < 0.9 && v.f > 0.08), 'chaque timbre rendu hors ligne : fondamentale à 440 Hz présente, ni muet ni saturé (crêtes ' + Object.keys(sp).map(k => k + ' ' + sp[k].cr.toFixed(2)).join(', ') + ')');
  ok(sp.xylophone.d > 3 * sp.xylophone.q && sp.marimba.q > 3 * sp.marimba.d && sp.vibraphone.q > 3 * sp.vibraphone.d && sp.glockenspiel.b > 3 * sp.glockenspiel.d && sp.celesta.b > 3 * sp.celesta.d, 'signatures : douzième pour le xylophone, double octave pour le marimba et le vibraphone, partiel à 2,76 pour le glockenspiel et le célesta');
  ok(sp.vibraphone.tenue > 5 * sp.xylophone.tenue && sp.glockenspiel.tenue > 5 * sp.xylophone.tenue && sp.marimba.tenue > sp.xylophone.tenue, 'tenue : le métal sonne plus longtemps que le bois, le marimba plus que le xylophone');
  // La harpe (demande du pharmacien, 17 décembre) : corde pincée, partiels harmoniques ; l'octave est nette, la douzième
  // aussi (3 fois la fondamentale), rien au partiel 2,76 des barres de métal ; elle tient plus que le bois.
  ok(sp.harpe.o > 0.2 * sp.harpe.f && sp.harpe.d > 0.05 * sp.harpe.f && sp.harpe.b < 0.05 * sp.harpe.f && sp.harpe.tenue > 3 * sp.xylophone.tenue,
    'harpe : octave (' + (sp.harpe.o / sp.harpe.f).toFixed(2) + ') et douzième (' + (sp.harpe.d / sp.harpe.f).toFixed(2) + ') de la corde, rien à 2,76, tenue ' + (sp.harpe.tenue / sp.xylophone.tenue).toFixed(1) + ' fois celle du xylophone');
  ok(await page.evaluate(() => { const P = (n, t) => PharmacoXylophone._partition(n, t || 120).coups; const r = P([[72, 2, { tr: true }]]), o = P([[72, 1, { oct: true }]]), g = P([[60, 1], [84, 1, { gl: 72 }]]), n = P([[72, 1, { n: 0.5 }], [72, 1, { n: 9 }]]);
    return r.length === 11 && r.every(c => c.m === 72) && Math.abs(r[1].t - 0.09) < 1e-9 && r[10].t < 1 && o.map(c => c.m).join() === '72,84' && o[0].t === o[1].t && g.length > 4 && g[g.length - 1].m === 84 && g[g.length - 1].t === 0.5 && g.slice(1, -1).every((c, i, L) => c.t < 0.5 && c.t > 0.5 - 0.6 && (!i || c.m > L[i - 1].m)) && n[0].n === 0.5 && n[1].n === 1.5; }),
  'effets : roulement en frappes serrées sur la durée, doublure à l\'octave au même instant, glissando montant qui arrive sur la note à l\'heure, nuance bornée');
  ok(await page.evaluate(() => PharmacoXylophone._partition([[72, 1], [74, 1]], 120).coups.every(c => c.n === 1)), 'sans effet : partition inchangée, nuance 1');
  const effets = await rendu([[72, 2, { tr: true, n: .7 }], [79, 1, { gl: 67 }], [76, 1, { oct: true }], [84, 2, { gl: 72, n: 1.3, oct: true }], [null, .5], [67, 3, { tr: true, n: 1.2 }]], 120, 'xylophone');
  fs.writeFileSync(path.join(dossier, 'effets-xylophone.wav'), wav(effets, S));
  const ce = effets.reduce((m, v) => Math.max(m, Math.abs(v)), 0); ok(ce > 0.15 && ce < 0.95 && effets.every(Number.isFinite), 'rendu des effets : crête à ' + ce.toFixed(2) + ', extrait écrit');
  await ctx.close();
  for (const tb of ['marimba', 'vibraphone', 'celesta', 'glockenspiel', 'harpe']) {
    ({ ctx, page, errs } = await ouvrir(TEL, 'tempo=200&air=Effets&timbre=' + tb));
    await page.click('.xy-btn'); await page.waitForTimeout(700); await page.locator('.carte').screenshot({ path: path.join(dossier, 'timbre-' + tb + '.png') });
    await fin(page, 1);
    ok(errs.length === 0 && await page.evaluate(t => document.querySelector('.xy').classList.contains('t-' + t) && window.__lames.length > 20, tb), tb + ' : air à effets joué dans la page, dessin du timbre, aucune erreur');
    await ctx.close();
  }
  // Le dessin de la harpe : une harpe de concert dessinée (colonne, console, caisse, cordes fixes), huit cordes jouées tendues dans ce cadre, pas de mailloche ni de tubes ;
  // la corde pincée vibre (transformation et éclat seulement), et s'éclaire seulement en mouvement réduit.
  for (const reduit of [false, true]) {
    ({ ctx, page, errs } = await ouvrir(Object.assign(reduit ? { reducedMotion: 'reduce' } : {}, TEL), 'tempo=120&timbre=harpe'));
    const hp = await page.evaluate(() => {
      const L = Array.from(document.querySelectorAll('.xy-l')), cs = (e, p) => getComputedStyle(e, p || null), tb = document.querySelector('.xy-tb');
      return { n: L.length, larg: L.map(l => parseFloat(cs(l, '::before').width)), fond: cs(L[1]).backgroundImage, haut: L.map(l => l.getBoundingClientRect().height), mail: cs(document.querySelector('.xy-m')).display, tubes: cs(tb).display === 'none', cadre: cs(document.querySelector('.xy-pl')).backgroundImage.includes('svg'), col: document.querySelector('.xy-pl').getBoundingClientRect().height, perspective: cs(document.querySelector('.xy-pl')).transform,
        dans: (() => { const p = document.querySelector('.xy-pl').getBoundingClientRect(); return L.every(l => { const r = l.getBoundingClientRect(); return r.left >= p.left && r.right <= p.right && r.top >= p.top && r.bottom <= p.bottom; }); })() };
    });
    await page.click('.xy-btn'); await page.waitForTimeout(reduit ? 450 : 160);
    const an = await page.evaluate(() => { const l = document.querySelector('.xy-l.on'); return l ? getComputedStyle(l, '::before').animationName + '|' + getComputedStyle(l).animationName + '|' + getComputedStyle(l, '::after').animationName : ''; });
    if (!reduit) {
      ok(hp.n === 8 && hp.larg.every(w => w > 1 && w < 4) && hp.fond === 'none' && hp.haut.every((h, i) => !i || h < hp.haut[i - 1]) && hp.mail === 'none' && hp.tubes && hp.cadre && hp.dans && hp.col > 150 && hp.perspective === 'none',
        'harpe : huit cordes de ' + hp.larg[0] + ' px, de plus en plus courtes vers l\'aigu, tendues dans le cadre dessiné (' + Math.round(hp.col) + ' px de haut), ni mailloche ni tubes, de face');
      ok(an === 'xy-corde|none|xy-fuseau' && errs.length === 0, 'harpe : la corde pincée vibre et son fuseau s\'ouvre (' + an + '), aucune erreur');
      await page.waitForTimeout(500); await page.locator('.xy').screenshot({ path: path.join(dossier, 'harpe.png') });
    } else ok(an === 'xy-cordec|none|none' && errs.length === 0, 'harpe en mouvement réduit : la corde s\'éclaire sans bouger (' + an + ')');
    await ctx.close();
  }
  /* ---------- Le tableau de fin ---------- */
  ({ ctx, page, errs } = await ouvrir({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }));
  await page.evaluate(() => { window.__vib = []; window.PharmacoVibre = n => { window.__vib.push(n); return true; }; });
  await page.click('#voirBilan'); await page.waitForTimeout(1600);
  const tf = await page.evaluate(() => { const d = document.querySelector('.xy-fin'), r = s => d.querySelector(s).getBoundingClientRect(), l = r('.xy-fin-logo'), n = r('.xy-fin-note'), im = d.querySelector('.xy-fin-logo img');
    return { note: d.querySelector('.xy-fin-note').textContent, centre: Math.abs((l.left + l.right) - (n.left + n.right)) < 2 && Math.abs((l.top + l.bottom) - (n.top + n.bottom)) < 2, img: Boolean(im && im.naturalWidth > 0), airs: Array.from(d.querySelectorAll('.xy-fin-airs li')).map(x => x.className || 'vide').join(), ch: d.querySelectorAll('.xy-fin-ch span').length, sw: document.documentElement.scrollWidth, dr: r('.xy-fin-ch').right <= d.getBoundingClientRect().right, aria: d.getAttribute('aria-label') }; });
  ok(tf.note === '14/20' && tf.centre && tf.img, 'tableau de fin : le score compté jusqu\'à 14/20, au centre de la fleur du logo');
  ok(tf.airs === 'plein,plein,demi,vide,plein,demi,plein,plein,vide,plein' && tf.ch === 4 && /14 sur 20/.test(tf.aria), 'tableau de fin : une pastille par air (pleine, à demi, vide), quatre chiffres, libellé pour lecteur d\'écran');
  ok(tf.sw <= 320 && tf.dr && await page.evaluate(() => window.__vib.join()) === 'fin', 'tableau de fin : tient sur 320 px, vibration « fin »');
  await page.locator('.xy-fin').screenshot({ path: path.join(dossier, 'tableau-de-fin.png') });
  await page.click('.xy-fin .xy-btn');
  ok(await page.evaluate(() => window.__suite === true && !document.querySelector('.xy-fin')) && errs.length === 0, 'tableau de fin : « Continuer » le referme et appelle onSuite, aucune erreur');
  await ctx.close();
  ({ ctx, page, errs } = await ouvrir(Object.assign({ reducedMotion: 'reduce' }, TEL)));
  await page.click('#voirBilan');
  ok(await page.evaluate(() => document.querySelector('.xy-fin-note b').textContent === '14' && getComputedStyle(document.querySelector('.xy-fin-logo')).animationName === 'none'), 'tableau de fin en mouvement réduit : score posé d\'emblée, sans animation');
  await ctx.close();
  ({ ctx, page, errs } = await ouvrir(TEL, 'tempo=200&timbre=inconnu'));
  ok(await page.evaluate(() => document.querySelector('.xy').classList.contains('t-xylophone')), 'timbre inconnu : xylophone');

  await ctx.close();

  await br.close(); server.close();
  const bons = res.filter(Boolean).length;
  console.log('\n' + bons + ' / ' + res.length + ' contrôles passés. Captures et extraits : ' + dossier);
  process.exit(bons === res.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
