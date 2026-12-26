// Relève le score brut de chaque partie jouée par les étalons du dépôt, par profil, sans les modifier.
const c = require(process.env.REPO + '/jeux.js')._coeur, F = process.env.JEU; let V = []; const R = {}; let vus = new Set(), n = 0;
for (const k of Object.keys(c)) if (/^note/.test(k)) { const o = c[k], b = c['brut' + k.slice(4)]; c[k] = function (s) {
  if (k === 'noteBowling') { if (F === 'bowling' && n++ % 3 === 1) V.push(s); }
  else if (!(F === 'flipper') === !(k === 'noteFlipper') && !vus.has(s)) { vus.add(s); V.push(/Tennis|Volley/.test(k) ? s.pour : b ? b(s) : s.brut !== undefined ? s.brut : s.points !== undefined ? s.points : s.score !== undefined ? s.score : s.compte); }
  return o.apply(this, arguments); }; }
const L = console.log; console.log = (...a) => { const m = /^(adroit|bon|moyen|maladroit)\b/.exec(String(a[0])); if (m && V.length && !R[m[1]]) { R[m[1]] = V.map(x => Math.max(0, Math.round(x))); if (m[1] === 'maladroit') { L(JSON.stringify(R)); process.exit(0); } } if (m) { V = []; vus = new Set(); n = 0; } };
