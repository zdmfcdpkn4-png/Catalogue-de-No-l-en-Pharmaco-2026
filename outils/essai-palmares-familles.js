// Fenêtre « Détail par famille » du palmarès (demande du pharmacien, 13 décembre) : serveur de vote réel (magasin en mémoire),
// serveur des Pharmacogames simulé au contrat `detail: true` arrêté avec l'orchestration. Contrôles : pas de bouton avant la
// première clôture ; bouton « nouveau » jusqu'à la première ouverture ; la fenêtre lit avec `detail: true` et le pseudo ; six
// familles ; en-têtes (nombre d'épreuves, maximum) ; carrousel de la plus récente à la plus ancienne, podiums (ex aequo sur la
// même marche), « provisoire », ligne du joueur ; relevés (rang, brut, note, tentatives, « non classé », « pas joué », grilles,
// paliers du blind test) ; brigades (moyenne, parts des membres qui font 100 %) ; enquête ; groupe restreint sans brigade ;
// ancien serveur ; Échap, voile, changement de page, focus rendu, Tab qui reste dans la fenêtre ; pas de défilement horizontal
// à 390 et 360 px ; rien d'animé en mouvement réduit ; le palmarès n'en change pas. Codes et noms factices.
// node outils/essai-palmares-familles.js [racine] [captures]
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || path.join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const { post, mag, le, h } = require('./essai-palmares-serveur.js'); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const TITRES = ['Les Sans Bulle', 'Flux Laminaire', 'Les Scellés'];
const P = [['Pipette', 0], ['Dr Flacon', 1], ['Capsule', 2], ['Sirop', 0], ['Gélule', 1], ['Bécher', 2]];
const EP = [
  { id: 'p1', f: 'j', titre: 'Bowling des flacons', jeu: 'bowling', porte: 1, jour: 1, max: 20, statut: 'provisoire', clos: '2026-12-30' },
  { id: 'c1', f: 'c', titre: 'Pharmadoku du 1er', porte: null, jour: 1, max: 9, statut: 'close', clos: '2026-12-06' },
  { id: 'p2', f: 'q', titre: 'Case de questions', porte: 2, jour: 2, max: 20, statut: 'close', clos: '2026-12-07' },
  { id: 'p3', f: 'j', titre: 'La hotte en folie', jeu: 'tir', porte: 3, jour: 3, max: 20, statut: 'close', clos: '2026-12-08' },
  { id: 'c6', f: 'c', titre: 'Pharmadoku du 6', porte: null, jour: 6, max: 9, statut: 'provisoire', clos: '2026-12-30' },
  { id: 'b24', f: 'b', titre: 'Blind test du 24', porte: null, jour: 24, max: 20, statut: 'provisoire', clos: '2026-12-29' }
];
const EV = {
  Pipette: { p1: { r: 1, sur: 4, b: 940, n: 10, p: 20, t: 3 }, c1: { p: 5, ok: 1, sur: 3, g: [1, 0, null] }, p2: { p: 12, ok: 3, sur: 5 }, p3: { r: 3, sur: 5, b: 500, n: 6, p: 11, t: 2 }, c6: { p: 9, ok: 3, sur: 3, g: [1, 1, 1] }, b24: { p: 10, ok: 7, sur: 10, v: [3, 2, 2] } },
  'Dr Flacon': { p1: { r: 2, sur: 4, b: 800, n: 8, p: 14, t: 2 }, c1: { p: 9, ok: 3, sur: 3, g: [1, 1, 1] }, p2: { p: 16, ok: 4, sur: 5 }, p3: { r: 1, sur: 5, b: 990, n: 10, p: 20, t: 3 }, c6: { p: 9, ok: 3, sur: 3, g: [1, 1, 1] } },
  Capsule: { p1: { r: 3, sur: 4, b: 610, n: 7, p: 8, t: 1 }, p2: { p: 12, ok: 3, sur: 5 }, p3: { r: 2, sur: 5, b: 720, n: 8, p: 16, t: 3 }, c6: { p: 9, ok: 3, sur: 3, g: [1, 1, 1] }, b24: { p: 13, ok: 8, sur: 10, v: [5, 2, 1] } },
  Sirop: { p1: { r: 4, sur: 4, b: 400, n: 4, p: 2, t: 2 }, c1: { p: 0, ok: 0, sur: 3, g: [0, null, null] }, p2: { p: 4, ok: 1, sur: 5 }, p3: { r: 4, sur: 5, b: 410, n: 5, p: 7, t: 1 } },
  'Gélule': { p1: { b: 0, n: 0, p: 0, t: 1 }, p2: { p: 0, ok: 0, sur: 5 }, p3: { r: 5, sur: 5, b: 120, n: 1, p: 2, t: 2 } },
  'Bécher': {}
};
const ENQ = [3, 0, 3];
let clos = 3, ancien = false, groupe = false, bilan = null; const demandes = [];
function enigme(b) {
  demandes.push(b);
  const detail = b.detail === true && !ancien;
  const L = P.map(([p, br]) => {
    const ev = EV[p], som = f => EP.filter(e => e.f === f).reduce((s, e) => s + (ev[e.id] ? ev[e.id].p : 0), 0), cl = Object.keys(ev).length;
    const o = { p, b: groupe ? undefined : br, a: [p.length % 30, p.length % 18, (p.length * 7) % 30], pqq: som('q'), pct: som('c'), pbt: som('b'), pj: som('j'), pe: cl ? ENQ[br] : 0, cl: Math.min(cl, 3), rep: cl };
    o.pq = o.pqq + o.pct + o.pbt; o.pts = o.pq + o.pj + o.pe;
    if (detail) o.ev = ev; else { delete o.pqq; delete o.pct; delete o.pbt; }
    return o;
  }).sort((x, y) => y.pts - x.pts || x.p.localeCompare(y.p, 'fr'));
  L.forEach((o, i) => { o.rang = i && L[i - 1].pts === o.pts ? L[i - 1].rang : i + 1; });
  const m = (v, n) => (n ? Math.round(v / n * 10) / 10 : 0);
  const T = groupe ? [] : [0, 1, 2].map(k => {
    const M = L.filter(o => o.b === k), A = M.filter(o => o.cl > 0), n = A.length, s = f => M.reduce((t, o) => t + (o[f] || 0), 0);
    const mq = m(M.reduce((t, o) => t + o.pq, 0), n), mj = m(s('pj'), n), enq = ENQ[k];
    const t = { b: k, n: M.length, actifs: n, moy: mq + mj, mq, mj, enq, tot: Math.round((mq + mj + enq) * 10) / 10, titre: TITRES[k], embleme: [2, 5, 9][k] };
    if (detail) t.fam = { q: m(s('pqq'), n), c: m(s('pct'), n), b: m(s('pbt'), n), j: mj };
    return t;
  }).sort((a, c) => c.tot - a.tot);
  T.forEach((t, i) => { t.rang = i + 1; });
  const moi = L.find(o => o.p === b.prenom);
  return { jour: 9, portes: Array.from({ length: 25 }, (_, i) => ({ n: i + 1, etat: i < clos ? 'close' : i < 9 ? 'ouverte' : 'avenir' })), classement: L, brigades: T, epreuves: detail ? EP : undefined, bilan: bilan || undefined, groupe: groupe || undefined, prenom: moi ? moi.p : undefined, profil: moi ? (groupe ? { a: moi.a } : { a: moi.a, b: moi.b }) : undefined };
}
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes' || (u === '/api/enigme' && q.method === 'POST')) { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } };
    if (u === '/api/votes') return h({ method: q.method, body: b }, res); if (b.code !== 'equipe') return res.status(401).json({ error: 'code' }); res.status(200).json(enigme(b)); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  mag.set('participants.json', { d: JSON.stringify({ noms: ['Alice', 'Bruno'] }), e: '"p"' }); le('2026-12-09T10:00:00+01:00');
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), err = []; let n = 0;
  const t = (c, m) => { n++; if (!c) err.push(m); };
  const entrer = async p => { await p.waitForSelector('#vtGate:not([hidden]), #plJ'); if (await p.$('#vtGate:not([hidden])')) { await p.fill('#vtCode', 'equipe'); await p.click('#vtGate button'); } await p.waitForSelector('#plJ'); };
  const sansCer = ctx => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pl-cer.plein{display:none!important}html.pl-cer-on,html.pl-cer-on body{overflow:visible!important}'; document.head.appendChild(s); }));
  const txt = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
  const txts = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, ' ').trim()), sel);
  const famille = async (p, k) => { await p.click('.pf-fams [data-fam="' + k + '"]'); await p.waitForTimeout(80); };
  const ligne = (p, nom) => p.locator('.pf-ln', { has: p.locator('.pf-nom b', { hasText: new RegExp('^' + nom + '$') }) });
  const ouvrirLigne = async (p, nom) => { const l = ligne(p, nom); await l.locator('.pf-lb').click(); await p.waitForTimeout(60); return l.evaluate(li => ({ ouvert: li.classList.contains('ouvert'), aria: li.querySelector('.pf-lb').getAttribute('aria-expanded'), txt: li.querySelector('.pf-tir-in').textContent.replace(/\s+/g, ' ').trim(), vu: getComputedStyle(li.querySelector('.pf-tir>div')).visibility })); };
  const deborde = p => p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, (() => { const f = document.querySelector('.pf-c'); return f ? f.scrollWidth - f.clientWidth : 0; })()));

  for (const [nom, vp] of [['ordi', { width: 1280, height: 900 }], ['tel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce' }); await sansCer(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => err.push(nom + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) err.push(nom + ' console ' + m.text()); });
    await p.goto(base + '/?ouverture=non&rappel=non'); await p.evaluate(() => { localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })); localStorage.removeItem('pm-familles-vu'); });
    clos = 0; ancien = false; groupe = false;
    await p.goto(base + '/?ouverture=non&rappel=non#vote'); await entrer(p); await p.waitForTimeout(300);
    t(!(await p.$('.pl-famb')), nom + ' : avant la première clôture, pas de bouton');
    clos = 3; await p.reload(); await p.waitForSelector('.pl-famb');
    const lignesAvant = await p.evaluate(() => document.querySelectorAll('.pl .pl-ln').length);
    t(/Détail par famille/.test(await txt(p, '.pl-famb')) && await p.$('.pl-famb.neuf em'), nom + ' : bouton « Détail par famille » marqué « nouveau »');
    demandes.length = 0;
    await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln');
    const d = demandes.find(x => x.detail === true);
    t(d && d.prenom === 'Pipette' && d.code === 'equipe' && d.n === undefined && d.action === undefined, nom + ' : lecture avec detail: true et le pseudo, sans action (' + JSON.stringify(demandes) + ')');
    const dlg = await p.evaluate(() => { const f = document.querySelector('.pf-fen'), r = f.getBoundingClientRect(); return { role: f.getAttribute('role'), modal: f.getAttribute('aria-modal'), focus: document.activeElement && document.activeElement.className, html: document.documentElement.classList.contains('pf-on'), r: [r.left, r.top, r.right, r.bottom].map(Math.round), w: innerWidth, h: innerHeight }; });
    t(dlg.role === 'dialog' && dlg.modal === 'true' && dlg.focus === 'pf-x' && dlg.html && dlg.r[0] >= 0 && dlg.r[1] >= 0 && dlg.r[2] <= dlg.w && dlg.r[3] <= dlg.h, nom + ' : fenêtre modale dans l\'écran, focus sur « Fermer » (' + JSON.stringify(dlg) + ')');
    t(!(await p.$('.pl-famb.neuf')) && !(await p.$('.pl-famb em')), nom + ' : « nouveau » retiré à la première ouverture');
    t((await txts(p, '.pf-fams button')).join('|') === "Général|Questions|Pharmadoku|Blind test|Jeux d'adresse|Enquête" && (await p.$$('.pf-fams img[src^="img/palmares/famille-"]')).length === 6, nom + ' : six familles avec leur jeton');
    // Général.
    const G = await txts(p, '.pf-ln .pf-nom b'), GV = await txts(p, '.pf-ln .pf-v');
    t(G.join() === 'Pipette,Dr Flacon,Capsule,Sirop,Gélule,Bécher' && GV.join() === '70 pts,68 pts,61 pts,16 pts,2 pts,0 pt', nom + ' : général des joueurs (' + G + ' / ' + GV + ')');
    t(/6 épreuves parues, plus l'enquête/.test(await txt(p, '.pf-tete small')) && await p.$('.pf-prov') && await p.evaluate(() => document.querySelector('.pf-ln.moi .pf-nom b').textContent === 'Pipette'), nom + ' : en-tête du général, mention provisoire, ma ligne surlignée');
    let o = await ouvrirLigne(p, 'Pipette');
    t(o.ouvert && o.aria === 'true' && o.vu === 'visible' && /Questions\s*12 pts/.test(o.txt) && /Pharmadoku\s*14 pts/.test(o.txt) && /Blind test\s*10 pts/.test(o.txt) && /Jeux d'adresse\s*31 pts/.test(o.txt) && /Enquête\s*3 pts/.test(o.txt), nom + ' : relevé général de Pipette (« ' + o.txt + ' »)');
    // Jeux d'adresse.
    await famille(p, 'j');
    t(/2 épreuves parues · 40 pts au plus/.test(await txt(p, '.pf-tete small')), nom + ' : en-tête des jeux d\'adresse (' + await txt(p, '.pf-tete small') + ')');
    const C = await p.evaluate(() => [...document.querySelectorAll('.pf-ep')].map(c => ({ t: c.querySelector('h4').textContent.replace(/\s+/g, ' ').trim(), s1: (c.querySelector('.pf-m.s1 small') || {}).textContent, v1: (c.querySelector('.pf-m.s1 .pf-mv') || {}).textContent, vous: (c.querySelector('.pf-vous') || {}).textContent })));
    t(C.length === 2 && /^La hotte en folie\s*porte 3$/.test(C[0].t) && /^Bowling des flacons\s*porte 1\s*provisoire$/.test(C[1].t) && C[0].s1 === 'Dr Flacon' && C[0].v1 === '990' && C[0].vous === 'Vous : 3e sur 5 · brut 500 · 11 pts · 2 tentatives' && C[1].vous === 'Vous : 1er sur 4 · brut 940 · 20 pts · 3 tentatives', nom + ' : cartes des jeux, la plus récente d\'abord, podium, provisoire, ma ligne (' + JSON.stringify(C) + ')');
    t((await txts(p, '.pf-ln .pf-nom b')).join() === 'Dr Flacon,Pipette,Capsule,Sirop,Gélule,Bécher', nom + ' : classement des jeux d\'adresse');
    o = await ouvrirLigne(p, 'Gélule');
    t(/La hotte en folie\s*porte 3\s*5e\s*sur 5\s*120\s*1\/10\s*2\s*2/.test(o.txt) && /Bowling des flacons \*\s*porte 1\s*non classé\s*0\s*0\/10\s*1\s*0/.test(o.txt) && /provisoire : l'épreuve reste ouverte/.test(o.txt), nom + ' : relevé de Gélule, non classé et provisoire (« ' + o.txt + ' »)');
    o = await ouvrirLigne(p, 'Bécher');
    t(/La hotte en folie\s*porte 3\s*pas joué\s*0/.test(o.txt), nom + ' : Bécher, pas joué (« ' + o.txt + ' »)');
    // Questions.
    await famille(p, 'q');
    const Q = await p.evaluate(() => { const c = document.querySelector('.pf-ep'); return { s1: c.querySelector('.pf-m.s1 small').textContent, s2: c.querySelector('.pf-m.s2 small').textContent, s3: !!c.querySelector('.pf-m.s3'), vous: c.querySelector('.pf-vous').textContent }; });
    t(Q.s1 === 'Dr Flacon' && Q.s2 === '2 ex aequo' && !Q.s3 && Q.vous === 'Vous : 3/5 justes · 12 pts · 2e', nom + ' : questions, ex aequo sur la 2e marche, pas de 3e, ma ligne (' + JSON.stringify(Q) + ')');
    // Pharmadoku (casse-tête).
    await famille(p, 'c');
    const K = await p.evaluate(() => [...document.querySelectorAll('.pf-ep')].map(c => ({ t: c.querySelector('h4').textContent.replace(/\s+/g, ' ').trim(), m: [...c.querySelectorAll('.pf-m')].map(m => m.className.replace('pf-m ', '') + ':' + m.querySelector('small').textContent), bar: [...c.querySelectorAll('.pf-barres span')].map(s => s.textContent), vous: c.querySelector('.pf-vous').textContent })));
    t(K.length === 2 && /Pharmadoku du 6\s*provisoire/.test(K[0].t) && K[0].m.join() === 's1:3 ex aequo' && K[1].m.join() === 's2:Pipette,s1:Dr Flacon' && K[1].bar.join() === 'Grille 12/3,Grille 21/2,Grille 31/1' && /^Vous : 1 grille juste sur 3 ✓ juste✗ fausse– pas déposée · 5 pts · 2e$/.test(K[1].vous), nom + ' : casse-tête, ex aequo, grilles, ma ligne (' + JSON.stringify(K) + ')');
    o = await ouvrirLigne(p, 'Sirop');
    t(/Pharmadoku du 1er\s*✗ fausse– pas déposée– pas déposée\s*0/.test(o.txt) && /Pharmadoku du 6 \*\s*pas joué/.test(o.txt), nom + ' : relevé de casse-tête de Sirop (« ' + o.txt + ' »)');
    // Classement d'une épreuve au toucher de sa carte (demande du pharmacien, 21 décembre).
    await p.click('.pf-epb[data-ep="c1"]'); await p.waitForTimeout(120);
    let ce = await p.evaluate(() => ({ t: document.querySelector('.pf-ept b').textContent, s: document.querySelector('.pf-ept small').textContent, sel: [...document.querySelectorAll('.pf-ep.sel')].map(c => c.dataset.ep).join(), n: [...document.querySelectorAll('.pf-ln .pf-nom b')].map(x => x.textContent).join(), r: [...document.querySelectorAll('.pf-ln .pf-rk')].map(x => x.textContent.replace('Rang ', '')).join(), v: [...document.querySelectorAll('.pf-ln .pf-v')].map(x => x.textContent).join(), d: document.querySelectorAll('.pf-ln .pf-ed')[1].textContent, btn: document.querySelectorAll('.pf-ln button').length, note: (document.querySelector('.pf-pan > .pf-note') || {}).textContent, press: document.querySelector('.pf-epb[data-ep="c1"]').getAttribute('aria-pressed'), moi: document.querySelector('.pf-ln.moi .pf-nom b').textContent }));
    t(ce.t === 'Classement : Pharmadoku du 1er' && /^3 joueurs · 9 pts au plus$/.test(ce.s) && ce.sel === 'c1' && ce.press === 'true', nom + ' : carte du Pharmadoku du 1er choisie, en-tête du classement de l\'épreuve (' + JSON.stringify(ce) + ')');
    t(ce.n === 'Dr Flacon,Pipette,Sirop' && ce.r === '1,2,3' && ce.v === '9 pts,5 pts,0 pt' && /✓ juste✗ fausse– pas déposée/.test(ce.d) && ce.btn === 0 && ce.moi === 'Pipette' && /3 joueurs n'ont pas joué/.test(ce.note || ''), nom + ' : classement de l\'épreuve, relevé de chaque joueur, absents comptés');
    t(await deborde(p) <= 1, nom + ' : classement d\'une épreuve, rien ne déborde');
    await p.screenshot({ path: path.join(OUT, 'familles-epreuve-' + nom + '.png') });
    await p.click('.pf-epr'); await p.waitForTimeout(120);
    t(!(await p.$('.pf-ept')) && !(await p.$('.pf-ep.sel')) && (await p.$$('.pf-ln button.pf-lb')).length === 6, nom + ' : « Revenir » rend le classement de la famille');
    await famille(p, 'j');
    await p.click('.pf-ep[data-ep="p1"] h4'); await p.waitForTimeout(120);
    ce = await p.evaluate(() => ({ t: document.querySelector('.pf-ept b').textContent, s: document.querySelector('.pf-ept small').textContent, n: [...document.querySelectorAll('.pf-ln .pf-nom b')].map(x => x.textContent).join(), r: [...document.querySelectorAll('.pf-ln .pf-rk')].map(x => x.textContent.replace('Rang ', '')).join(), d: [...document.querySelectorAll('.pf-ln .pf-ed')].map(x => x.textContent) }));
    t(ce.t === 'Classement : Bowling des flacons' && /provisoire/.test(ce.s) && ce.n === 'Pipette,Dr Flacon,Capsule,Sirop,Gélule' && ce.r === '1,2,3,4,–' && ce.d[0] === 'brut 940 · note 10/10 · 3 tentatives' && /non classé/.test(ce.d[4]), nom + ' : toucher la carte d\'un jeu : classement au rang, brut, note, tentatives, non classé en fin (' + JSON.stringify(ce) + ')');
    await p.click('.pf-ep[data-ep="p1"] h4'); await p.waitForTimeout(120);
    t(!(await p.$('.pf-ept')), nom + ' : un second toucher sur la carte rend le classement de la famille');
    await p.click('.pf-epb[data-ep="p3"]'); await p.waitForTimeout(80); await famille(p, 'c');
    t(!(await p.$('.pf-ept')) && !(await p.$('.pf-ep.sel')), nom + ' : changer de famille quitte le classement de l\'épreuve');
    // Blind test : paliers pour le 24 aussi (décision du pharmacien, 13 décembre).
    await famille(p, 'b');
    const B = await p.evaluate(() => { const c = document.querySelector('.pf-ep'); return { bar: [...c.querySelectorAll('.pf-barres span')].map(s => s.textContent), vous: c.querySelector('.pf-vous').textContent, s1: c.querySelector('.pf-m.s1 small').textContent }; });
    t(B.bar.join() === '3 pts3,2 pts2,1 pt2' && B.vous === 'Vous : 7/10 airs · 10 pts · 2e' && B.s1 === 'Capsule' && /paliers|vitesse/.test(await txt(p, '.pf-tete small')), nom + ' : blind test du 24, paliers, ma ligne (' + JSON.stringify(B) + ')');
    o = await ouvrirLigne(p, 'Capsule');
    t(/Séance\s*Airs\s*Paliers 3\/2\/1\s*Pts/.test(o.txt) && /Blind test du 24 \*\s*8\/10\s*5\/2\/1\s*13/.test(o.txt), nom + ' : relevé de blind test (« ' + o.txt + ' »)');
    // Brigades.
    await famille(p, 'j'); await p.click('.pf-seg [data-vue="b"]'); await p.waitForTimeout(80);
    const BN = await txts(p, '.pf-ln .pf-nom b'), BV = await txts(p, '.pf-ln .pf-v');
    t(BN.join() === 'Les Scellés,Les Sans Bulle,Flux Laminaire' && BV.join() === '24,0 pts,20,0 pts,18,0 pts' && !(await p.$('.pf-ep')), nom + ' : brigades aux jeux d\'adresse, sans carrousel (' + BN + ' / ' + BV + ')');
    o = await ouvrirLigne(p, 'Les Sans Bulle');
    t(/Moyenne par membre actif : 20,0 pts · 2 membres actifs sur 2/.test(o.txt) && /Pipette 31 pts \(78 %\)/.test(o.txt) && /Sirop 9 pts \(22 %\)/.test(o.txt) && await ligne(p, 'Les Sans Bulle').evaluate(li => li.classList.contains('moi')), nom + ' : apport des membres, parts qui font 100 %, ma brigade (« ' + o.txt + ' »)');
    o = await ouvrirLigne(p, 'Les Scellés');
    t(/1 membre actif sur 2/.test(o.txt) && /Capsule 24 pts \(100 %\)/.test(o.txt) && /Bécher 0 pt \(0 %\)/.test(o.txt), nom + ' : brigade à un seul membre actif (« ' + o.txt + ' »)');
    await famille(p, 'e');
    t((await txts(p, '.pf-ln .pf-v')).join() === '3,0 pts,3,0 pts,0,0 pt' && (await p.$$('.pf-ln')).length === 3, nom + ' : enquête des brigades');
    o = await ouvrirLigne(p, 'Les Scellés'); t(/Points d'enquête de la brigade : 3,0 pts sur 40/.test(o.txt), nom + ' : tiroir d\'enquête (« ' + o.txt + ' »)');
    await p.click('.pf-seg [data-vue="j"]'); await p.waitForTimeout(80);
    t((await txts(p, '.pf-ln .pf-rk')).slice(0, 4).join() === 'Rang 1,Rang 1,Rang 1,Rang 4', nom + ' : enquête des joueurs, ex aequo');
    // Pas de défilement horizontal ; Tab reste dans la fenêtre ; Échap referme et rend le focus au bouton.
    t(await deborde(p) <= 0, nom + ' : pas de défilement horizontal (' + await deborde(p) + ')');
    for (let i = 0; i < 40; i++) await p.keyboard.press('Tab');
    t(await p.evaluate(() => Boolean(document.activeElement && document.activeElement.closest('.pf-fen'))), nom + ' : Tab reste dans la fenêtre');
    await p.keyboard.press('Escape'); await p.waitForTimeout(80);
    t(await p.evaluate(() => document.querySelector('.pf').hidden && !document.documentElement.classList.contains('pf-on') && document.activeElement && document.activeElement.classList.contains('pl-famb')), nom + ' : Échap referme, focus rendu au bouton');
    t(await p.evaluate(() => document.querySelectorAll('.pl .pl-ln').length) === lignesAvant, nom + ' : le palmarès n\'a pas changé');
    // Voile (ordinateur) et changement de page.
    if (nom === 'ordi') { await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln'); await p.mouse.click(20, 450); await p.waitForTimeout(80); t(await p.evaluate(() => document.querySelector('.pf').hidden), nom + ' : un clic à côté referme'); }
    await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln'); await p.evaluate(() => { location.hash = '#catalogue'; }); await p.waitForTimeout(150);
    t(await p.evaluate(() => document.querySelector('.pf').hidden && !document.documentElement.classList.contains('pf-on')), nom + ' : un changement de page referme');
    await p.evaluate(() => { location.hash = '#vote'; }); await p.waitForTimeout(200);
    // Mouvement réduit : rien d'animé ; l'état « nouveau » ne revient pas.
    await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln'); await famille(p, 'c');
    t(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.pf')).length) === 0, nom + ' : rien d\'animé en mouvement réduit');
    await p.keyboard.press('Escape'); await p.reload(); await p.waitForSelector('.pl-famb');
    t(!(await p.$('.pl-famb.neuf')), nom + ' : « nouveau » ne revient pas après rechargement');
    // Ancien serveur, puis groupe restreint.
    ancien = true; await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-re');
    t(/pas disponible/.test(await txt(p, '.pf-c')), nom + ' : serveur sans détail, message et « Réessayer »');
    ancien = false; await p.click('.pf-re'); await p.waitForSelector('.pf.on .pf-ln'); t((await p.$$('.pf-ln')).length === 6, nom + ' : « Réessayer » relit le détail');
    await p.keyboard.press('Escape');
    groupe = true; await p.reload(); await p.waitForSelector('.pl-famb'); await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln');
    t(!(await p.$('.pf-seg')) && (await txt(p, '.pf-sous')) === 'joueurs' && (await p.$$('.pf-ln')).length === 6, nom + ' : groupe restreint, joueurs seuls');
    await famille(p, 'e'); o = await ouvrirLigne(p, 'Pipette'); t(/Points de son enquête : 3 pts sur 40/.test(o.txt), nom + ' : enquête individuelle (« ' + o.txt + ' »)');
    groupe = false; await ctx.close();
  }
  // Avec le mouvement : animations présentes, inclinaison à la souris, captures ; puis 360 px.
  for (const [nom, vp] of [['anime-tel', { width: 390, height: 844 }], ['anime-ordi', { width: 1280, height: 900 }], ['etroit', { width: 360, height: 740 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: nom === 'anime-ordi' ? 1 : 2 }); await sansCer(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => err.push(nom + ' ' + e.message));
    await p.goto(base + '/?ouverture=non&rappel=non'); await p.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })));
    await p.goto(base + '/?ouverture=non&rappel=non#vote'); await p.reload(); await entrer(p); await p.waitForSelector('.pl-famb'); // rechargement : le joueur mémorisé est relu
    await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln'); await famille(p, 'j');
    t(await p.evaluate(() => [...document.querySelectorAll('.pf-vous')].length) === 2, nom + ' : ma ligne sur chaque carte');
    if (nom !== 'etroit') t(await p.evaluate(() => document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.pf')).length) > 5, nom + ' : animations de la fenêtre');
    await p.waitForTimeout(1600);
    if (nom === 'anime-ordi') {
      const c = await p.$('.pf-ep'), r = await c.boundingBox(); await p.mouse.move(r.x + r.width * .85, r.y + r.height * .2, { steps: 5 }); await p.waitForTimeout(350);
      t(/rotate/.test(await c.evaluate(e => e.style.cssText + getComputedStyle(e).transform)) || (await c.evaluate(e => getComputedStyle(e).transform)) !== 'none', nom + ' : la carte s\'incline sous la souris');
    }
    await ligne(p, 'Pipette').locator('.pf-lb').click(); await p.waitForTimeout(700);
    await p.screenshot({ path: path.join(OUT, 'familles-' + nom + '-jeux.png') });
    await famille(p, 'c'); await p.waitForTimeout(1500); await p.screenshot({ path: path.join(OUT, 'familles-' + nom + '-casse.png') });
    t(await deborde(p) <= 0, nom + ' : pas de défilement horizontal (' + await deborde(p) + ')');
    const lis = await p.evaluate(() => [...document.querySelectorAll('.pf-ln .pf-nom b')].every(b => b.getBoundingClientRect().width > 30));
    t(lis, nom + ' : noms lisibles');
    await ctx.close();
  }
  // Onglet « Profils » (test de la goutte du 18, demande du pharmacien du 18 décembre) : absent sans `bilan` (contrôlé plus haut :
  // six familles seulement) ; pastille « nouveau » revenue ; ouvert d'office la première fois ; totaux, parts qui font 100 %,
  // ruban du joueur, composition des brigades servies ; joueur sans profil ; groupe restreint ; aucun bilan ; mouvement réduit.
  for (const [nom, vp, calme] of [['profils-ordi', { width: 1280, height: 900 }, true], ['profils-tel', { width: 390, height: 844 }, false], ['profils-etroit', { width: 360, height: 740 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: calme ? 'reduce' : 'no-preference' }); await sansCer(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => err.push(nom + ' ' + e.message));
    bilan = { n: [11, 11, 8], moi: 1, brigades: [{ b: 0, n: [2, 1, 0] }, { b: 2, n: [1, 1, 2] }] }; groupe = false; ancien = false;
    await p.goto(base + '/?ouverture=non&rappel=non'); await p.evaluate(() => { localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })); localStorage.setItem('pm-familles-vu', '1'); localStorage.removeItem('pm-profils-vu'); });
    await p.goto(base + '/?ouverture=non&rappel=non#vote'); await p.reload(); await entrer(p); await p.waitForSelector('.pl-famb');
    t(await p.$('.pl-famb.neuf em'), nom + ' : « nouveau » revient quand les profils paraissent');
    await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-verre'); await p.waitForTimeout(calme ? 50 : 1600);
    const V = await p.evaluate(() => ({ fams: [...document.querySelectorAll('.pf-fams button')].map(b => b.textContent.trim()), actif: (document.querySelector('.pf-fams [aria-pressed="true"]') || {}).dataset, n: [...document.querySelectorAll('.pf-verre .pf-vn')].map(e => e.textContent), moi: [...document.querySelectorAll('.pf-verre')].map(v => v.classList.contains('moi')), ruban: (document.querySelector('.pf-verre.moi .pf-ruban') || {}).textContent, tete: document.querySelector('.pf-tete small').textContent, cb: [...document.querySelectorAll('.pf-cb')].map(c => c.textContent.replace(/\s+/g, ' ').trim()), note: document.querySelector('.pf-pan .pf-note').textContent, pas: !!document.querySelector('.pf-pas') }));
    t(V.fams.length === 7 && V.fams[6] === 'Profils' && V.actif && V.actif.fam === 'p', nom + ' : septième onglet « Profils », ouvert d\'office (' + JSON.stringify(V.fams) + ')');
    t(V.n.join('|') === '11 joueurs · 37 %|11 joueurs · 37 %|8 joueurs · 27 %' && V.moi.join() === 'false,true,false' && V.ruban === 'Votre profil' && /30 bilans enregistrés · hors points/.test(V.tete) && !V.pas, nom + ' : totaux, même part pour un même compte, ruban du joueur (' + JSON.stringify(V) + ')');
    t(V.cb.length === 2 && /^Les Sans Bulle\s*3 bilans\s*2 DC · 1 PC · 0 LE · Conservateur : rigueur\.$/.test(V.cb[0]) && /^Les Scellés\s*4 bilans\s*1 DC · 1 PC · 2 LE · Peut contenir des traces de règles maison\.$/.test(V.cb[1]) && /une brigade n'apparaît qu'à partir de 3 bilans/.test(V.note), nom + ' : composition des brigades servies (' + JSON.stringify(V.cb) + ')');
    t(await deborde(p) <= 0, nom + ' : pas de défilement horizontal (' + await deborde(p) + ')');
    const anim = await p.evaluate(() => document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.pf-verres')).length);
    t(calme ? anim === 0 : anim > 3, nom + ' : ' + (calme ? 'rien d\'animé en mouvement réduit' : 'récipients animés') + ' (' + anim + ')');
    if (nom === 'profils-tel') await p.screenshot({ path: path.join(OUT, 'familles-profils-tel.png') });
    await p.keyboard.press('Escape'); await p.reload(); await p.waitForSelector('.pl-famb');
    t(!(await p.$('.pl-famb.neuf')), nom + ' : « nouveau » retiré une fois l\'onglet vu');
    await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln');
    t(await p.evaluate(() => document.querySelector('.pf-fams [aria-pressed="true"]').dataset.fam) === 'g', nom + ' : les fois suivantes, la fenêtre s\'ouvre sur le général');
    await p.keyboard.press('Escape');
    bilan = { n: [3, 0, 1] }; await p.reload(); await p.waitForSelector('.pl-famb'); await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln'); await famille(p, 'p');
    t(await p.$('.pf-pas') && !(await p.$('.pf-verre.moi')) && !(await p.$('.pf-compo')) && (await txt(p, '.pf-verre:nth-child(2) .pf-vn')) === '0 joueur · 0 %', nom + ' : joueur sans profil enregistré, invité à repasser le test ; aucune brigade servie');
    await p.keyboard.press('Escape');
    bilan = { n: [0, 0, 0] }; await p.reload(); await p.waitForSelector('.pl-famb'); await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln'); await famille(p, 'p');
    t(/Aucun bilan enregistré pour l'instant/.test(await txt(p, '.pf-pan')) && !(await p.$('.pf-verre')), nom + ' : aucun bilan enregistré');
    await p.keyboard.press('Escape');
    groupe = true; bilan = { n: [2, 1, 1], moi: 0 }; await p.reload(); await p.waitForSelector('.pl-famb'); await p.click('.pl-famb'); await p.waitForSelector('.pf.on .pf-ln'); await famille(p, 'p');
    t(!(await p.$('.pf-compo')) && (await txt(p, '.pf-pan .pf-note')) === 'Anonyme : seuls les totaux sont publiés.' && await p.$('.pf-verre.moi:first-child'), nom + ' : groupe restreint, sans brigade');
    groupe = false; bilan = null; await ctx.close();
  }
  await b.close(); srv.close();
  console.log(err.length ? err.map(e => 'ÉCHEC ' + e).join('\n') + '\n' + (n - err.length) + '/' + n + ' contrôles' : 'Détail par famille : ' + n + '/' + n + ' contrôles, captures dans ' + OUT);
  process.exit(err.length ? 1 : 0);
})();
