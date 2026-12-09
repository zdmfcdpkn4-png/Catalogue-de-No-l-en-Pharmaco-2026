/* Le xylophone du blind test (demande du pharmacien, 8 décembre) : lecteur seul, chargé à la demande.
   Il joue une mélodie au xylophone, synthétisée dans le navigateur (Web Audio, aucun fichier audio), et anime un
   xylophone dessiné. Aucun appel serveur, aucune dépendance, rien de gardé sur l'appareil. Ce fichier ne contient
   aucune mélodie : les airs viennent de l'appelant (banque chiffrée, servis au lancement du chrono).

   INTERFACE
     const x = window.PharmacoXylophone.monter(element, { notes, tempo, timbre, relectures, onFin });
     x.jouer()     lance une lecture ; rend true si elle part ou va partir, false sinon (lecture déjà en cours,
                   réécoutes épuisées, Web Audio absent). La première lecture est offerte, les suivantes sont décomptées
                   des réécoutes, comme le bouton « Réécouter » (qui appelle la même fonction).
     x.arreter()   coupe la lecture en cours, sans appeler onFin ; une réécoute entamée reste décomptée.
     x.demonter()  arrête tout et vide l'élément.
     window.PharmacoXylophone.bilan(element, { score, max, airs, chiffres, phrase, logo, onSuite })
                   affiche le tableau de fin, sur le modèle du tableau final des jeux d'adresse : le score au cœur
                   de la fleur du logo de l'unité, une pastille par air, des chiffres et une phrase. Rend { fermer() }.
                     score, max   points gagnés et points possibles (le score se compte de 0 à sa valeur) ;
                     airs         facultatif : points de chaque air, dans l'ordre, par exemple [2, 1, 0, 2] ; une
                                  pastille pleine, à demi ou vide par air selon sa part du meilleur palier ;
                     chiffres     facultatif : quatre couples [valeur, libellé] au plus, comme pour les jeux ;
                     phrase       facultatif : une ligne de commentaire ;
                     logo         adresse de l'image du logo ("img/logo-p-verre.png" par défaut) ;
                     onSuite      facultatif : affiche un bouton « Continuer » qui ferme le tableau et l'appelle.
                   Simple affichage : le score vient du serveur, ce tableau ne calcule rien.
     window.PharmacoXylophone.eveil()   ouvre la sortie son. À APPELER DANS LE GESTE DU JOUEUR (voir « iPhone »).
     window.PharmacoXylophone.etendue   [48, 108] : hauteurs MIDI jouables, du do 2 au do 7 (C3 à C8).

   OPTIONS
     notes       tableau de [hauteur, durée] : hauteur MIDI entière (60 = do 3, le do du milieu du piano ; 69 = la 440 Hz)
                 ou null pour un silence ; durée en temps (1 = une noire au tempo donné, 0.5 = une croche, 2 = une blanche).
                 Exemple, une gamme montante : [[60, 1], [62, 1], [64, 1], [65, 1], [null, 1], [67, 2]].
                 La durée fixe l'instant de la note suivante ; une lame sonne puis s'éteint d'elle-même, comme une vraie.
                 Une hauteur hors de l'étendue est ramenée dedans par octaves entières. 400 notes au plus.
                 Effets de jeu, en troisième élément facultatif : [hauteur, durée, { n, tr, oct, gl }]
                   n    nuance, de 0.2 (très doux) à 1.5 (très fort) ; 1 par défaut ;
                   tr   true : roulement (trémolo), la note est tenue par des frappes serrées pendant sa durée ;
                   oct  true : note doublée à l'octave supérieure ;
                   gl   hauteur MIDI de départ d'un glissando qui court sur les lames et arrive sur la note.
                 Exemple : [[72, 2, { tr: true }], [84, 1, { gl: 72, n: 1.3 }], [79, 1, { oct: true, n: 0.6 }]].
     ambiance    "soiree" (par défaut) : l'instrument est posé sur une scène sombre, sous trois projecteurs qui
                 balaient et des lumières de fête ; false ou "non" : l'instrument seul, sur le fond de la page.
                 Décor seul, fixe en mouvement réduit.
     timbre      "xylophone" (par défaut), "marimba", "vibraphone", "celesta" ou "glockenspiel" ; un nom inconnu vaut
                 "xylophone". Les notes sont jouées à la hauteur écrite, sans transposition : écrire un glockenspiel
                 ou un célesta dans l'aigu (72 à 108), un marimba plutôt dans le grave et le médium (48 à 84).
                 La liste est dans window.PharmacoXylophone.timbres. Le dessin suit : bois clair, bois sombre, métal.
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
  const GRAVE = 48, AIGU = 108, LAMES = 8, MAX_NOTES = 400, MAX_COUPS = 1500, VOLUME = 0.8, SALLE = 0.22, AVANCE = 0.12;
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
  // Les cinq instruments. modes : [rapport à la fondamentale, niveau, extinction relative] ; tau : extinction de la
  // fondamentale au do 4 (523 Hz), en secondes, et son plafond ; tube : niveau et tenue du résonateur ; clic : niveau
  // de la mailloche, hauteur du filtre (multiple de la fondamentale, plancher, plafond) ; choc : coup sourd sur le bâti ;
  // moteur : battement lent du vibraphone. Rapports des modes : lame de xylophone accordée à la douzième (3), de
  // marimba et de vibraphone à la double octave (4) ; barres d'acier libres du glockenspiel et du célesta : 2,76, 5,40
  // et 8,93, les modes d'une barre aux bouts libres.
  const TIMBRES = {
    xylophone:    { modes: [[1, 1, 1], [3, 0.36, 0.3], [6.27, 0.13, 0.12], [9.9, 0.05, 0.06]], tau: 0.19, max: 0.45, tube: [0.2, 1.5], clic: [0.34, 3.5, 1500, 6500], choc: 0.16, gain: 0.4 },
    marimba:      { modes: [[1, 1, 1], [4, 0.2, 0.25], [9.2, 0.05, 0.1]], tau: 0.34, max: 0.95, tube: [0.4, 1.5], clic: [0.14, 2, 700, 2600], choc: 0.2, gain: 0.4 },
    vibraphone:   { modes: [[1, 1, 1], [4, 0.16, 0.4], [10, 0.05, 0.15]], tau: 1.1, max: 2.4, tube: [0.35, 1.1], clic: [0.1, 3, 1200, 4000], choc: 0, gain: 0.3, moteur: [5.2, 0.24] },
    celesta:      { modes: [[1, 1, 1], [2.76, 0.16, 0.45], [5.4, 0.06, 0.2]], tau: 0.5, max: 1.2, tube: [0.3, 1.2], clic: [0.07, 2.5, 1000, 3500], choc: 0.05, gain: 0.38 },
    glockenspiel: { modes: [[1, 1, 1], [2.76, 0.42, 0.6], [5.4, 0.2, 0.35], [8.93, 0.08, 0.2]], tau: 0.9, max: 2, tube: [0, 1], clic: [0.3, 5, 3000, 9000], choc: 0, gain: 0.3 },
  };
  const timbreDe = nom => TIMBRES[nom] ? nom : "xylophone";
  // Une frappe à l'instant t (horloge du contexte c), vers le nœud dest ; k : rang de la note dans l'air ; T : timbre ;
  // nuance : force demandée (1 par défaut). Rend les sources créées, pour pouvoir les couper.
  function frappe(c, dest, midi, t, k, T, nuance) {
    const f = hz(midi), haut = Math.min(18000, c.sampleRate * 0.45), src = [];
    const tau = Math.min(T.max, Math.max(T.tau * 0.24, T.tau * Math.pow(523.25 / f, 0.6))); // une lame grave sonne plus longtemps
    const aigu = Math.min(1, Math.max(0, (midi - 60) / 36));                                  // 0 au do 3, 1 au do 6
    // Une main ne frappe jamais deux fois pareil : la force varie un peu d'une note à l'autre (toujours la même pour un air donné).
    const force = (1 + 0.09 * Math.sin((k || 0) * 2.399 + 0.7)) * Math.min(1.5, Math.max(0.2, nuance || 1));
    const voix = c.createGain(); voix.gain.value = T.gain * force;
    let vers = dest;
    if (c.createStereoPanner) { const pan = c.createStereoPanner(); pan.pan.value = (aigu - 0.5) * 0.7; pan.connect(dest); vers = pan; } // grave à gauche, aigu à droite, comme devant l'instrument
    voix.connect(vers);
    const partiel = (rapport, niveau, extinction, attaque) => {
      if (f * rapport > haut || niveau <= 0) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.value = f * rapport;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(niveau, t + attaque); g.gain.setTargetAtTime(0, t + attaque, extinction);
      o.connect(g); g.connect(voix); o.start(t); o.stop(t + attaque + extinction * 7); src.push(o);
    };
    // Les modes de la lame : la fondamentale, puis des partiels de plus en plus brefs ; une frappe forte les éclaire.
    T.modes.forEach((m, i) => partiel(m[0], i ? m[1] * force : m[1], tau * m[2], i ? 0.001 : 0.0015));
    partiel(1.003, T.tube[0], tau * T.tube[1], 0.018); // le tube sous la lame : il répond en retard, tient plus, et bat un peu contre elle
    if (T.moteur) { // vibraphone : les papillons du moteur ouvrent et ferment les tubes, le son ondule
      const lfo = c.createOscillator(), prof = c.createGain();
      lfo.frequency.value = T.moteur[0]; prof.gain.value = T.gain * force * T.moteur[1];
      lfo.connect(prof); prof.connect(voix.gain); lfo.start(t); lfo.stop(t + tau * 7); src.push(lfo);
    }
    // La mailloche : un clic de bruit filtré, plus sec et plus clair sur les petites lames.
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = souffle(c); bp.type = "bandpass"; bp.frequency.value = Math.min(T.clic[3], Math.max(T.clic[2], f * T.clic[1])); bp.Q.value = 0.7;
    g.gain.setValueAtTime(T.clic[0] * force, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.014 - 0.006 * aigu);
    s.connect(bp); bp.connect(g); g.connect(voix); s.start(t); s.stop(t + 0.03); src.push(s);
    if (T.choc > 0) { // le choc sur le bâti : un coup sourd et très bref, qui donne du corps à la frappe
      const o = c.createOscillator(), go = c.createGain();
      o.type = "sine"; o.frequency.value = 210; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(95, t + 0.05);
      go.gain.setValueAtTime(T.choc * force, t); go.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(go); go.connect(voix); o.start(t); o.stop(t + 0.07); src.push(o);
    }
    return src;
  }

  /* ---------- La partition ---------- */
  const dansEtendue = m => { m = Math.round(m); while (m < GRAVE) m += 12; while (m > AIGU) m -= 12; return m; };
  // Rend { coups: [{ t (secondes depuis le début), m (MIDI), l (lame), n (nuance) }], duree } à partir des notes de
  // l'appelant. Les effets de jeu y sont déroulés en frappes : roulement, glissando, doublure à l'octave.
  function partition(notes, tempo) {
    const bpm = Math.min(300, Math.max(30, Number(tempo) || 100)), temps = 60 / bpm, coups = [];
    const pose = (t, m, n) => { if (coups.length < MAX_COUPS) coups.push({ t: Math.max(0, t), m: dansEtendue(m), n }); };
    let t = 0;
    (Array.isArray(notes) ? notes.slice(0, MAX_NOTES) : []).forEach(n => {
      if (!Array.isArray(n)) return;
      const d = Math.min(16, Math.max(0, Number(n[1]) || (n[1] === 0 ? 0 : 1))) * temps;
      if (n[0] !== null && n[0] !== undefined && Number.isFinite(Number(n[0]))) {
        const m = Number(n[0]), e = n[2] && typeof n[2] === "object" ? n[2] : {};
        const nu = Math.min(1.5, Math.max(0.2, Number(e.n) || 1)), frappes = (quand, f) => { pose(quand, m, f); if (e.oct) pose(quand, m + 12, f * 0.55); };
        if (Number.isFinite(Number(e.gl)) && e.gl !== null && Math.round(Number(e.gl)) !== Math.round(m)) {
          // Glissando : la mailloche court sur les lames, de la hauteur donnée jusqu'à la note, juste avant elle.
          const de = dansEtendue(Number(e.gl)), sens = de < dansEtendue(m) ? 1 : -1, pas = Math.max(1, Math.ceil(Math.abs(dansEtendue(m) - de) / 10));
          const L = []; for (let x = de; sens * (dansEtendue(m) - x) > 0; x += sens * pas) L.push(x);
          L.forEach((x, i) => pose(t - (L.length - i) * 0.045, x, nu * (0.45 + 0.25 * i / L.length)));
        }
        frappes(t, nu);
        // Roulement (trémolo) : la note est tenue par des frappes serrées, onze par seconde, un peu moins appuyées.
        if (e.tr) for (let u = 0.09, i = 1; u < d - 0.04; u += 0.09, i++) frappes(t + u, nu * (i % 2 ? 0.72 : 0.82));
      }
      t += d;
    });
    coups.sort((a, b) => a.t - b.t);
    // La lame suit la place de la note dans l'ambitus de l'air : fidèle au contour, muette sur la hauteur exacte.
    const ms = coups.map(c => c.m), bas = Math.min.apply(null, ms), haut = Math.max.apply(null, ms), amb = haut - bas;
    coups.forEach(c => { c.l = amb < LAMES ? Math.floor((LAMES - 1 - amb) / 2) + (c.m - bas) : Math.round((c.m - bas) / amb * (LAMES - 1)); });
    return { coups, duree: t };
  }
  // Programme toute la partition sur le contexte c à partir de l'instant t0 ; rend les sources.
  function tracer(c, dest, part, t0, timbre) {
    const T = TIMBRES[timbreDe(timbre)];
    let src = [];
    part.coups.forEach((k, i) => { src = src.concat(frappe(c, dest, k.m, t0 + k.t, i, T, k.n)); });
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
.xy.t-marimba .xy-l{background:linear-gradient(90deg,rgba(255,226,200,.34),rgba(255,226,200,0) 24%,rgba(20,4,0,0) 70%,rgba(20,4,0,.34)),repeating-linear-gradient(calc(88deg + var(--g)*1deg),rgba(30,8,2,0) 0 3px,rgba(30,8,2,.24) 3px 4px,rgba(30,8,2,0) 4px 9px,rgba(30,8,2,.13) 9px 10px),linear-gradient(180deg,#9c5a35,#7b3d20 45%,#5e2a14);box-shadow:0 7px 0 #3d1a0b,0 8px 0 #1c0a04,0 15px 9px rgba(38,7,109,.38),inset 0 1.5px 0 rgba(255,226,200,.6),inset 0 -2px 0 rgba(20,4,0,.4)}
.xy.t-vibraphone .xy-l,.xy.t-glockenspiel .xy-l,.xy.t-celesta .xy-l{border-color:#3a3d52;background:linear-gradient(90deg,rgba(255,255,255,.75),rgba(255,255,255,0) 26%,rgba(20,20,50,0) 68%,rgba(20,20,50,.3)),repeating-linear-gradient(90deg,rgba(255,255,255,0) 0 2px,rgba(255,255,255,.16) 2px 3px),linear-gradient(180deg,var(--m1),var(--m2) 50%,var(--m3));box-shadow:0 var(--ep) 0 var(--m4),0 calc(var(--ep) + 1px) 0 #2a2c3d,0 calc(var(--ep) + 8px) 9px rgba(38,7,109,.38),inset 0 1.5px 0 rgba(255,255,255,.9),inset 0 -2px 0 rgba(20,20,50,.3)}
.xy.t-vibraphone{--m1:#eef1f6;--m2:#c3c9d6;--m3:#99a0b1;--m4:#6d7386;--ep:5px}
.xy.t-glockenspiel{--m1:#f4f7fb;--m2:#cfd6e2;--m3:#a4adbf;--m4:#757d92;--ep:4px}
.xy.t-celesta{--m1:#fbeebf;--m2:#e6c873;--m3:#c09a3f;--m4:#8a6a22;--ep:4px}
.xy.t-glockenspiel .xy-tb,.xy.t-celesta .xy-tb{display:none}
.xy.t-glockenspiel .xy-pl,.xy.t-celesta .xy-pl{top:20px}
.xy.t-glockenspiel .xy-m i,.xy.t-celesta .xy-m i{width:14px;height:14px;left:-7px;top:-8px;background:radial-gradient(circle at 34% 30%,#fff,#d9dde6 40%,#8e94a6 75%,#5a5f72)}
.xy.t-glockenspiel .xy-m i::before,.xy.t-celesta .xy-m i::before{left:8px;bottom:8px}
.xy-sc{position:relative;overflow:hidden;isolation:isolate;max-width:560px;margin:0 auto;padding:30px 8px 12px;border-radius:16px;border:2.5px solid var(--line,#26076D);background:linear-gradient(180deg,#0b0222 0 7px,rgba(11,2,34,0) 7px),radial-gradient(95% 75% at 50% 100%,#4b219f 0,#26076D 46%,#10032f 100%)}
.xy-sc::before{content:"";position:absolute;z-index:0;left:6%;right:6%;bottom:2px;height:54px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,226,150,.55),rgba(255,226,150,0));opacity:.6;transition:opacity .5s}
.xy-sc::after{content:"";position:absolute;z-index:0;inset:0;background:radial-gradient(circle at 9% 30%,rgba(255,122,200,.7) 0 2.5px,rgba(255,122,200,0) 5px),radial-gradient(circle at 24% 16%,rgba(235,213,107,.8) 0 2px,rgba(235,213,107,0) 4.5px),radial-gradient(circle at 41% 27%,rgba(120,220,255,.65) 0 2px,rgba(120,220,255,0) 5px),radial-gradient(circle at 60% 14%,rgba(255,150,90,.75) 0 2.5px,rgba(255,150,90,0) 5px),radial-gradient(circle at 77% 29%,rgba(235,213,107,.75) 0 2px,rgba(235,213,107,0) 4.5px),radial-gradient(circle at 92% 18%,rgba(120,220,255,.7) 0 2.5px,rgba(120,220,255,0) 5px),radial-gradient(circle at 4% 72%,rgba(120,220,255,.45) 0 2px,rgba(120,220,255,0) 5px),radial-gradient(circle at 96% 66%,rgba(255,122,200,.5) 0 2px,rgba(255,122,200,0) 5px);animation:xy-sc-b 1.7s ease-in-out infinite alternate}
.xy-sc .xy-inst{z-index:1}
.xy-sc .xy-inst::after{background:radial-gradient(closest-side,rgba(5,0,25,.6),rgba(5,0,25,0))}
.xy-pj{position:absolute;z-index:2;top:4px;width:46%;height:125%;pointer-events:none;mix-blend-mode:screen;transform-origin:50% 0;clip-path:polygon(47% 0,53% 0,100% 100%,0 100%);background:linear-gradient(180deg,rgba(var(--c),.8),rgba(var(--c),.2) 62%,rgba(var(--c),0));opacity:.5;transform:rotate(var(--a));transition:opacity .5s;animation:xy-pj var(--d) ease-in-out infinite alternate}
.xy-pj.g{left:-8%;--c:255,214,110;--a:-4deg;--z:17deg;--d:4.6s}
.xy-pj.d{right:-8%;--c:255,110,190;--a:4deg;--z:-17deg;--d:5.3s}
.xy-pj.c{left:27%;--c:110,215,255;--a:-13deg;--z:13deg;--d:3.7s;clip-path:polygon(48% 0,52% 0,78% 100%,22% 100%);opacity:.32}
.xy-lp{position:absolute;z-index:3;top:3px;width:24px;height:13px;margin-left:-12px;border-radius:3px 3px 9px 9px;background:linear-gradient(180deg,#2a2440,#0b0222);box-shadow:0 4px 9px 1px rgba(var(--c),.85),inset 0 -3px 0 rgba(var(--c),.95)}
.xy-lp.g{left:15%;--c:255,214,110}.xy-lp.c{left:50%;--c:110,215,255}.xy-lp.d{left:85%;--c:255,110,190}
.xy.joue .xy-pj{opacity:.85}.xy.joue .xy-pj.c{opacity:.6}.xy.joue .xy-sc::before{opacity:1}
.xy-sc.pop::before{animation:xy-sc-p .3s ease-out}
@keyframes xy-pj{to{transform:rotate(var(--z))}}
@keyframes xy-sc-b{from{opacity:.35}to{opacity:1}}
@keyframes xy-sc-p{0%{filter:brightness(1.9);transform:scale(1.08)}100%{filter:none;transform:none}}
.xy.calme .xy-pj,.xy.calme .xy-sc::after,.xy.calme .xy-sc.pop::before{animation:none}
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
@media(prefers-reduced-motion:reduce){.xy-m{display:none}.xy-btn.go,.xy-pj,.xy-sc::after,.xy-sc.pop::before{animation:none}}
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
    const part = partition(opt.notes, opt.tempo), timbre = timbreDe(opt.timbre);
    const permises = Math.max(0, Math.floor(opt.relectures === undefined || opt.relectures === null ? 2 : Number(opt.relectures) || 0));
    let lectures = 0, joue = null, attente = false, garde = 0, monte = true;
    let calme = false, mq = null;
    const majCalme = () => { calme = Boolean(mq && mq.matches); racine.classList.toggle("calme", calme); };

    const racine = document.createElement("div");
    racine.className = "xy t-" + timbre; racine.setAttribute("role", "group"); racine.setAttribute("aria-label", "Xylophone : écoutez l'air");
    // Ambiance de soirée : une scène sombre, trois projecteurs qui balaient, des lumières autour de l'instrument.
    const soiree = !(opt.ambiance === false || opt.ambiance === "non");
    let h = (soiree ? '<div class="xy-sc" aria-hidden="true"><b class="xy-lp g"></b><b class="xy-lp c"></b><b class="xy-lp d"></b><i class="xy-pj g"></i><i class="xy-pj c"></i><i class="xy-pj d"></i>' : "")
      + '<div class="xy-inst" aria-hidden="true"><div class="xy-pl">', tubes = "";
    for (let i = 0; i < LAMES; i++) {
      const haut = (100 - i * 38 / (LAMES - 1)).toFixed(1);
      // Chaque lame a son veinage et sa teinte : aucune planche de palissandre ne ressemble à sa voisine.
      h += '<span class="xy-l" style="--h:' + haut + ";--g:" + ((i * 5) % 7 - 3) + ";--b:" + (0.94 + ((i * 3) % 5) * 0.035).toFixed(3) + '"></span>';
      tubes += '<i style="--h:' + haut + '"></i>';
    }
    h += '</div><div class="xy-tb">' + tubes + "</div>";
    h += '<span class="xy-m"><i></i></span></div>' + (soiree ? "</div>" : "") + '<div class="xy-bar"><button type="button" class="xy-btn"></button><span class="xy-etat" role="status" aria-live="polite"></span></div>'
      + '<p class="xy-aide">Aucun son ? Montez le volume et désactivez le mode silencieux.</p>';
    racine.innerHTML = h;
    el.appendChild(racine);
    const inst = racine.querySelector(".xy-inst"), lames = Array.from(racine.querySelectorAll(".xy-l")), mail = racine.querySelector(".xy-m");
    const btn = racine.querySelector(".xy-btn"), etat = racine.querySelector(".xy-etat"), scene = racine.querySelector(".xy-sc");
    try { mq = matchMedia("(prefers-reduced-motion: reduce)"); mq.addEventListener("change", majCalme); } catch (e) {}
    majCalme();

    const restantes = () => Math.max(0, permises - Math.max(0, lectures - 1));
    function affiche() {
      const r = restantes();
      btn.classList.toggle("go", attente);
      racine.classList.toggle("joue", Boolean(joue));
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
      while (J.il < K.length && K[J.il].t <= t) { if (K[J.il].t > t - 0.25) { relance(lames[K[J.il].l], "on"); if (scene) relance(scene, "pop"); } J.il++; }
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
      const J = joue = { t0, bus, src: tracer(ctx, bus, part, t0, timbre), garde: tem, iv: 0, il: 0, raf: 0 };
      tem.onended = () => {
        if (joue !== J) return;
        joue = null; cancelAnimationFrame(J.raf); setTimeout(() => { try { bus.disconnect(); } catch (e) {} }, 9000); // la dernière lame finit de sonner (un vibraphone tient longtemps)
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

  /* ---------- Le tableau de fin ---------- */
  const CSS_FIN = `
.xy-fin{container-type:inline-size;display:flex;flex-direction:column;align-items:center;gap:12px;margin:10px 0 0;padding:18px 12px 16px;background:radial-gradient(120% 90% at 50% 0,#3a1a8c,#26076D 62%);border:2.5px solid var(--line,#26076D);border-radius:16px;box-shadow:4px 4px 0 var(--shadow,#26076D);color:#FFFBF2;text-align:center;font-family:var(--display,"Bricolage Grotesque","Trebuchet MS",system-ui,sans-serif);animation:xy-fin-in .35s ease-out both}
.xy-fin-logo{position:relative;width:min(62cqw,250px);aspect-ratio:1;border-radius:50%;background:#FFFBF2;flex:none;box-shadow:0 0 0 5px rgba(235,213,107,.28),0 10px 22px rgba(0,0,0,.35);animation:xy-fin-pop .5s cubic-bezier(.3,1.5,.5,1) both}
.xy-fin-logo img{position:absolute;inset:1.5%;width:97%;height:97%;object-fit:contain;animation:xy-fin-tourne 6s ease-in-out infinite alternate}
.xy-fin-note{position:absolute;left:50%;top:50%;width:48%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:#26076D;border:4px solid #EBD56B;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#EBD56B;font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.xy-fin-note b{font-size:clamp(1.3rem,11.5cqw,3rem)}
.xy-fin-note small{font-size:clamp(.65rem,4cqw,1.05rem);color:#FFFBF2;align-self:flex-end;margin:0 0 24% 2px}
.xy-fin-airs{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;max-width:340px;margin:0;padding:0;list-style:none}
.xy-fin-airs li{width:18px;height:18px;border-radius:50%;border:2.5px solid #EBD56B;box-sizing:border-box;background:transparent;animation:xy-fin-pop .35s cubic-bezier(.3,1.5,.5,1) both;animation-delay:calc(.35s + var(--i)*.06s)}
.xy-fin-airs li.demi{background:linear-gradient(90deg,#EBD56B 50%,transparent 50%)}
.xy-fin-airs li.plein{background:#EBD56B}
.xy-fin-ch{display:flex;width:100%;max-width:340px;background:#FFFBF2;color:#26076D;border:3px solid #26076D;border-radius:16px;box-sizing:border-box}
.xy-fin-ch span{flex:1;min-width:0;padding:8px 4px;display:flex;flex-direction:column;gap:2px}
.xy-fin-ch span+span{border-left:1.5px solid rgba(38,7,109,.18)}
.xy-fin-ch b{font-size:clamp(.95rem,5.6cqw,1.25rem);font-weight:800;line-height:1.1;white-space:nowrap}
.xy-fin-ch small{font-size:clamp(.58rem,3.3cqw,.7rem);line-height:1.15;opacity:.75;overflow-wrap:anywhere}
.xy-fin-phrase{margin:0;max-width:340px;font-size:.86rem;line-height:1.3;color:#EBD56B;font-weight:700}
.xy-fin .xy-btn{background:#EBD56B;color:#26076D;border-color:#EBD56B;box-shadow:3px 3px 0 rgba(0,0,0,.35)}
.xy-fin .xy-btn:focus-visible{outline-color:#FFFBF2}
@keyframes xy-fin-in{from{opacity:0}}@keyframes xy-fin-pop{from{transform:scale(.6);opacity:0}}@keyframes xy-fin-tourne{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}
@media(prefers-reduced-motion:reduce){.xy-fin,.xy-fin-logo,.xy-fin-logo img,.xy-fin-airs li{animation:none}}
`;
  function bilan(el, opt) {
    opt = opt || {};
    if (!el) return { fermer() {} };
    styles();
    if (!document.getElementById("xy-fin-css")) { const st = document.createElement("style"); st.id = "xy-fin-css"; st.textContent = CSS_FIN; document.head.appendChild(st); }
    const mk = (t, c, txt) => { const x = document.createElement(t); if (c) x.className = c; if (txt !== undefined) x.textContent = txt; return x; };
    const max = Math.max(0, Math.round(Number(opt.max) || 0)), score = Math.min(max || Infinity, Math.max(0, Math.round(Number(opt.score) || 0)));
    const d = mk("div", "xy-fin"); d.setAttribute("role", "status");
    d.setAttribute("aria-label", "Blind test terminé : " + score + (max ? " sur " + max : "") + " points");
    const logo = mk("div", "xy-fin-logo"), img = document.createElement("img"), rond = mk("div", "xy-fin-note"), nb = mk("b", "", "0");
    img.alt = ""; img.src = opt.logo || "img/logo-p-verre.png"; img.onerror = () => img.remove();
    rond.append(nb); if (max) rond.append(mk("small", "", "/" + max)); logo.append(img, rond); d.append(logo);
    const airs = Array.isArray(opt.airs) ? opt.airs.slice(0, 40).map(Number).filter(Number.isFinite) : [];
    if (airs.length) {
      const haut = Math.max.apply(null, airs.concat(1)), ul = mk("ul", "xy-fin-airs"); ul.setAttribute("aria-hidden", "true");
      airs.forEach((p, i) => { const li = mk("li", p >= haut ? "plein" : p > 0 ? "demi" : ""); li.style.setProperty("--i", i); ul.append(li); });
      d.append(ul);
    }
    const L = (Array.isArray(opt.chiffres) ? opt.chiffres : []).filter(c => Array.isArray(c) && c.length === 2).slice(0, 4);
    if (L.length) { const r = mk("div", "xy-fin-ch"); L.forEach(c => { const x = mk("span"); x.append(mk("b", "", String(c[0])), mk("small", "", String(c[1]))); r.append(x); }); d.append(r); }
    if (opt.phrase) d.append(mk("p", "xy-fin-phrase", String(opt.phrase)));
    let fait = false, raf = 0;
    const fermer = () => { if (fait) return; fait = true; cancelAnimationFrame(raf); d.remove(); };
    if (typeof opt.onSuite === "function") { const b = mk("button", "xy-btn", "Continuer"); b.type = "button"; b.addEventListener("click", () => { fermer(); try { opt.onSuite(); } catch (e) {} }); d.append(b); }
    el.appendChild(d);
    // Le score se compte de 0 à sa valeur, en moins d'une seconde ; posé d'un coup en mouvement réduit.
    let calme = false; try { calme = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    if (calme || !score) nb.textContent = String(score);
    else { const t0 = performance.now(), pas = t => { const u = Math.min(1, (t - t0 - 350) / 800); nb.textContent = String(Math.round(score * (u < 0 ? 0 : 1 - Math.pow(1 - u, 3)))); if (u < 1 && !fait) raf = requestAnimationFrame(pas); }; raf = requestAnimationFrame(pas); }
    try { if (typeof window.PharmacoVibre === "function") window.PharmacoVibre("fin"); } catch (e) {}
    return { fermer };
  }

  window.PharmacoXylophone = { monter, eveil, bilan, etendue: [GRAVE, AIGU], timbres: Object.keys(TIMBRES), _partition: partition, _tracer: tracer, _chaine: chaine };
})();
