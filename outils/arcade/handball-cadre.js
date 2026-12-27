// Ce que la vue du handball montre, image par image : partenaires, porteur, gardien et cage entiers pendant la construction ; tireur, jauge et cage
// entiers pendant l'élan et le saut. Donne aussi la taille des joueurs et de la cage en points. Un joueur automatique joue cinq attaques par niveau, le doigt posé tour à tour en bas,
// au centre, sur le tireur, à sa gauche et à sa droite.
// Usage : [AUTRE=ancien.js] node outils/arcade/handball-cadre.js [petit|haut|tablette|paysage] [niveaux, dès 1 : 1,2,3]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), QUI = process.argv[2] || 'petit', NV = (process.argv[3] || '1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number), { chromium } = require('playwright');
const FORMATS = { petit: { width: 390, height: 664 }, haut: { width: 390, height: 844 }, tablette: { width: 820, height: 1180 }, paysage: { width: 1180, height: 820 } }, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(process.env.AUTRE && /jeux.handball\.js$/.test(f) ? process.env.AUTRE : f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), p = await b.newPage({ viewport: FORMATS[QUI], deviceScaleFactor: 1 }); let ko = 0; p.on('pageerror', e => { ko++; console.log('KO', e.message); });
  // Le temps avance d'un trentième de seconde par image, aussi vite que la machine le permet.
  await p.addInitScript(() => { let T = 0, g = 41; performance.now = () => T; Math.random = () => { g = g * 16807 % 2147483647; return g / 2147483647; }; window.requestAnimationFrame = f => { window.suivant = f; return 0; }; window.image = ms => { T += ms; const f = window.suivant; window.suivant = null; f && f(T); }; });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=handball&muet=1'); await p.waitForFunction(() => window.pret);
  const S = { c: 0, cKO: 0, t: 0, tKO: 0, pouce: 0, couvre: 0, colle: 0, G: {}, av: [], loin: [], cageC: [], cageT: [] };
  for (const k of NV) {
    const r = await p.evaluate(async k => {
      const J = PharmacoArcadeNiveaux.handball, C = J._coeur, z = document.querySelector('#ja-zone'); let s, P; const arr = J.jouer(z, { niveau: k - 1, fiche: false, memoire: { handballBut: 1, handballPasse: 1 }, espion: (e, f) => { s = e; P = f; }, onScore() { }, onFin() { } }); await new Promise(r => setTimeout(r, 60));
      const cv = z.querySelector('canvas'), q = cv.getBoundingClientRect(), pt = q.width / 360, H = 360 * q.height / q.width, HAUT = H < 400 ? 42 : 58, o = { c: 0, cKO: 0, t: 0, tKO: 0, pouce: 0, couvre: 0, colle: 0, G: {}, av: [], loin: [], cageC: [], cageT: [] }; let bas = false, quand = 0, doigt = [180, 300];
      const ev = (t, x, y) => { doigt = [x, y]; cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: 'touch', button: 0, buttons: 1, clientX: q.left + x * pt, clientY: q.top + y * pt, bubbles: true, cancelable: true })); };
      // La boîte d'un joueur debout : des pieds à la charlotte, une demi-largeur d'épaules de chaque côté.
      const boite = a => { const b = P(a.x, 0, a.z), h = P(a.x, (a.y || 0) * 1.45 + 2.5, a.z), y = P(a.x, a.y || 0, a.z); return [b[0] - b[2] * 0.46, h[1], b[0] + b[2] * 0.46, y[1] + b[2] * 0.06]; }, dedans = B => B[0] >= -0.5 && B[2] <= 360.5 && B[1] >= HAUT - 0.5 && B[3] <= H + 0.5;
      const cage = () => { const L = [[-1.5, 0], [1.5, 0], [-1.5, 2], [1.5, 2]].map(([x, y]) => P(x, y, 0)); return [Math.min(...L.map(c => c[0])), Math.min(...L.map(c => c[1])), Math.max(...L.map(c => c[0])), Math.max(...L.map(c => c[1]))]; };
      for (let i = 0; i < 2400 && s.att < 5 && !s.fini; i++) {
        if (bas && !/elan|saut|jeu|sept/.test(s.ph)) { ev('pointerup', ...doigt); bas = false; }
        if (s.ph === 'jeu' && !s.vol && !bas && s.tr > quand) {
          let m = 0.45, w = -1; s.A.forEach((c, j) => { if (j === s.por || C.risque(s, j) < s.T.coupe + 0.16 || c.z > 12) return; const v = C.trous(s, c).o; if (v > m) { m = v; w = j; } }); quand = s.tr + 0.35;
          if (s.passes < 1 + s.att && w >= 0) { const c = s.A[w], g = P(c.x, 1, c.z); ev('pointerdown', g[0], g[1]); ev('pointerup', g[0], g[1]); } else if (C.libre(s, s.por) || s.duree > s.limite - 1.6) { const a = P(s.A[s.por].x, 1, s.A[s.por].z), g = [[180, H - 40], [180, H / 2], [a[0], a[1]], [a[0] + 60, a[1] + 40], [a[0] - 60, a[1] + 40]][s.att % 5]; ev('pointerdown', Math.max(5, Math.min(355, g[0])), g[1]); bas = true; }
        } else if (s.ph === 'sept' && s.tp > 0.5 && !bas) { ev('pointerdown', 180, H - 40); bas = true; } else if (s.ph === 'saut' && bas && s.tp >= C.justes(s)[0][0]) { ev('pointerup', ...doigt); bas = false; }
        image(33); if (!s.A.length || s.ph === 'attente') continue; const cg = cage(), note = (B, n) => { if (dedans(B)) return 0; o.G[n] = (o.G[n] || 0) + 1; return 1; };
        if (/^(jeu|entree)$/.test(s.ph)) { let x = 0; s.A.forEach((a, j) => { const B = boite(a); x += note(B, j === s.por ? 'porteur' : 'partenaire'); if (a.z > 9) o.av.push((B[3] - B[1]) * pt); }); const g = boite(s.G); x += note(g, 'gardien') + note(cg, 'cage'); o.loin.push((g[3] - g[1]) * pt); o.cageC.push((cg[2] - cg[0]) * pt); o.c++; if (x) o.cKO++; }
        else if (/^(elan|saut)$/.test(s.ph)) {
          let x = note(boite(s.A[s.por]), 'tireur') + note(cg, 'cage au tir'); const j = s.jauge; if (j) { const u = j[0] + j[3] * j[2] * 0.52, v = j[0] + j[3] * (j[2] + 9), B = [Math.min(u, v), j[1] - j[2] * 0.88, Math.max(u, v), j[1] + j[2] * 0.88], touche = Q => B[0] < Q[2] && B[2] > Q[0] && B[1] < Q[3] && B[3] > Q[1], m = P(s.cible.x, s.cible.y, 0); x += note(B, 'jauge'); const d = Math.abs(Math.hypot(doigt[0] - j[0], doigt[1] - j[1]) - j[2]); if (bas && (doigt[0] - j[0]) * j[3] > 0 && d * pt < 22) o.pouce++; for (const [n, Q] of [['jauge sur la cage', cg], ['jauge sur le gardien', boite(s.G)], ['jauge sur le viseur', [m[0] - 9, m[1] - 9, m[0] + 9, m[1] + 9]]]) if (touche(Q)) { o.couvre++; o.G[n] = (o.G[n] || 0) + 1; }
            // Un partenaire resté sur le tireur, une fois le saut lancé.
            if (s.ph === 'saut' && s.tp > 0.12) { const t = boite(s.A[s.por]); s.A.forEach((c, q) => { if (q === s.por) return; const Q = boite(c), l = Math.min(t[2], Q[2]) - Math.max(t[0], Q[0]), h = Math.min(t[3], Q[3]) - Math.max(t[1], Q[1]); if (l > 0 && h > 0 && l * h > 0.25 * (t[2] - t[0]) * (t[3] - t[1])) { o.colle++; o.G['partenaire sur le tireur'] = (o.G['partenaire sur le tireur'] || 0) + 1; } }); } }
          o.t++; if (x) o.tKO++; if (s.ph === 'saut' && s.tp > C.justes(s)[0][0] * 0.6) o.cageT.push((cg[2] - cg[0]) * pt);
        }
      }
      arr(); z.innerHTML = ''; return o;
    }, k);
    for (const c of ['c', 'cKO', 't', 'tKO', 'pouce', 'couvre', 'colle']) S[c] += r[c]; for (const c of ['av', 'loin', 'cageC', 'cageT']) S[c].push(...r[c]); for (const c in r.G) S.G[c] = (S.G[c] || 0) + r.G[c]; if (r.cKO || r.tKO || r.pouce || r.couvre || r.colle) console.log('  niveau', k, 'construction', r.cKO + '/' + r.c, 'tir', r.tKO + '/' + r.t, JSON.stringify(r.G));
  }
  const q = (L, u) => { L.sort((a, b) => a - b); return L.length ? Math.round(L[Math.floor((L.length - 1) * u)]) : 0; }; console.log(QUI, ': construction', S.cKO, 'images coupées sur', S.c, '; élan et saut', S.tKO, 'sur', S.t, '; jauge sous le pouce', S.pouce, ', sur la cage, le gardien ou le viseur', S.couvre, '; partenaire sur le tireur', S.colle, JSON.stringify(S.G)); console.log('   en points : joueur au premier plan', q(S.av, 0.05) + ' à ' + q(S.av, 0.95), ', gardien', q(S.loin, 0.05) + ' à ' + q(S.loin, 0.95), ', cage', q(S.cageC, 0.5), 'en construction,', q(S.cageT, 0), 'au moins au moment de viser');
  await b.close(); srv.close(); process.exit(ko || S.cKO || S.tKO || S.pouce || S.couvre || S.colle || q(S.cageT, 0) < 130 ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
