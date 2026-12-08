/* Le xylophone du blind test (demande du pharmacien, 8 décembre) : lecteur seul, chargé à la demande.
   Il joue une mélodie au xylophone, synthétisée dans le navigateur (Web Audio, aucun fichier audio), et anime un
   xylophone dessiné. Aucun appel serveur, aucune dépendance, rien de gardé sur l'appareil. Ce fichier ne contient
   aucune mélodie : les airs viennent de l'appelant (banque chiffrée, servis au lancement du chrono).

   INTERFACE
     const x = window.PharmacoXylophone.monter(element, { notes, tempo, relectures, onFin });
     x.jouer()     lance une lecture ; rend true si elle part ou va partir, false sinon (lecture déjà en cours,
                   réécoutes épuisées, Web Audio absent). La première lecture est offerte, les suivantes sont décomptées
                   des réécoutes, comme le bouton « Réécouter » (qui appelle la même fonction).
     x.arreter()   coupe la lecture en cours, sans appeler onFin ; une réécoute entamée reste décomptée.
     x.demonter()  arrête tout et vide l'élément.
     window.PharmacoXylophone.eveil()   ouvre la sortie son. À APPELER DANS LE GESTE DU JOUEUR (voir « iPhone »).
     window.PharmacoXylophone.etendue   [48, 108] : hauteurs MIDI jouables, du do 2 au do 7 (C3 à C8).

   OPTIONS
     notes       tableau de [hauteur, durée] : hauteur MIDI entière (60 = do 3, le do du milieu du piano ; 69 = la 440 Hz)
                 ou null pour un silence ; durée en temps (1 = une noire au tempo donné, 0.5 = une croche, 2 = une blanche).
                 Exemple, une gamme montante : [[60, 1], [62, 1], [64, 1], [65, 1], [null, 1], [67, 2]].
                 La durée fixe l'instant de la note suivante ; une lame sonne puis s'éteint d'elle-même, comme une vraie.
                 Une hauteur hors de l'étendue est ramenée dedans par octaves entières. 400 notes au plus.
     tempo       battements par minute (un battement = un temps), de 30 à 300 ; 100 par défaut.
     relectures  nombre de réécoutes permises après la première lecture ; 2 par défaut, 0 pour aucune.
     onFin       appelée à la fin de chaque lecture menée à son terme : onFin({ lecture, restantes }) (numéro de la
                 lecture, 1 pour la première ; réécoutes restantes). Pas appelée après arreter().

   IPHONE (cible principale), à lire avant de brancher
     1. Un navigateur ne laisse sortir un son qu'après un geste du joueur, et Safari n'accepte l'ouverture de la sortie
        son que PENDANT ce geste, pas après une attente (appel serveur compris). Charger donc ce fichier avant le
        geste (à l'affichage de la porte), appeler PharmacoXylophone.eveil() dans le clic qui lance le chrono, avant
        l'appel au serveur, puis monter() et jouer() quand l'énoncé arrive : la lecture part alors sans autre toucher.
     2. Si la sortie son n'est pas ouverte au moment de jouer() (éveil oublié, refus du navigateur, appel
        téléphonique), le lecteur affiche un bouton « Écouter » bien visible : le toucher du joueur ouvre le son et
        lance la lecture. Cette lecture-là reste la première, elle n'est pas décomptée.
     3. Interrupteur silencieux : sur iPhone, Web Audio est rangé par défaut dans les sons d'ambiance, coupés par le
        mode silencieux, et une page ne peut pas savoir si ce mode est mis (bogue WebKit 237322). Parade employée :
        navigator.audioSession.type = "playback" pendant la lecture, là où Safari la propose (Audio Session API,
        Safari 16.4 et suivants selon MDN) ; le son sort alors même en mode silencieux et coupe une musique de fond
        d'une autre application. Le réglage vaut pour toute la page tant qu'il est posé : il est rendu (« auto ») à la
        fin de chaque lecture. Sur un Safari plus ancien, rien ne contourne le mode silencieux sans fichier audio :
        d'où le rappel toujours affiché sous le xylophone, « Aucun son ? Montez le volume et désactivez le mode
        silencieux. », seule réponse possible à un silence que la page ne peut pas détecter (volume à zéro compris).
     4. Onglet à l'arrière-plan : la lecture est arrêtée (Safari suspend le son de toute façon).

   SON : une lame de palissandre frappée. Fondamentale, deuxième partiel à la douzième (3 fois la fondamentale :
   accord habituel des lames de xylophone, celles de marimba sont à 4 fois), troisième et quatrième modes
   inharmoniques, chacun s'éteignant plus vite que le précédent ; un clic de mailloche (bruit filtré, plus sec dans
   l'aigu) et le choc sourd sur le bâti ; le tube résonateur sous la lame, qui répond en retard et bat un peu contre
   elle ; une force de frappe qui varie légèrement d'une note à l'autre ; grave à gauche et aigu à droite au casque ;
   un peu de salle (réverbération fabriquée dans le navigateur, sans fichier). Les notes d'une lecture sont toutes
   programmées d'avance sur l'horloge audio (jamais par setTimeout) : le rythme ne dépend pas de la charge de la
   page. L'animation suit la même horloge.

   DESSIN : un xylophone vu de trois quarts, en relief : huit lames de palissandre sans nom de note sur leur bâti,
   les tubes résonateurs dessous, une mailloche à tête de feutre. Chaque note frappe la lame qui correspond à sa
   place dans l'ambitus de l'air (grave à gauche, aigu à droite), si bien que le geste reste fidèle au contour de la
   mélodie sans donner ni la hauteur exacte ni les intervalles : avec plus de huit hauteurs, des notes voisines
   partagent une lame. Rien ne reste affiché après la frappe. Mouvement réduit : la lame s'éclaire, sans mailloche
   ni déplacement. */
(() => {
  if (typeof window === "undefined" || window.PharmacoXylophone) return;
  const GRAVE = 48, AIGU = 108, LAMES = 8, MAX_NOTES = 400, VOLUME = 0.8, SALLE = 0.22, AVANCE = 0.12;
    const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, sortie = null;

  /* ---------- La sortie son ---------- */
  // Tirage reproductible (petit générateur à graine) : le bruit de la mailloche et la salle sont les mêmes à chaque page.
  const tirage = g => () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296 * 2 - 1; };
  // La chaîne de sortie d'un contexte : volume, un peu de salle (réponse impulsionnelle fabriquée : un bruit qui
  // s'éteint en 0,7 s, de plus en plus sourd), puis un limiteur, garde-fou quand les résonances se cumulent.
  // Rend le nœud d'entrée. Sert aussi au rendu hors ligne du banc : même son que dans la page.
  function chaine(c) {
    const entree = c.createGain(); entree.gain.value = VOLUME;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.12;
    entree.connect(lim); lim.connect(c.destination);
    try {
      const n = Math.floor(c.sampleRate * 0.7), ri = c.createBuffer(2, n, c.sampleRate);
      for (let v = 0; v < 2; v++) {
        const x = ri.getChannelData(v), al = tirage(7 + v * 101); let y = 0;
        for (let k = 0; k < n; k++) {
          const u = k / n, coupe = 0.55 - 0.45 * u;               // le haut du spectre meurt d'abord, comme dans une pièce
          y += coupe * (al() - y);
          x[k] = y * Math.pow(1 - u, 2) * Math.exp(-4.2 * u) * (k < c.sampleRate * 0.004 ? k / (c.sampleRate * 0.004) : 1);
        }
      }
      const salle = c.createConvolver(), dose = c.createGain(), clair = c.createBiquadFilter();
      salle.buffer = ri; dose.gain.value = SALLE; clair.type = "highpass"; clair.frequency.value = 250; // pas de bourdon dans la salle
      entree.connect(clair); clair.connect(salle); salle.connect(dose); dose.connect(lim);
    } catch (e) {} // sans convolution, le son reste sec
    return entree;
  }
  // Un seul contexte audio pour la page (Safari en limite le nombre). Appelée dans un geste, elle lève aussi le
  // verrou de Safari : reprise du contexte et un échantillon de silence joué dans le geste.
  function eveil() {
    if (!AC) return null;
    try {
      if (!ctx) { ctx = new AC(); sortie = chaine(ctx); }
      if (ctx.state !== "running") {
        const p = ctx.resume(); if (p && p.catch) p.catch(() => {});
        const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0);
      }
    } catch (e) {}
    return ctx;
  }
  // Mode silencieux de l'iPhone : voir l'en-tête. Sans effet ailleurs.
  const seance = type => { try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch (e) {} };

  /* ---------- Le timbre ---------- */
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const bruits = new WeakMap();
  const souffle = c => {
    let b = bruits.get(c);
    if (!b) { const n = Math.floor(c.sampleRate * 0.05), al = tirage(42); b = c.createBuffer(1, n, c.sampleRate); const x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = al(); bruits.set(c, b); }
    return b;
  };
  // Une frappe à l'instant t (horloge du contexte c), vers le nœud dest ; k : rang de la note dans l'air.
  // Rend les sources créées, pour pouvoir les couper.
  function frappe(c, dest, midi, t, k) {
    const f = hz(midi), haut = Math.min(18000, c.sampleRate * 0.45), src = [];
    const tau = Math.min(0.45, Math.max(0.045, 0.19 * Math.pow(523.25 / f, 0.6))); // une lame grave sonne plus longtemps
    const aigu = Math.min(1, Math.max(0, (midi - 60) / 36));                          // 0 au do 3, 1 au do 6
    // Une main ne frappe jamais deux fois pareil : la force varie un peu d'une note à l'autre (toujours la même pour un air donné).
    const force = 1 + 0.09 * Math.sin((k || 0) * 2.399 + 0.7);
    const voix = c.createGain(); voix.gain.value = 0.4 * force;
    let vers = dest;
    if (c.createStereoPanner) { const pan = c.createStereoPanner(); pan.pan.value = (aigu - 0.5) * 0.7; pan.connect(dest); vers = pan; } // grave à gauche, aigu à droite, comme devant l'instrument
    voix.connect(vers);
    const partiel = (rapport, niveau, extinction, attaque) => {
      if (f * rapport > haut) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.value = f * rapport;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(niveau, t + attaque); g.gain.setTargetAtTime(0, t + attaque, extinction);
      o.connect(g); g.connect(voix); o.start(t); o.stop(t + attaque + extinction * 7); src.push(o);
    };
    partiel(1, 1, tau, 0.0015);                            // la fondamentale
    partiel(3, 0.36 * force, tau * 0.3, 0.001);            // la douzième, signature du xylophone ; une frappe forte l'éclaire
    partiel(6.27, 0.13 * force, tau * 0.12, 0.001);        // troisième mode de la lame, inharmonique : le bois
    partiel(9.9, 0.05 * force, tau * 0.06, 0.0008);        // quatrième mode, à peine un éclat
    partiel(1.003, 0.2, tau * 1.5, 0.018);                 // le tube sous la lame : il répond en retard, tient plus, et bat un peu contre elle
    // La mailloche : un clic de bruit filtré, plus sec et plus clair sur les petites lames.
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = souffle(c); bp.type = "bandpass"; bp.frequency.value = Math.min(6500, Math.max(1500, f * 3.5)); bp.Q.value = 0.7;
    g.gain.setValueAtTime(0.34 * force, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.014 - 0.006 * aigu);
    s.connect(bp); bp.connect(g); g.connect(voix); s.start(t); s.stop(t + 0.03); src.push(s);
    // Le choc sur le bâti : un coup sourd et très bref, qui donne du corps à la frappe.
    const o = c.createOscillator(), go = c.createGain();
    o.type = "sine"; o.frequency.value = 210; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(95, t + 0.05);
    go.gain.setValueAtTime(0.16 * force, t); go.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(go); go.connect(voix); o.start(t); o.stop(t + 0.07); src.push(o);
    return src;
  }

  /* ---------- La partition ---------- */
  const dansEtendue = m => { m = Math.round(m); while (m < GRAVE) m += 12; while (m > AIGU) m -= 12; return m; };
  // Rend { coups: [{ t (secondes depuis le début), m (MIDI), l (lame) }], duree } à partir des notes de l'appelant.
  function partition(notes, tempo) {
    const bpm = Math.min(300, Math.max(30, Number(tempo) || 100)), temps = 60 / bpm, coups = [];
    let t = 0;
    (Array.isArray(notes) ? notes.slice(0, MAX_NOTES) : []).forEach(n => {
      if (!Array.isArray(n)) return;
      const d = Math.min(16, Math.max(0, Number(n[1]) || (n[1] === 0 ? 0 : 1)));
      if (n[0] !== null && n[0] !== undefined && Number.isFinite(Number(n[0]))) coups.push({ t, m: dansEtendue(Number(n[0])) });
      t += d * temps;
    });
    // La lame suit la place de la note dans l'ambitus de l'air : fidèle au contour, muette sur la hauteur exacte.
    const ms = coups.map(c => c.m), bas = Math.min.apply(null, ms), haut = Math.max.apply(null, ms), amb = haut - bas;
    coups.forEach(c => { c.l = amb < LAMES ? Math.floor((LAMES - 1 - amb) / 2) + (c.m - bas) : Math.round((c.m - bas) / amb * (LAMES - 1)); });
    return { coups, duree: t };
  }
  // Programme toute la partition sur le contexte c à partir de l'instant t0 ; rend les sources.
  function tracer(c, dest, part, t0) {
    let src = [];
    part.coups.forEach((k, i) => { src = src.concat(frappe(c, dest, k.m, t0 + k.t, i)); });
    return src;
  }

  /* ---------- Le dessin ---------- */
  // Vue de trois quarts : un plateau de lames en palissandre incliné vers le joueur (perspective), chaque lame avec
  // son épaisseur, son veinage, ses deux trous de cordon et son ombre ; dessous, les tubes résonateurs en métal,
  // plus longs sous les lames graves ; une mailloche à tête de feutre, dont l'ombre se resserre à la frappe.
  const CSS = `
.xy{container-type:inline-size;margin:10px 0 0;font-family:var(--display,"Bricolage Grotesque","Trebuchet MS",system-ui,sans-serif);color:var(--on-surface,#26076D);-webkit-user-select:none;user-select:none}
.xy-inst{position:relative;height:128px;max-width:520px;margin:0 auto}
.xy-inst::after{content:"";position:absolute;left:4%;right:4%;bottom:0;height:16px;border-radius:50%;background:radial-gradient(closest-side,rgba(38,7,109,.3),rgba(38,7,109,0))}
.xy-pl{position:absolute;left:12px;right:12px;top:6px;height:92px;display:flex;align-items:center;gap:clamp(3px,1.6cqw,8px);padding:0 6px;transform:perspective(430px) rotateX(38deg);transform-origin:50% 100%}
.xy-pl::before,.xy-pl::after{content:"";position:absolute;left:-4px;right:-4px;top:0;bottom:0;background:linear-gradient(180deg,#5b3a25,#2f1b10);filter:drop-shadow(0 5px 3px rgba(38,7,109,.35))}
.xy-pl::before{clip-path:polygon(0 12%,100% 27%,100% 38%,0 23%)}
.xy-pl::after{clip-path:polygon(0 77%,100% 62%,100% 73%,0 88%)}
.xy-l{position:relative;z-index:1;flex:1 1 0;min-width:0;height:calc(var(--h)*1%);border-radius:5px;border:1px solid #3d1c0c;
background:linear-gradient(90deg,rgba(255,236,205,.42),rgba(255,236,205,0) 24%,rgba(30,8,0,0) 70%,rgba(30,8,0,.3)),repeating-linear-gradient(calc(88deg + var(--g)*1deg),rgba(52,18,4,0) 0 3px,rgba(52,18,4,.2) 3px 4px,rgba(52,18,4,0) 4px 9px,rgba(52,18,4,.11) 9px 10px),linear-gradient(180deg,#d08f4f,#b4672f 45%,#93491f);
box-shadow:0 7px 0 #5a2a11,0 8px 0 #2b1207,0 15px 9px rgba(38,7,109,.38),inset 0 1.5px 0 rgba(255,240,214,.75),inset 0 -2px 0 rgba(40,12,0,.35);filter:brightness(var(--b))}
.xy-l::before,.xy-l::after{content:"";position:absolute;left:50%;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:radial-gradient(circle at 50% 70%,#120703 45%,#6b3a1c 62%,rgba(255,236,205,.55) 78%,rgba(255,236,205,0) 82%)}
.xy-l::before{top:10%}.xy-l::after{bottom:12%}
.xy-l.on{animation:xy-f .34s cubic-bezier(.2,.7,.3,1)}
@keyframes xy-f{0%{transform:translateY(5px);filter:brightness(1.75) saturate(1.2);box-shadow:0 2px 0 #5a2a11,0 3px 0 #2b1207,0 5px 4px rgba(38,7,109,.45),0 0 16px 5px rgba(255,214,110,.95),inset 0 1.5px 0 rgba(255,240,214,.75)}35%{transform:translateY(-1px)}100%{transform:none}}
.xy-tb{position:absolute;left:12px;right:12px;top:96px;display:flex;align-items:flex-start;gap:clamp(3px,1.6cqw,8px);padding:0 6px}
.xy-tb i{flex:1 1 0;min-width:0;display:flex;justify-content:center}
.xy-tb i::before{content:"";width:68%;height:calc(var(--h)*.27px);border-radius:1px 1px 45% 45%/1px 1px 7px 7px;border:1px solid #3a3d52;border-top:0;background:linear-gradient(90deg,#5d6273,#c9cfdb 22%,#fff 38%,#b5bbc9 60%,#6a6f80 86%,#4d5162);box-shadow:inset 0 5px 5px -2px rgba(38,7,109,.55)}
.xy-m{position:absolute;left:0;top:0;z-index:3;width:0;height:0;pointer-events:none;transform:translate(var(--x,40px),var(--y,40px));transition:transform .085s cubic-bezier(.3,.6,.4,1)}
.xy-m::before{content:"";position:absolute;left:-9px;top:-3px;width:20px;height:9px;border-radius:50%;background:radial-gradient(closest-side,rgba(20,4,60,.5),rgba(20,4,60,0));transform:translate(7px,5px) scale(1.5);opacity:.45}
.xy-m i{position:absolute;left:-9px;top:-10px;width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#ffc59e,#f0703a 38%,#c1431b 70%,#7e2409);box-shadow:inset -2px -3px 4px rgba(60,10,0,.45),0 1px 2px rgba(38,7,109,.4);transform:translate(5px,-17px)}
.xy-m i::before{content:"";position:absolute;left:11px;bottom:10px;width:5px;height:46px;border-radius:3px;background:linear-gradient(90deg,#f4dcae,#d9b074 45%,#9c7440);box-shadow:1px 0 1px rgba(38,7,109,.35);transform-origin:50% 100%;transform:rotate(36deg)}
.xy-m.on i{animation:xy-t .22s cubic-bezier(.5,0,.9,.4)}
.xy-m.on::before{animation:xy-o .22s cubic-bezier(.5,0,.9,.4)}
@keyframes xy-t{0%{transform:translate(5px,-17px)}32%{transform:none}100%{transform:translate(5px,-17px)}}
@keyframes xy-o{0%{transform:translate(7px,5px) scale(1.5);opacity:.45}32%{transform:none;opacity:.9}100%{transform:translate(7px,5px) scale(1.5);opacity:.45}}
.xy-bar{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px 12px;margin-top:8px}
.xy-btn{min-height:44px;margin:0;padding:8px 18px;font:800 .95rem/1.1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);color:var(--on-surface,#26076D);background:#fff;border:2.5px solid var(--line,#26076D);border-radius:999px;box-shadow:3px 3px 0 var(--shadow,#26076D);cursor:pointer;touch-action:manipulation}
.xy-btn:active:not(:disabled){transform:translate(2px,2px);box-shadow:1px 1px 0 var(--shadow,#26076D)}
.xy-btn:focus-visible{outline:3px solid var(--focus,#26076D);outline-offset:3px}
.xy-btn:disabled{opacity:.55;box-shadow:none;cursor:default}
.xy-btn.go{color:var(--pressed-on,#ECD567);background:var(--pressed,#26076D);font-size:1.05rem;padding:10px 24px;animation:xy-p 1.1s ease-in-out infinite}
@keyframes xy-p{50%{box-shadow:3px 3px 0 var(--shadow,#26076D),0 0 0 7px rgba(236,213,103,.75)}}
.xy-etat{font:600 .7rem/1.3 var(--mono,"IBM Plex Mono",ui-monospace,monospace);letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#4E3D7C)}
.xy-aide{margin:6px 0 0;text-align:center;font:600 .7rem/1.35 var(--mono,"IBM Plex Mono",ui-monospace,monospace);color:var(--muted,#4E3D7C)}
.xy.calme .xy-m{display:none}
.xy.calme .xy-l.on{animation:xy-fc .34s steps(1,end)}
@keyframes xy-fc{0%{filter:brightness(1.75) saturate(1.2);box-shadow:0 7px 0 #5a2a11,0 8px 0 #2b1207,0 15px 9px rgba(38,7,109,.38),0 0 16px 5px rgba(255,214,110,.95)}100%{filter:brightness(var(--b))}}
.xy.calme .xy-btn.go{animation:none}
.xy.calme .xy-btn:active:not(:disabled){transform:none}
@media(prefers-reduced-motion:reduce){.xy-m{display:none}.xy-btn.go{animation:none}}
`;
  function styles() {
    if (document.getElementById("xy-css")) return;
    const s = document.createElement("style"); s.id = "xy-css"; s.textContent = CSS; document.head.appendChild(s);
  }

  /* ---------- Le lecteur ---------- */
  function monter(el, opt) {
    opt = opt || {};
    if (!el) return { jouer: () => false, arreter() {}, demonter() {} };
    styles();
    const part = partition(opt.notes, opt.tempo);
    const permises = Math.max(0, Math.floor(opt.relectures === undefined || opt.relectures === null ? 2 : Number(opt.relectures) || 0));
    let lectures = 0, joue = null, attente = false, garde = 0, monte = true;
    let calme = false, mq = null;
    const majCalme = () => { calme = Boolean(mq && mq.matches); racine.classList.toggle("calme", calme); };

    const racine = document.createElement("div");
    racine.className = "xy"; racine.setAttribute("role", "group"); racine.setAttribute("aria-label", "Xylophone : écoutez l'air");
    let h = '<div class="xy-inst" aria-hidden="true"><div class="xy-pl">', tubes = "";
    for (let i = 0; i < LAMES; i++) {
      const haut = (100 - i * 38 / (LAMES - 1)).toFixed(1);
      // Chaque lame a son veinage et sa teinte : aucune planche de palissandre ne ressemble à sa voisine.
      h += '<span class="xy-l" style="--h:' + haut + ";--g:" + ((i * 5) % 7 - 3) + ";--b:" + (0.94 + ((i * 3) % 5) * 0.035).toFixed(3) + '"></span>';
      tubes += '<i style="--h:' + haut + '"></i>';
    }
    h += '</div><div class="xy-tb">' + tubes + "</div>";
    h += '<span class="xy-m"><i></i></span></div><div class="xy-bar"><button type="button" class="xy-btn"></button><span class="xy-etat" role="status" aria-live="polite"></span></div>'
      + '<p class="xy-aide">Aucun son ? Montez le volume et désactivez le mode silencieux.</p>';
    racine.innerHTML = h;
    el.appendChild(racine);
    const inst = racine.querySelector(".xy-inst"), lames = Array.from(racine.querySelectorAll(".xy-l")), mail = racine.querySelector(".xy-m");
    const btn = racine.querySelector(".xy-btn"), etat = racine.querySelector(".xy-etat");
    try { mq = matchMedia("(prefers-reduced-motion: reduce)"); mq.addEventListener("change", majCalme); } catch (e) {}
    majCalme();

    const restantes = () => Math.max(0, permises - Math.max(0, lectures - 1));
    function affiche() {
      const r = restantes();
      btn.classList.toggle("go", attente);
      if (!AC) { btn.hidden = true; etat.textContent = "Ce navigateur ne sait pas jouer le xylophone."; return; }
      if (attente) { btn.disabled = false; btn.textContent = "♪ Écouter"; etat.textContent = "Touchez « Écouter » pour lancer l'air."; return; }
      if (joue) { btn.disabled = true; btn.textContent = lectures > 1 ? "Réécoute en cours…" : "Écoute en cours…"; etat.textContent = lectures > 1 ? "Réécoutes restantes : " + r : ""; return; }
      if (!lectures) { btn.disabled = false; btn.textContent = "♪ Écouter"; etat.textContent = ""; return; }
      btn.disabled = r < 1;
      btn.textContent = r < 1 ? "Plus de réécoute" : "Réécouter (" + r + ")";
      etat.textContent = "";
    }

    const relance = (n, cls) => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };
    // Le plateau est en perspective : la mailloche vise la lame là où elle est réellement dessinée.
    function viser(l) {
      const b = lames[l]; if (!b) return;
      const r = b.getBoundingClientRect(), o = inst.getBoundingClientRect();
      mail.style.setProperty("--x", (r.left - o.left + r.width / 2).toFixed(1) + "px");
      mail.style.setProperty("--y", (r.top - o.top + r.height * 0.36).toFixed(1) + "px");
    }
    // L'animation suit l'horloge audio : la mailloche part un peu avant la note pour toucher la lame à l'instant du son.
    function image() {
      if (!joue) return;
      const J = joue, t = ctx.currentTime - (ctx.outputLatency || 0) - J.t0, K = part.coups;
      while (J.iv < K.length && K[J.iv].t - 0.07 <= t) { if (!calme) { viser(K[J.iv].l); relance(mail, "on"); } J.iv++; }
      while (J.il < K.length && K[J.il].t <= t) { if (K[J.il].t > t - 0.25) relance(lames[K[J.il].l], "on"); J.il++; }
      J.raf = requestAnimationFrame(image);
    }

    function couper(J, net) {
      if (!J) return;
      cancelAnimationFrame(J.raf);
      J.garde.onended = null;
      const t = ctx.currentTime;
      try { J.bus.gain.cancelScheduledValues(t); J.bus.gain.setValueAtTime(J.bus.gain.value, t); J.bus.gain.linearRampToValueAtTime(0, t + 0.02); } catch (e) {}
      J.src.concat(J.garde).forEach(s => { try { s.stop(net ? t : t + 0.03); } catch (e) {} });
      setTimeout(() => { try { J.bus.disconnect(); } catch (e) {} }, 200);
      seance("auto");
    }
    function demarrer() {
      attente = false; clearTimeout(garde);
      if (joue || !monte) return;
      lectures++;
      seance("playback");
      const t0 = ctx.currentTime + AVANCE, fin = t0 + part.duree + 0.45;
      const bus = ctx.createGain(); bus.connect(sortie);
      // Un témoin muet, arrêté à la fin de l'air : sa fin, donnée par l'horloge audio, clôt la lecture.
      const tem = ctx.createOscillator(), muet = ctx.createGain(); muet.gain.value = 0; tem.connect(muet); muet.connect(bus); tem.start(t0); tem.stop(fin);
      const J = joue = { t0, bus, src: tracer(ctx, bus, part, t0), garde: tem, iv: 0, il: 0, raf: 0 };
      tem.onended = () => {
        if (joue !== J) return;
        joue = null; cancelAnimationFrame(J.raf); setTimeout(() => { try { bus.disconnect(); } catch (e) {} }, 3500); // la dernière lame finit de sonner
        seance("auto"); affiche();
        if (typeof opt.onFin === "function") try { opt.onFin({ lecture: lectures, restantes: restantes() }); } catch (e) {}
      };
      try { if (typeof window.PharmacoVibre === "function") window.PharmacoVibre("tic"); } catch (e) {}
      affiche();
      J.raf = requestAnimationFrame(image);
    }
    function jouer() {
      if (!monte || joue) return false;
      if (lectures > 0 && restantes() < 1) return false;
      const c = eveil();
      if (!c) { affiche(); return false; }
      if (c.state === "running") { demarrer(); return true; }
      // La reprise du contexte est asynchrone, même dans un geste : on attend sa réponse. Sans réponse rapide, c'est
      // que le navigateur exige un toucher : le bouton « Écouter » s'affiche.
      if (attente) return true;
      attente = true;
      const pret = () => { if (attente && monte && c.state === "running") demarrer(); };
      try { const p = c.resume(); if (p && p.then) p.then(pret, () => {}); } catch (e) {}
      c.addEventListener("statechange", pret);
      clearTimeout(garde); garde = setTimeout(() => { if (attente) affiche(); }, 350);
      return true;
    }
    function arreter() { attente = false; clearTimeout(garde); const J = joue; joue = null; couper(J); if (monte) affiche(); }
    function demonter() {
      if (!monte) return;
      arreter(); monte = false;
      document.removeEventListener("visibilitychange", cache);
      try { mq && mq.removeEventListener("change", majCalme); } catch (e) {}
      racine.remove();
    }
    const cache = () => { if (document.hidden && joue) arreter(); };
    document.addEventListener("visibilitychange", cache);
    btn.addEventListener("click", () => { eveil(); jouer(); });
    viser(Math.floor(LAMES / 2));
    affiche();
    return { jouer, arreter, demonter };
  }

  window.PharmacoXylophone = { monter, eveil, etendue: [GRAVE, AIGU], _partition: partition, _tracer: tracer, _chaine: chaine };
})();
