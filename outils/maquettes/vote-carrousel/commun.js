/* Maquettes « Quel jeu te fait le plus envie ? » : un moteur commun (CSS 3D, sans bibliothèque), trois mises en scène.
   Données de vote factices, rien n'est envoyé ni gardé. Le bulletin garde la forme réelle : { g, c: { E, F, I, X } }. */
{
const $ = (s, e = document) => e.querySelector(s), RAC = '../../../';
const base = new URL(RAC, $('script[src$="commun.js"]').src).href;
const h = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const mod = (a, n) => ((a % n) + n) % n, borne = (v, a, b) => Math.min(b, Math.max(a, v));
const hasard = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };
const CATS = { E: { n: 'Jeune padawan', k: 'var(--cE)', on: '#26076D' }, F: { n: 'La Team', k: 'var(--cF)', on: '#26076D' }, I: { n: 'Agent habilité', k: 'var(--cI)', on: '#26076D' }, X: { n: 'Expert', k: 'var(--cX)', on: '#ECD567' } }, KS = Object.keys(CATS);
const PISTES = { vitrine: 'La vitrine', centrifugeuse: 'La centrifugeuse', suspension: 'La suspension' };
const BY = new Map(JEUX.map(g => [g.n, g]));
// Ordre tiré au sort à chaque visite : dans un carrousel, les premières cartes reçoivent plus de regards.
const ORDRE = JEUX.slice(); for (let i = ORDRE.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ORDRE[i], ORDRE[j]] = [ORDRE[j], ORDRE[i]]; }
const DEJA = { g: 'Toy Battle', c: { E: 'Archeo', F: 'Toy Battle', X: 'Arcs' } };

const racine = document.documentElement;
let piste = PISTES[racine.dataset.piste] ? racine.dataset.piste : 'vitrine', lecture = 'A', scenario = 'neuf';
let calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
let bul = { c: {} }, perdu = {}, cat = '', rech = '', L = ORDRE;

const fleche = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$('#maquette').innerHTML = `
<section class="labo" aria-label="Réglages de la maquette"><div class="rang" id="lbP">${Object.keys(PISTES).map((k, i) => `<button type="button" data-v="${k}">${i + 1}. ${PISTES[k]}</button>`).join('')}</div>
<details><summary>Réglages de la maquette (votes factices)</summary><div class="opt">
<div><p>Portée du vote</p><div class="rang" id="lbL"><button type="button" data-v="A">A. Même bulletin, parcours court</button><button type="button" data-v="B">B. Une seule voix par personne</button></div></div>
<div><p>Situation du votant</p><div class="rang" id="lbS"><button type="button" data-v="neuf">N'a pas encore voté</button><button type="button" data-v="deja">A déjà un bulletin</button></div></div>
<div><p>Animations</p><div class="rang" id="lbM"><button type="button" data-v="non">Complètes</button><button type="button" data-v="oui">Mouvement réduit</button></div></div>
</div></details></section>
<section class="vote"><div class="haut"><h2>Quel jeu te fait le plus envie ?</h2>
<div class="cats" id="cats" role="group" aria-label="Catégorie"></div>
<div class="scene" id="scene" role="group" aria-roledescription="carrousel" aria-label="Jeux du catalogue, flèches gauche et droite pour tourner" tabindex="0"><div class="monde" id="monde"></div><p class="vide" id="vide" hidden>Aucun jeu de ce nom dans cette catégorie.</p></div>
<div class="poste"><button class="fl" type="button" id="av" aria-label="Jeu précédent">${fleche('M15 5l-7 7 7 7')}</button><div class="nom" id="nom" aria-live="polite"></div><button class="fl" type="button" id="ap" aria-label="Jeu suivant">${fleche('M9 5l7 7-7 7')}</button>
<div class="actes" id="actes"></div></div></div>
<div class="bas"><div class="outils"><label class="sr" for="rech">Chercher un jeu</label><input id="rech" type="search" placeholder="Chercher un jeu" autocomplete="off"><button type="button" id="de">Au hasard</button></div>
<h3 id="bulT"></h3><ul class="bul" id="bul"></ul>
<details class="detail" id="detail"><summary>Remplir le bulletin détaillé</summary><div class="ch">${KS.map(k => `<label>${CATS[k].n}<select id="s${k}" data-k="${k}"><option value="">Choisir un jeu</option>${JEUX.filter(g => g.c === k).sort((a, b) => a.n.localeCompare(b.n, 'fr')).map(g => `<option>${h(g.n)}</option>`).join('')}</select></label>`).join('')}<label>Ma plus grande Hype<select id="sg"></select></label></div></details></div></section>`;

const scene = $('#scene'), monde = $('#monde');

/* ---------- Moteur : x, position réelle en cartes ; but, position visée ; un jeu de cartes recyclées ---------- */
let W = 180, R = 0, NB = 13, cartes = [], x = 0, but = 0, vol = null, image = 0, avant = 0, courant = null, rotor = null, ecrit = 0, px = 0, py = 0;
const boucle = () => L.length >= NB;
const jeuA = i => (boucle() ? L[mod(i, L.length)] : L[i]);
const PETIT = .76, PENTE = 13; // anneau : taille des cartes hors du centre, inclinaison en degrés (la carte de face reste à l'échelle 1, donc nette)
const PAR = {
  vitrine: { nb: 13, w: l => borne(l * .5, 150, 236), h: w => w * 1.34 + (w > 200 ? 96 : 76), pers: 900 },
  centrifugeuse: { nb: 14, w: l => borne(l * .43, 140, 224), h: w => w * 1.34 + (w > 180 ? 128 : 84), pers: 1100 },
  suspension: { nb: 11, w: l => borne(l * .47, 150, 226), h: w => w * 1.34 + (w > 200 ? 100 : 58), pers: 1000 }
};
function monter() {
  racine.dataset.piste = piste; $('.vote').classList.toggle('fixe', calme);
  const P = PAR[piste], l = scene.clientWidth; W = Math.round(P.w(l)); NB = P.nb; R = W * PETIT * 1.1 / 2 / Math.tan(Math.PI / NB);
  scene.style.setProperty('--h', Math.round(P.h(W)) + 'px'); scene.style.setProperty('--w', W + 'px'); scene.style.perspective = P.pers + 'px';
  monde.innerHTML = Array.from({ length: NB }, () => `<div class="c" aria-hidden="true"><div class="n"><div class="d"><img src="${base}img/logo-p.png" alt=""><u></u></div><i class="t g"></i><i class="t r"></i><div class="f"><div class="im"><img alt="" draggable="false"></div><b></b><s></s><u></u><span class="tampon"></span></div></div></div>`).join('') + (piste === 'centrifugeuse' ? '<div class="rotor"></div>' : '');
  cartes = [...monde.querySelectorAll('.c')].map((el, k) => { el.style.setProperty('--dur', 4.5 + hasard(k, 3) * 3 + 's'); el.style.setProperty('--dec', -hasard(k, 4) * 6 + 's'); return { el, voiles: [...el.querySelectorAll('u')], lueur: $('s', el), o: -1, i: null, g: null }; });
  rotor = $('.rotor', monde); if (rotor) { const t = R * 2 - W * .06; rotor.style.cssText = `width:${t}px;height:${t}px;left:${-t / 2}px;top:${-t / 2}px;--nb:${NB}`; }
  scene.querySelectorAll('.bulle').forEach(b => b.remove());
  if (piste === 'suspension') scene.insertAdjacentHTML('afterbegin', Array.from({ length: 14 }, (_, k) => `<i class="bulle" style="left:${(hasard(k, 1) * 100).toFixed(1)}%;--s:${(8 + hasard(k, 2) * 26).toFixed(0)}px;--t:${(9 + hasard(k, 5) * 9).toFixed(1)}s;--dl:${(-hasard(k, 6) * 18).toFixed(1)}s;--x:${(hasard(k, 7) * 50 - 25).toFixed(0)}px;--yb:${(hasard(k, 8) * 90).toFixed(0)}%"></i>`).join(''));
  courant = null; dessiner();
}
function etat(c) {
  const g = c.g; if (!g) return;
  const m = bul.g === g.n, d = !m && bul.c[g.c] === g.n;
  c.el.classList.toggle('mien', m); c.el.classList.toggle('med', d); $('.tampon', c.el).textContent = m ? 'Mon choix' : d ? 'Ma médaille' : '';
}
function dessiner() {
  const c0 = Math.round(x), demi = Math.floor(NB / 2);
  for (let q = 0; q < NB; q++) {
    const i = c0 - demi + q, c = cartes[mod(i, NB)], g = jeuA(i);
    if (!g) { c.el.style.visibility = 'hidden'; c.i = null; continue; }
    if (c.i !== i || c.g !== g) {
      c.i = i;
      if (c.g !== g) { c.g = g; const k = CATS[g.c]; c.el.style.setProperty('--k', k.k); c.el.style.setProperty('--on', k.on); $('.im img', c.el).src = base + 'img/' + g.img; $('.f b', c.el).textContent = k.n; etat(c); }
    }
    placer(c, i - x, i);
  }
  if (piste === 'centrifugeuse' && !calme) {
    monde.style.transform = `translateY(${(-R * .225 * .62).toFixed(1)}px) translateZ(${-R * .974}px) rotateX(${-PENTE}deg)`;
    rotor.style.transform = `translateY(${W * PETIT * .72}px) rotateX(90deg) rotateZ(${(x * 360 / NB).toFixed(2)}deg)`;
  } else if (piste === 'suspension' && !calme) monde.style.transform = `rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg)`;
  else monde.style.transform = piste === 'vitrine' ? `translateY(${W > 200 ? -26 : -20}px)` : '';
  const g = L.length ? jeuA(c0) : null;
  // Pendant un long élan, le nom ne se réécrit que dix fois par seconde ; toujours à jour à l'arrêt.
  const t = performance.now(); if (g !== courant && (!vol || t - ecrit > 100)) { ecrit = t; courant = g; fiche(); }
}
function placer(c, d, i) {
  const a = Math.abs(d), s = Math.sign(d), u = Math.min(a, 1); let t, o = 0, vis = true;
  if (calme) { vis = a < 1.5; t = `translate3d(${d * W * .86}px,0,${-u * 260}px)`; o = u * .45; }
  else if (piste === 'vitrine') {
    // De face au centre, puis inclinée de 58 degrés et serrée contre ses voisines.
    t = `translate3d(${(s * (u * W * .74 + Math.max(0, a - 1) * W * .36)).toFixed(1)}px,0,${(-u * W * .62 - Math.max(0, a - 1) * W * .1).toFixed(1)}px) rotateY(${(-s * u * 58).toFixed(2)}deg)`;
    o = borne((a - .6) * .17, 0, .9);
  } else if (piste === 'centrifugeuse') {
    const p = Math.max(0, 1 - a);
    t = `rotateY(${(d * 360 / NB).toFixed(3)}deg) translateZ(${R.toFixed(1)}px) scale(${(PETIT + p * (1 - PETIT)).toFixed(3)}) rotateX(${(p * PENTE).toFixed(1)}deg)`;
    o = borne((a - .5) * .1, 0, .4);
  } else {
    const hy = hasard(i, 1) - .5, rz = hasard(i, 2) - .5, haut = (mod(i, 2) ? 1 : -1) * .2 + hy * .35;
    t = `translate3d(${(s * (u * W * .86 + Math.max(0, a - 1) * W * .56)).toFixed(1)}px,${(haut * W * u).toFixed(1)}px,${(-Math.min(a, 6) * W * .95).toFixed(1)}px) rotateY(${(-s * Math.min(a, 2) * 13).toFixed(2)}deg) rotateZ(${(rz * 20 * u).toFixed(2)}deg)`;
    o = borne((a - .45) * .24, 0, .93);
  }
  const st = c.el.style; st.visibility = vis ? 'visible' : 'hidden'; st.transform = t; 
  if (!vis) return;
  o = Math.round(o * 50) / 50; if (o !== c.o) { c.o = o; c.voiles.forEach(v => { v.style.opacity = o; }); }
  const lu = d > -1.6 && d < .2 && !calme; if (lu || c.lu) { c.lu = lu; c.lueur.style.transform = `translateX(${lu ? Math.round(240 + d * 220) : 400}%)`; } // reflet qui balaie la carte à son départ
}
function tour(t) {
  const dt = Math.min(.1, (t - avant) / 1000 || .016); avant = t; image = 0;
  if (vol) { const p = borne((t - vol.t) / vol.d, 0, 1); x = vol.de + (but - vol.de) * (1 - Math.pow(1 - p, 3.2)); if (p === 1) vol = null; }
  else if (!prise) x += (but - x) * (1 - Math.exp(-dt * 9));
  if (!prise && !vol && Math.abs(but - x) < .002) x = but;
  dessiner();
  if (vol || (!prise && x !== but)) lancer();
}
const lancer = () => { if (!image) { if (!vol) avant = performance.now(); image = requestAnimationFrame(tour); } };
const limite = v => (boucle() ? v : borne(v, 0, Math.max(0, L.length - 1)));
function aller(v, duree) {
  but = limite(v); vol = null;
  if (calme) { x = but; dessiner(); return; }
  if (duree) vol = { de: x, t: performance.now(), d: duree };
  lancer();
}
// Va au jeu g par le plus court chemin, ou après un tour d'élan.
function viser(g, elan) {
  const j = L.indexOf(g); if (j < 0) return;
  const N = L.length, c0 = Math.round(x); let d = j - (boucle() ? mod(c0, N) : c0);
  if (boucle()) { if (d > N / 2) d -= N; if (d < -N / 2) d += N; if (elan) while (d < elan) d += N; }
  if (Math.abs(d) > 30 && !elan) { x = but = c0 + d - Math.sign(d) * 8; aller(c0 + d); } else aller(c0 + d, elan ? 2600 : 0);
}

/* ---------- Gestes : glisser avec inertie, molette de côté, clavier, toucher une carte voisine ---------- */
let prise = null;
const pas = () => (piste === 'centrifugeuse' ? W * .95 : W * .62);
scene.addEventListener('pointerdown', e => { if (e.button || !L.length) return; prise = { id: e.pointerId, x0: e.clientX, y0: e.clientY, de: x, v: 0, t: e.timeStamp, xp: e.clientX, tire: false }; vol = null; });
scene.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && !calme) { const r = scene.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; if (piste === 'suspension') { if (!image) image = requestAnimationFrame(tour); } }
  if (!prise || e.pointerId !== prise.id) return;
  const dx = e.clientX - prise.x0;
  if (!prise.tire && Math.abs(dx) > 7) { prise.tire = true; prise.x0 = e.clientX; prise.de = x; scene.classList.add('prise'); try { scene.setPointerCapture(e.pointerId); } catch (_) {} return; }
  if (!prise.tire) return;
  const dt = Math.max(1, e.timeStamp - prise.t); prise.v = prise.v * .6 + (e.clientX - prise.xp) / dt * .4; prise.t = e.timeStamp; prise.xp = e.clientX;
  let v = prise.de - dx / pas(); if (!boucle()) v = limite(v) + (v - limite(v)) * .3;
  x = v; if (!image) image = requestAnimationFrame(tour);
});
function lacher(e) {
  if (!prise || e.pointerId !== prise.id) return;
  const p = prise; prise = null; scene.classList.remove('prise');
  if (p.tire) { const v = e.timeStamp - p.t > 90 ? 0 : p.v; let elan = borne(-v * 260 / pas(), -7, 7); if (calme) elan = 0; let b = Math.round(x + elan); if (b === Math.round(p.de) && Math.abs(e.clientX - p.x0) > 26) b += e.clientX < p.x0 ? 1 : -1; return aller(b); }
  aller(Math.round(but));
  if (e.type === 'pointerup') { const el = document.elementFromPoint(e.clientX, e.clientY), c = el && cartes.find(q => q.el.contains(el)); if (c && c.i !== null) aller(c.i); }
}
scene.addEventListener('pointerup', lacher); scene.addEventListener('pointercancel', lacher);
let roue = 0, repos = 0;
scene.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); roue += e.deltaX; clearTimeout(repos); repos = setTimeout(() => { roue = 0; }, 160); if (Math.abs(roue) > 45) { aller(Math.round(but) + Math.sign(roue)); roue = 0; } }, { passive: false });
scene.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); aller(Math.round(but) + d); } });
$('#av').onclick = () => aller(Math.round(but) - 1); $('#ap').onclick = () => aller(Math.round(but) + 1);
$('#de').onclick = () => { if (L.length < 2) return; let g; do g = L[Math.floor(Math.random() * L.length)]; while (g === courant); viser(g, 16); $('.vote').scrollIntoView({ behavior: calme ? 'auto' : 'smooth', block: 'start' }); };

/* ---------- Vote ---------- */
const court = n => '« ' + n + ' »';
function fiche() {
  const g = courant; $('#vide').hidden = Boolean(g);
  if (!g) { $('#nom').innerHTML = ''; $('#actes').innerHTML = ''; return; }
  const k = CATS[g.c], j = g.j[0] === g.j[1] ? g.j[0] : g.j[0] + ' à ' + g.j[1];
  $('#nom').innerHTML = `<h3${g.n.length > 34 ? ' class="long"' : ''}>${h(g.n)}</h3><span class="k" style="--k:${k.k};--on:${k.on}">${k.n}</span><small>${j} joueur${g.j[1] > 1 ? 's' : ''}, ${h(g.d)}, ${'dès ' + h(g.a.replace('+', ' ans'))}</small>`;
  const m = bul.g === g.n, med = bul.c[g.c], autre = med && med !== g.n; let b, f;
  if (m) { b = '<button class="go fait" type="button" aria-disabled="true">Voilà mon choix</button><button class="sec" type="button" data-a="retirer">Retirer mon vote</button>'; f = lecture === 'A' ? 'Ma médaille ' + k.n + ' et ma plus grande Hype.' : 'Ma seule voix, dans ' + k.n + ' et au général.'; }
  else {
    b = `<button class="go" type="button" data-a="voter">${bul.g ? 'Je préfère celui-ci' : 'Je vote pour ce jeu'}</button>`;
    f = bul.g ? 'Remplace ' + court(bul.g) + (lecture === 'A' ? ' comme plus grande Hype' + (autre && med !== bul.g ? ' et ' + court(med) + ' comme médaille ' + k.n : '') : '') + '.' : 'Compte pour ' + k.n + ' et pour le meilleur jeu.';
    if (lecture === 'A' && bul.g && BY.get(bul.g).c !== g.c && med !== g.n) b += `<button class="sec" type="button" data-a="medaille">Juste ma médaille ${k.n}</button>`;
  }
  $('#actes').innerHTML = b + '<p class="effet">' + h(f) + '</p>';
}
function bulletin() {
  const vote = Boolean(bul.g || Object.keys(bul.c).length), A = lecture === 'A';
  $('#bulT').textContent = !vote ? 'Ton bulletin est encore vierge' : A ? 'Ton bulletin' : 'Ta voix unique';
  $('#bul').innerHTML = KS.map(k => {
    const n = bul.c[k], p = !n && perdu[k], g = BY.get(n || p), hy = n && bul.g === n;
    if (!A && !g) return '';
    return `<li class="${hy ? 'hype' : ''}${p ? 'off' : ''}"><span class="v" style="--k:${CATS[k].k}">${g ? `<img src="${base}img/${h(g.img)}" alt="">` : ''}</span><span><small>${CATS[k].n}</small>${g ? `<b>${h(g.n)}</b><small>${hy ? 'Mon choix : médaille et plus grande Hype' : p ? 'Médaille perdue avec la règle B' : 'Ma médaille'}</small>` : `<button class="mini" type="button" data-c="${k}">Choisir (facultatif)</button>`}</span></li>`;
  }).join('');
  $('#detail').hidden = !A;
  KS.forEach(k => { $('#s' + k).value = bul.c[k] || ''; });
  $('#sg').innerHTML = '<option value="">À désigner parmi mes médaillés</option>' + KS.filter(k => bul.c[k]).map(k => `<option${bul.g === bul.c[k] ? ' selected' : ''}>${h(bul.c[k])}</option>`).join('');
}
function poser(anime) {
  if (bul.g && !KS.some(k => bul.c[k] === bul.g)) delete bul.g;
  cartes.forEach(etat); fiche(); bulletin();
  if (!anime || calme) return;
  const c = cartes.find(q => q.g === courant && q.i === Math.round(x)); if (!c) return;
  c.el.classList.add('pose'); setTimeout(() => c.el.classList.remove('pose'), 700);
  const s = document.createElement('div'); s.className = 'gerbe';
  s.innerHTML = Array.from({ length: 22 }, (_, i) => `<i style="--a:${i * 360 / 22}deg;--r:${-(W * .8 + hasard(i, 9) * W * .6)}px;--k:${['#ECD567', '#E5B4D9', '#EC7739', '#FFFBF2'][i % 4]}"></i>`).join('');
  scene.append(s); setTimeout(() => s.remove(), 1000);
}
$('#actes').addEventListener('click', e => {
  const a = e.target.closest('[data-a]'), g = courant; if (!a || !g) return;
  if (a.dataset.a === 'voter') { if (lecture === 'B') bul.c = {}; bul.c[g.c] = g.n; bul.g = g.n; }
  else if (a.dataset.a === 'medaille') bul.c[g.c] = g.n;
  else { delete bul.c[g.c]; delete bul.g; }
  poser(a.dataset.a !== 'retirer'); const s = $('#actes button'); if (s) s.focus({ preventScroll: true });
});
$('#bul').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; rech = $('#rech').value = ''; filtrer(); $('.vote').scrollIntoView({ behavior: calme ? 'auto' : 'smooth', block: 'start' }); });
$('#detail').addEventListener('change', e => { const t = e.target; if (t.id === 'sg') { if (t.value) bul.g = t.value; else delete bul.g; } else if (t.value) bul.c[t.dataset.k] = t.value; else delete bul.c[t.dataset.k]; poser(); });

/* ---------- Catégories, recherche, réglages ---------- */
function filtrer(elan) {
  const m = courant; L = ORDRE.filter(g => (!cat || g.c === cat) && (!rech || norm(g.n).includes(norm(rech))));
  $('#cats').innerHTML = [''].concat(KS).map(k => `<button type="button" data-c="${k}" aria-pressed="${cat === k}">${k ? `<i style="--k:${CATS[k].k}"></i>${CATS[k].n}` : 'Tous'}</button>`).join('');
  const s = $('#cats [aria-pressed=true]'); $('#cats').scrollLeft = s.offsetLeft - ($('#cats').clientWidth - s.offsetWidth) / 2;
  const j = Math.max(0, L.indexOf(m)); vol = null; but = j; x = calme || !boucle() ? j : j - (elan || 3); cartes.forEach(c => { c.i = null; }); courant = undefined;
  if (elan && x !== but) vol = { de: x, t: performance.now(), d: 2200 };
  dessiner(); if (x !== but) lancer();
}
$('#cats').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { cat = b.dataset.c; filtrer(); } });
$('#rech').addEventListener('input', e => { rech = e.target.value.trim(); filtrer(); });
const presser = () => [['#lbP', piste], ['#lbL', lecture], ['#lbS', scenario], ['#lbM', calme ? 'oui' : 'non']].forEach(([s, v]) => document.querySelectorAll(s + ' button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)));
function remettre() {
  bul = scenario === 'deja' ? { g: DEJA.g, c: { ...DEJA.c } } : { c: {} }; perdu = {};
  if (lecture === 'B' && bul.g) { const k = BY.get(bul.g).c; perdu = { ...bul.c }; delete perdu[k]; bul.c = { [k]: bul.g }; }
  presser(); poser();
}
const regler = (s, f) => $(s).addEventListener('click', e => { const b = e.target.closest('button'); if (b) f(b.dataset.v); });
regler('#lbP', v => { piste = v; presser(); monter(); filtrer(10); });
regler('#lbL', v => { lecture = v; remettre(); });
regler('#lbS', v => { scenario = v; remettre(); if (v === 'deja') { cat = rech = $('#rech').value = ''; filtrer(); viser(BY.get(DEJA.g)); } });
regler('#lbM', v => { calme = v === 'oui'; presser(); monter(); });
let larg = scene.clientWidth; addEventListener('resize', () => { if (scene.clientWidth !== larg) { larg = scene.clientWidth; monter(); } });
monter(); filtrer(10); remettre();
}
