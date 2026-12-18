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
     x.reveler(ok, titre, sous)   verdict sur la scène : un panneau lumineux descend avec le titre (et la ligne « sous »
                   au-dessus), confettis et arpège si ok, scène éteinte et deux notes graves sinon. Simple affichage :
                   le titre et le verdict viennent de l'appelant (du serveur), ce fichier ne connaît aucun air.
     window.PharmacoXylophone.meeple(couleur, bord, coiffe)   dessin SVG d'un meeple de bois (chaîne).
     window.PharmacoXylophone.bilan(element, { score, max, airs, haut, chiffres, phrase, logo, onSuite })
                   affiche le tableau de fin, sur le modèle du tableau final des jeux d'adresse : le score au cœur
                   de la fleur du logo de l'unité, une pastille par air, des chiffres et une phrase. Rend { fermer() }.
                     score, max   points gagnés et points possibles (le score se compte de 0 à sa valeur) ;
                     airs         facultatif : points de chaque air, dans l'ordre, par exemple [2, 1, 0, 2] ; une
                                  pastille pleine, à demi ou vide par air selon sa part du meilleur palier ;
                     haut         facultatif : points d'une pastille pleine (sinon le meilleur air de la série) ;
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
     timbre      "xylophone" (par défaut), "marimba", "vibraphone", "celesta", "glockenspiel" ou "harpe" ; un nom
                 inconnu vaut "xylophone". Les notes sont jouées à la hauteur écrite, sans transposition : écrire un
                 glockenspiel ou un célesta dans l'aigu (72 à 108), un marimba plutôt dans le grave et le médium (48 à 84),
                 une harpe du grave au médium aigu (48 à 91). La liste est dans window.PharmacoXylophone.timbres. Le dessin
                 suit : bois clair, bois sombre, métal ; pour la harpe, des cordes pincées sur leur cadre (demande du
                 pharmacien, 17 décembre).
     tempo       battements par minute (un battement = un temps), de 30 à 300 ; 100 par défaut.
     relectures  nombre de réécoutes permises après la première lecture ; 2 par défaut, 0 pour aucune.
     duree       facultatif, en secondes (120 au plus) : l'air est repris en boucle, après une respiration calée sur le
                 temps, puis fondu et coupé à cette durée. Sans elle, l'air est joué une fois.
     decor       "concert" (par défaut), "meeples" (le bal des meeples : six danseurs derrière l'instrument, un public
                 devant, qui bougent en rythme) ou "disco". Demande du pharmacien, 12 décembre.
     danseurs    facultatif : six dessins SVG au plus (chaînes), fournis par l'appelant, à la place des meeples de bois ;
                 sur le site, les meeples des joueurs. Insérés tels quels : ne passer que des dessins de la page.
     onDebut     appelée au départ de chaque lecture : onDebut({ lecture }).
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
   les tubes résonateurs dessous, une mailloche dont la tête suit l'instrument (dure pour le xylophone, laine pour le
   marimba, cordelette pour le vibraphone, laiton pour le glockenspiel et le célesta) ; le bras prend son élan, frappe
   à l'instant du son, rebondit, le manche plie et la lame vibre. Chaque note frappe la lame qui correspond à sa
   place dans l'ambitus de l'air (grave à gauche, aigu à droite), si bien que le geste reste fidèle au contour de la
   mélodie sans donner ni la hauteur exacte ni les intervalles : avec plus de huit hauteurs, des notes voisines
   partagent une lame. Rien ne reste affiché après la frappe. Mouvement réduit : la lame s'éclaire, sans mailloche
   ni déplacement. Harpe : une harpe de face au milieu de la scène (colonne, console en S, caisse en diagonale), huit
   cordes tendues entre la console et la table d'harmonie, la plus longue à gauche ; pas de mailloche, la corde pincée s'éclaire et vibre (floue, puis de moins en moins) ; mouvement réduit : elle
   s'éclaire seulement. */
(() => {
  if (typeof window === "undefined" || window.PharmacoXylophone) return;
  const COUL = ["255,214,110", "110,215,255", "255,110,190", "255,150,90"], NB_EQ = 16;
  // Le meeple : une silhouette de pion en bois, ombrée pour le relief. Six danseurs derrière l'instrument, un public devant.
  const MEEPLE = "M50 4c-9 0-16 7-16 16 0 5 2 9 5 12C24 36 6 44 6 54c0 6 6 8 12 6l14-5c-3 12-10 24-16 34-2 4 0 7 4 7h18c3 0 5-2 6-5l6-14 6 14c1 3 3 5 6 5h18c4 0 6-3 4-7-6-10-13-22-16-34l14 5c6 2 12 0 12-6 0-10-18-18-33-22 3-3 5-7 5-12 0-9-7-16-16-16z";
  const TEINTES = ["#e0483c", "#3f86e8", "#f2c230", "#37ad66", "#f08a2e", "#a35be0"];
  // meeple(couleur, bord, coiffe) : le pion a son épaisseur (une tranche sombre décalée), son ombrage et un reflet ;
  // coiffe : du SVG posé sur la tête (centre 50, 20), facultatif.
  const meeple = (c, bord, coiffe) => '<svg viewBox="0 0 100 98"><g transform="translate(5 4)"><path d="' + MEEPLE + '" fill="' + c + '"/><path d="' + MEEPLE + '" fill="rgba(0,0,0,.5)"/></g><path d="' + MEEPLE + '" fill="' + c + '" stroke="' + (bord || "rgba(0,0,0,.6)") + '" stroke-width="2.5"/><path d="' + MEEPLE + '" fill="url(#xy-mg)"/>' + (coiffe || "") + '<path d="M39 13c3-4 8-6 13-5" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="4" stroke-linecap="round" opacity="' + (coiffe ? 0 : 1) + '"/></svg>';
  const DEGRADE = '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="xy-mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient></defs></svg>';
  const DECORS = ["concert", "meeples", "disco"];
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
  // Les six instruments. modes : [rapport à la fondamentale, niveau, extinction relative] ; tau : extinction de la
  // fondamentale au do 4 (523 Hz), en secondes, et son plafond ; tube : niveau et tenue du résonateur ; clic : niveau
  // de la mailloche, hauteur du filtre (multiple de la fondamentale, plancher, plafond) ; choc : coup sourd sur le bâti ;
  // moteur : battement lent du vibraphone. Rapports des modes : lame de xylophone accordée à la douzième (3), de
  // marimba et de vibraphone à la double octave (4) ; barres d'acier libres du glockenspiel et du célesta : 2,76, 5,40
  // et 8,93, les modes d'une barre aux bouts libres. Harpe : corde pincée, partiels harmoniques (2, 3, 4…) à peine
  // étirés vers l'aigu (raideur de la corde), qui s'éteignent d'autant plus vite qu'ils sont hauts ; pas de tube ni
  // de choc, le « clic » est le pincement du doigt, doux et sourd.
  const TIMBRES = {
    xylophone:    { modes: [[1, 1, 1], [3, 0.36, 0.3], [6.27, 0.13, 0.12], [9.9, 0.05, 0.06]], tau: 0.19, max: 0.45, tube: [0.2, 1.5], clic: [0.34, 3.5, 1500, 6500], choc: 0.16, gain: 0.4 },
    marimba:      { modes: [[1, 1, 1], [4, 0.2, 0.25], [9.2, 0.05, 0.1]], tau: 0.34, max: 0.95, tube: [0.4, 1.5], clic: [0.14, 2, 700, 2600], choc: 0.2, gain: 0.4 },
    vibraphone:   { modes: [[1, 1, 1], [4, 0.16, 0.4], [10, 0.05, 0.15]], tau: 1.1, max: 2.4, tube: [0.35, 1.1], clic: [0.1, 3, 1200, 4000], choc: 0, gain: 0.3, moteur: [5.2, 0.24] },
    celesta:      { modes: [[1, 1, 1], [2.76, 0.16, 0.45], [5.4, 0.06, 0.2]], tau: 0.5, max: 1.2, tube: [0.3, 1.2], clic: [0.07, 2.5, 1000, 3500], choc: 0.05, gain: 0.38 },
    glockenspiel: { modes: [[1, 1, 1], [2.76, 0.42, 0.6], [5.4, 0.2, 0.35], [8.93, 0.08, 0.2]], tau: 0.9, max: 2, tube: [0, 1], clic: [0.3, 5, 3000, 9000], choc: 0, gain: 0.3 },
    harpe:        { modes: [[1, 1, 1], [2.002, 0.5, 0.6], [3.005, 0.26, 0.4], [4.01, 0.14, 0.28], [5.02, 0.07, 0.2], [6.03, 0.04, 0.14]], tau: 0.75, max: 2.4, tube: [0, 1], clic: [0.12, 3, 900, 4000], choc: 0, gain: 0.32 },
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

  // Deux signaux brefs pour le verdict : un arpège montant de glockenspiel, ou deux notes graves de marimba.
  function jingle(ok) {
    const c = ctx; if (!c || c.state !== "running" || !sortie) return;
    const t = c.currentTime + 0.04;
    (ok ? [[72, 0], [76, 0.09], [79, 0.18], [84, 0.27], [88, 0.42]] : [[55, 0], [49, 0.24]]).forEach((n, i) => frappe(c, sortie, n[0], t + n[1], i, ok ? TIMBRES.glockenspiel : TIMBRES.marimba, ok ? 0.9 : 1.2));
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
  // plus longs sous les lames graves ; une mailloche qui prend son élan, frappe, rebondit, et dont l'ombre se resserre à la frappe.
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
.xy-l.on{animation:xy-f .4s ease-in-out}
.xy.t-marimba .xy-l.on{animation-duration:.52s}
.xy.t-vibraphone .xy-l.on,.xy.t-glockenspiel .xy-l.on,.xy.t-celesta .xy-l.on{animation-duration:.78s}
@keyframes xy-f{0%{transform:translateY(5px);filter:brightness(1.75) saturate(1.2);box-shadow:0 2px 0 #5a2a11,0 3px 0 #2b1207,0 5px 4px rgba(38,7,109,.45),0 0 16px 5px rgba(255,214,110,.95),inset 0 1.5px 0 rgba(255,240,214,.75)}14%{transform:translateY(-1.6px)}28%{transform:translateY(1.1px)}42%{transform:translateY(-.7px)}56%{transform:translateY(.4px)}70%{transform:translateY(-.2px)}100%{transform:none}}
.xy-tb{position:absolute;left:12px;right:12px;top:96px;display:flex;align-items:flex-start;gap:clamp(3px,1.6cqw,8px);padding:0 6px}
.xy-tb i{flex:1 1 0;min-width:0;display:flex;justify-content:center}
.xy-tb i::before{content:"";width:68%;height:calc(var(--h)*.27px);border-radius:1px 1px 45% 45%/1px 1px 7px 7px;border:1px solid #3a3d52;border-top:0;background:linear-gradient(90deg,#5d6273,#c9cfdb 22%,#fff 38%,#b5bbc9 60%,#6a6f80 86%,#4d5162);box-shadow:inset 0 5px 5px -2px rgba(38,7,109,.55)}
/* La mailloche (demande du pharmacien, 13 décembre : plus réaliste). Le bras pivote au poignet, en haut à droite :
   élan vers le haut, descente qui accélère, contact à 23 % du geste (69 ms, l'instant du son), rebond, petite retombée,
   retour en garde. Le manche plie (il traîne à la descente, fouette au contact), la tête suit sa pointe ; l'ombre de la
   tête se resserre et fonce sur la lame à l'approche. Transformations et opacité seulement. */
.xy-m{position:absolute;left:0;top:0;z-index:3;width:0;height:0;pointer-events:none;transform:translate(var(--x,40px),var(--y,40px));transition:transform .085s cubic-bezier(.3,.6,.4,1);--tete:15px;--long:50px}
.xy-m b{position:absolute;left:-11px;top:-4px;width:22px;height:8px;border-radius:50%;background:radial-gradient(closest-side,rgba(20,4,60,.62),rgba(20,4,60,0));transform:translate(-2px,2px) scale(1.7);opacity:.3}
.xy-m i{position:absolute;left:calc(var(--long)*.588);top:calc(var(--long)*-.809 - var(--tete)/2);width:0;height:0;transform:translateY(-14px) rotate(40deg)}
.xy-m s{position:absolute;left:-2.5px;top:0;width:5px;height:var(--long);border-radius:3px;transform-origin:50% 0;
background:repeating-linear-gradient(180deg,rgba(90,58,20,0) 0 14px,rgba(90,58,20,.5) 14px 15.5px,rgba(90,58,20,0) 15.5px 17px),linear-gradient(90deg,#f6e2b8,#ddb87e 45%,#a07a45);box-shadow:1px 0 1px rgba(38,7,109,.35)}
.xy-m em{position:absolute;left:calc(var(--tete)/-2);top:calc(var(--long) - var(--tete)/2);width:var(--tete);height:var(--tete);border-radius:50%;
background:radial-gradient(circle at 33% 27%,#fff6ea 0 9%,#ffb48a 15%,#e8562a 46%,#a3300f 78%,#5e1806);box-shadow:inset -2px -3px 3px rgba(60,10,0,.5),0 1px 2px rgba(38,7,109,.45)}
.xy-m.on i{animation:xy-bras .3s}
.xy-m.on s{animation:xy-manche .3s}
.xy-m.on em{animation:xy-tete .3s}
.xy-m.on b{animation:xy-ombre .3s}
@keyframes xy-bras{0%{transform:translateY(-14px) rotate(40deg);animation-timing-function:cubic-bezier(.3,.6,.5,1)}9%{transform:translateY(-19px) rotate(44deg);animation-timing-function:cubic-bezier(.6,0,1,.6)}23%{transform:translateY(0) rotate(36deg);animation-timing-function:cubic-bezier(.2,.7,.4,1)}34%{transform:translateY(-7px) rotate(39deg);animation-timing-function:ease-in-out}44%{transform:translateY(-2px) rotate(38deg);animation-timing-function:ease-in-out}100%{transform:translateY(-14px) rotate(40deg)}}
@keyframes xy-manche{0%,9%{transform:none}19%{transform:skewX(-7deg)}27%{transform:skewX(6deg)}35%{transform:skewX(-2.5deg)}46%{transform:skewX(1deg)}60%,100%{transform:none}}
@keyframes xy-tete{0%,9%{transform:none}19%{transform:translateX(-6px)}27%{transform:translateX(5px)}35%{transform:translateX(-2px)}46%{transform:translateX(1px)}60%,100%{transform:none}}
@keyframes xy-ombre{0%{transform:translate(-2px,2px) scale(1.7);opacity:.3}9%{transform:translate(-3px,3px) scale(1.95);opacity:.22}23%{transform:none;opacity:.85}34%{transform:translate(-1px,1px) scale(1.35);opacity:.5}44%{transform:translate(0,0) scale(1.1);opacity:.68}100%{transform:translate(-2px,2px) scale(1.7);opacity:.3}}
/* Une tête par instrument : dure et lustrée pour le xylophone, laine mate pour le marimba, cordelette pour le
   vibraphone, petite tête de laiton pour le glockenspiel et le célesta, sur un manche plus fin et plus raide. */
.xy.t-marimba .xy-m{--tete:21px}
.xy.t-marimba .xy-m em{background:repeating-linear-gradient(35deg,rgba(255,255,255,.12) 0 1px,rgba(255,255,255,0) 1px 2.6px),repeating-linear-gradient(-35deg,rgba(0,0,0,.16) 0 1px,rgba(0,0,0,0) 1px 2.6px),radial-gradient(circle at 36% 32%,#a594ea,#5a44b8 45%,#33217a 80%,#1d1050);box-shadow:inset -3px -4px 5px rgba(10,0,40,.45),0 1px 2px rgba(38,7,109,.4)}
.xy.t-vibraphone .xy-m{--tete:19px}
.xy.t-vibraphone .xy-m em{background:repeating-linear-gradient(0deg,rgba(0,0,0,.2) 0 1px,rgba(0,0,0,0) 1px 2.2px),radial-gradient(circle at 36% 32%,#ffa9b9,#d23a5a 45%,#8e1b36 80%,#560a1e);box-shadow:inset -3px -4px 5px rgba(50,0,15,.45),0 1px 2px rgba(38,7,109,.4)}
.xy.t-glockenspiel .xy-m,.xy.t-celesta .xy-m{--tete:12px;--long:46px}
.xy.t-glockenspiel .xy-m em,.xy.t-celesta .xy-m em{background:radial-gradient(circle at 33% 27%,#fffdf0 0 10%,#f6dc7e 24%,#c79f32 62%,#7a5c12);box-shadow:inset -1.5px -2px 2px rgba(60,40,0,.5),0 1px 2px rgba(38,7,109,.45)}
.xy.t-glockenspiel .xy-m s,.xy.t-celesta .xy-m s{left:-2px;width:4px;background:linear-gradient(90deg,#e9cfa2,#b98d55 50%,#7d5a2c)}
.xy.t-glockenspiel .xy-m.on s,.xy.t-celesta .xy-m.on s{animation-name:xy-manche-r}
.xy.t-glockenspiel .xy-m.on em,.xy.t-celesta .xy-m.on em{animation-name:xy-tete-r}
@keyframes xy-manche-r{0%,9%{transform:none}19%{transform:skewX(-2.5deg)}27%{transform:skewX(2deg)}38%,100%{transform:none}}
@keyframes xy-tete-r{0%,9%{transform:none}19%{transform:translateX(-2px)}27%{transform:translateX(1.6px)}38%,100%{transform:none}}
.xy.t-marimba .xy-l{background:linear-gradient(90deg,rgba(255,226,200,.34),rgba(255,226,200,0) 24%,rgba(20,4,0,0) 70%,rgba(20,4,0,.34)),repeating-linear-gradient(calc(88deg + var(--g)*1deg),rgba(30,8,2,0) 0 3px,rgba(30,8,2,.24) 3px 4px,rgba(30,8,2,0) 4px 9px,rgba(30,8,2,.13) 9px 10px),linear-gradient(180deg,#9c5a35,#7b3d20 45%,#5e2a14);box-shadow:0 7px 0 #3d1a0b,0 8px 0 #1c0a04,0 15px 9px rgba(38,7,109,.38),inset 0 1.5px 0 rgba(255,226,200,.6),inset 0 -2px 0 rgba(20,4,0,.4)}
.xy.t-vibraphone .xy-l,.xy.t-glockenspiel .xy-l,.xy.t-celesta .xy-l{border-color:#3a3d52;background:linear-gradient(90deg,rgba(255,255,255,.75),rgba(255,255,255,0) 26%,rgba(20,20,50,0) 68%,rgba(20,20,50,.3)),repeating-linear-gradient(90deg,rgba(255,255,255,0) 0 2px,rgba(255,255,255,.16) 2px 3px),linear-gradient(180deg,var(--m1),var(--m2) 50%,var(--m3));box-shadow:0 var(--ep) 0 var(--m4),0 calc(var(--ep) + 1px) 0 #2a2c3d,0 calc(var(--ep) + 8px) 9px rgba(38,7,109,.38),inset 0 1.5px 0 rgba(255,255,255,.9),inset 0 -2px 0 rgba(20,20,50,.3)}
.xy.t-vibraphone{--m1:#eef1f6;--m2:#c3c9d6;--m3:#99a0b1;--m4:#6d7386;--ep:5px}
.xy.t-glockenspiel{--m1:#f4f7fb;--m2:#cfd6e2;--m3:#a4adbf;--m4:#757d92;--ep:4px}
.xy.t-celesta{--m1:#fbeebf;--m2:#e6c873;--m3:#c09a3f;--m4:#8a6a22;--ep:4px}
.xy.t-glockenspiel .xy-tb,.xy.t-celesta .xy-tb{display:none}
.xy.t-glockenspiel .xy-pl,.xy.t-celesta .xy-pl{top:20px}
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
.xy{--u:1}
.xy-inst{height:calc(128px*var(--u))}
.xy-pl{top:calc(6px*var(--u));height:calc(92px*var(--u))}
.xy-tb{top:calc(96px*var(--u))}
.xy-tb i::before{height:calc(var(--h)*.27px*var(--u))}
.xy-sc{padding-top:60px}
.xy-fr{position:absolute;z-index:4;left:0;right:0;top:0;height:24px;background:linear-gradient(180deg,#4d0719 0 4px,rgba(0,0,0,0) 4px),radial-gradient(ellipse 23px 24px at 50% 0,#c9245a 0,#93133a 55%,#5c0a22 97%,rgba(0,0,0,0) 100%) 50% 0/46px 24px repeat-x;filter:drop-shadow(0 3px 3px rgba(0,0,0,.6))}
.xy-lp{top:20px}.xy-pj{top:22px;filter:hue-rotate(var(--hu,0deg));transition:opacity .5s,filter .5s}
.xy-lp.on{animation:xy-lp .24s ease-out}
@keyframes xy-lp{0%{filter:brightness(2.4);box-shadow:0 6px 24px 9px rgba(var(--c),1),inset 0 -3px 0 #fff}100%{filter:none}}
.xy-gu{position:absolute;z-index:3;left:5%;right:5%;top:42px;display:flex;justify-content:space-between;pointer-events:none}
.xy-gu i{width:8px;height:8px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,rgb(var(--c)) 55%);opacity:.3;transform:translateY(var(--y));transition:opacity .3s,box-shadow .3s}
.xy-gu i.on{opacity:1;box-shadow:0 0 10px 3px rgba(var(--c),.9);transition:none}
.xy-eq{position:absolute;z-index:0;left:7%;right:7%;bottom:calc(54px*var(--u));height:min(44%,240px);display:flex;align-items:flex-end;gap:3px;pointer-events:none;opacity:.6}
.xy-eq i{flex:1 1 0;height:100%;border-radius:3px 3px 0 0;transform:scaleY(.04);transform-origin:50% 100%;background:linear-gradient(180deg,#ff6ebe,#ecd567 45%,#6ed7ff)}
.xy-sol{position:absolute;z-index:-1;left:-45%;right:-45%;bottom:0;height:calc(72px*var(--u));transform:perspective(240px) rotateX(60deg);transform-origin:50% 100%;background:linear-gradient(180deg,rgba(9,1,32,.95),rgba(9,1,32,.1) 75%),repeating-linear-gradient(90deg,#5a34a0 0 5.2%,#2a1058 5.2% 5.6%)}
.xy-fx{position:absolute;inset:0;z-index:4;pointer-events:none}
.xy-fx b{position:absolute;left:0;top:0;width:6px;height:6px;margin:-3px;border-radius:50%;background:rgb(var(--c));box-shadow:0 0 6px 2px rgba(var(--c),.8);transform:translate(var(--x),var(--y));animation:xy-et .56s cubic-bezier(.2,.7,.3,1) forwards}
@keyframes xy-et{to{transform:translate(calc(var(--x) + var(--dx)),calc(var(--y) + var(--dy))) scale(.2);opacity:0}}
.xy-fx em{position:absolute;left:-7px;top:-12px;font:800 calc(19px*var(--u))/1 var(--display,system-ui);font-style:normal;color:rgb(var(--c));text-shadow:0 0 8px rgba(var(--c),.9);transform:translate(var(--x),var(--y));animation:xy-nt 1.3s ease-out forwards}
@keyframes xy-nt{to{transform:translate(calc(var(--x) + var(--dx)),calc(var(--y) - 95px*var(--u))) rotate(var(--r));opacity:0}}
.xy-fx u{position:absolute;left:-16px;top:-7px;width:32px;height:14px;box-sizing:border-box;border-radius:50%;border:2px solid rgba(255,230,160,.95);transform:translate(var(--x),var(--y)) scale(.4);animation:xy-on .5s ease-out forwards}
@keyframes xy-on{to{transform:translate(var(--x),var(--y)) scale(2.3);opacity:0}}
.xy-inst.bat{animation:xy-bat .2s ease-out}
@keyframes xy-bat{0%{transform:translateY(2px) scale(1.014)}100%{transform:none}}
.xy.calme .xy-fx,.xy.calme .xy-eq{display:none}.xy.calme .xy-inst.bat,.xy.calme .xy-lp.on{animation:none}
@media(prefers-reduced-motion:reduce){.xy-fx,.xy-eq{display:none}.xy-inst.bat,.xy-lp.on{animation:none}}
.xy-sc{--pb:12px;padding-bottom:var(--pb);box-shadow:inset 0 0 34px rgba(0,0,0,.6)}
.xy-fr{z-index:6}
.xy-eq{bottom:calc(54px*var(--u) + var(--pb) - 12px);gap:4px;filter:blur(.6px)}
.xy-eq i{border-radius:5px 5px 0 0}
.xy-sol{height:calc(72px*var(--u) + var(--pb) - 12px)}
.xy-sol::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 40% 70% at 50% 70%,rgba(255,236,190,.4),rgba(255,236,190,0))}
.xy-mp{position:absolute;z-index:0;left:4%;right:4%;bottom:calc(98px*var(--u) + var(--pb));display:flex;justify-content:space-around;align-items:flex-end;pointer-events:none}
.xy-mp .mp{position:relative;width:min(calc(50px*var(--u)),16%);transform:translateY(calc(var(--up)*-1px*var(--u))) scale(var(--s))}
.xy-mp .mp::after{content:"";position:absolute;z-index:-1;left:6%;right:6%;bottom:-5%;height:11%;border-radius:50%;background:rgba(0,0,0,.55);filter:blur(1.5px)}
.xy-mp .hp,.xy-mp .st{display:block;transform-origin:50% 100%}
.xy-mp svg,.xy-pu svg{display:block;width:100%;height:auto;overflow:visible}
.xy-mp svg{transform-origin:50% 100%;transform:rotate(var(--r,0deg));transition:transform .17s cubic-bezier(.3,1.7,.5,1);filter:drop-shadow(0 0 5px rgba(255,255,255,.28))}
.xy-mp .hp.on{animation:xy-hop .27s cubic-bezier(.3,.6,.4,1)}
@keyframes xy-hop{0%{transform:scale(1.09,.89)}42%{transform:translateY(-17%) scale(.95,1.06)}100%{transform:none}}
.xy-mp .st.on{animation:xy-saut .36s cubic-bezier(.3,.6,.4,1)}
@keyframes xy-saut{0%{transform:scale(1.12,.85)}42%{transform:translateY(-40%) scale(.93,1.09)}100%{transform:none}}
.xy-pu{position:absolute;z-index:5;left:-4%;right:-4%;bottom:-16px;display:none;justify-content:space-between;align-items:flex-end;pointer-events:none}
.xy-pu i{width:15%;margin:0 -1.5%;transform:translateY(var(--y,0px)) scale(var(--s));transform-origin:50% 100%;transition:transform .15s cubic-bezier(.3,1.6,.5,1)}
.xy.grand .xy-pu{display:flex}
.xy.grand.d-meeples .xy-sc,.xy.grand.d-disco .xy-sc{--pb:52px}
.xy-bf{position:absolute;z-index:4;left:50%;top:24px;width:calc(40px*var(--u));height:calc(40px*var(--u));margin-left:calc(-20px*var(--u));border-radius:50%;background:radial-gradient(circle at 31% 27%,rgba(255,255,255,.95),rgba(255,255,255,0) 24%),radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 52%,rgba(10,0,40,.6) 72%),repeating-linear-gradient(0deg,rgba(20,10,60,.5) 0 1px,rgba(0,0,0,0) 1px 12.5%),repeating-linear-gradient(90deg,rgba(20,10,60,.5) 0 1px,rgba(0,0,0,0) 1px 12.5%),linear-gradient(135deg,#f6f8fc,#aab3c8 45%,#59607a);background-size:auto,auto,auto,25% 100%,auto;box-shadow:0 0 18px 4px rgba(200,225,255,.5);animation:xy-bf 1.1s linear infinite}
.xy-bf::before{content:"";position:absolute;left:50%;bottom:100%;width:2px;height:26px;margin-left:-1px;background:#9aa3b8}
@keyframes xy-bf{to{background-position:0 0,0 0,0 0,25% 0,0 0}}
.xy-sp{position:absolute;z-index:2;top:0;bottom:0;left:0;width:200%;pointer-events:none;mix-blend-mode:screen;opacity:.75;background:radial-gradient(circle at 8% 22%,#fff 0 3px,rgba(255,255,255,0) 7px),radial-gradient(circle at 21% 58%,#ffd0ee 0 4px,rgba(255,208,238,0) 8px),radial-gradient(circle at 34% 34%,#d0f1ff 0 3px,rgba(208,241,255,0) 7px),radial-gradient(circle at 47% 76%,#fff 0 3px,rgba(255,255,255,0) 7px),radial-gradient(circle at 59% 18%,#fff2b8 0 4px,rgba(255,242,184,0) 8px),radial-gradient(circle at 72% 49%,#fff 0 3px,rgba(255,255,255,0) 7px),radial-gradient(circle at 86% 30%,#ffd0ee 0 3px,rgba(255,208,238,0) 7px),radial-gradient(circle at 95% 66%,#d0f1ff 0 4px,rgba(208,241,255,0) 8px);background-size:50% 100%;animation:xy-sp 9s linear infinite}
@keyframes xy-sp{to{transform:translateX(-50%)}}
.xy.d-disco .xy-lp.c,.xy.d-disco .xy-gu{display:none}
.xy.d-disco .xy-sol{background:linear-gradient(180deg,rgba(9,1,32,.95),rgba(9,1,32,.05) 70%),repeating-conic-gradient(rgba(255,110,190,.85) 0 25%,rgba(110,215,255,.75) 0 50%) 0 0/8% 46%;filter:hue-rotate(var(--hf,0deg))}
.xy.d-meeples .xy-eq,.xy.d-disco .xy-eq{opacity:.32}
.xy.calme .xy-bf,.xy.calme .xy-sp,.xy.calme .xy-mp .hp.on,.xy.calme .xy-mp .st.on{animation:none}.xy.calme .xy-mp svg,.xy.calme .xy-pu i{transition:none}
@media(prefers-reduced-motion:reduce){.xy-bf,.xy-sp,.xy-mp .hp.on,.xy-mp .st.on{animation:none}}
/* Profondeur : rang du fond assombri et flou, brume, flaques de lumière au sol, vignette, glissement des plans. */
.xy-mp .mp:nth-child(even){filter:brightness(.68) saturate(.85) blur(.6px)}
.xy-mp .mp::after{left:-4%;right:-4%;bottom:-7%;height:14%;background:radial-gradient(closest-side,rgba(0,0,0,.75),rgba(0,0,0,0));filter:none}
.xy-sc .xy-inst::after{left:0;right:0;bottom:calc(-6px*var(--u));height:calc(30px*var(--u));background:radial-gradient(closest-side,rgba(2,0,18,.85),rgba(2,0,18,0))}
.xy-sol::after{background:radial-gradient(ellipse 13% 46% at 24% 60%,rgba(255,214,110,.55),rgba(255,214,110,0)),radial-gradient(ellipse 13% 46% at 50% 72%,rgba(110,215,255,.5),rgba(110,215,255,0)),radial-gradient(ellipse 13% 46% at 76% 60%,rgba(255,110,190,.55),rgba(255,110,190,0))}
.xy-br{position:absolute;z-index:0;left:0;right:0;bottom:calc(70px*var(--u) + var(--pb));height:34%;pointer-events:none;background:linear-gradient(180deg,rgba(150,120,255,0),rgba(160,130,255,.2) 62%,rgba(150,120,255,0))}
.xy-vg{position:absolute;z-index:5;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 70% at 50% 48%,rgba(2,0,16,0) 55%,rgba(2,0,16,.72));transition:background .5s}
.xy-pu{filter:blur(1.1px)}
.xy.joue .xy-mp{animation:xy-pa 6s ease-in-out infinite alternate}
.xy.joue .xy-pu{animation:xy-pb 6s ease-in-out infinite alternate}
@keyframes xy-pa{from{transform:translateX(-5px)}to{transform:translateX(5px)}}
@keyframes xy-pb{from{transform:translateX(11px)}to{transform:translateX(-11px)}}
/* Révélation : un panneau lumineux tombe des cintres, les projecteurs convergent, la salle réagit. */
.xy{--rc:255,236,170}.xy.gagne{--rc:130,255,180}.xy.perdu{--rc:255,130,115}
.xy-rv{position:absolute;z-index:6;left:50%;top:20px;width:min(88%,430px);margin-left:calc(min(88%,430px)/-2);pointer-events:none;perspective:600px}
.xy-rv>div{position:relative;margin-top:24px;padding:15px 14px 16px;text-align:center;border-radius:12px;border:3px solid #e9c95a;background:radial-gradient(circle,#fff3c4 0 2px,rgba(255,243,196,0) 3px) 0 3px/16px 6px repeat-x,radial-gradient(circle,#fff3c4 0 2px,rgba(255,243,196,0) 3px) 8px calc(100% - 3px)/16px 6px repeat-x,linear-gradient(180deg,#32127c,#12032f);box-shadow:0 0 0 2px #6e5413,inset 0 0 18px rgba(0,0,0,.7),0 16px 22px rgba(0,0,0,.65),0 0 34px 6px rgba(var(--rc),.6);transform-origin:50% -24px;animation:xy-rv .95s cubic-bezier(.3,1.3,.5,1) both,xy-rvb .5s steps(1,end) infinite}
.xy-rv>div::before,.xy-rv>div::after{content:"";position:absolute;top:-29px;width:2px;height:27px;background:linear-gradient(90deg,#fff,#8c84a8)}
.xy-rv>div::before{left:16%}.xy-rv>div::after{right:16%}
@keyframes xy-rv{0%{transform:translateY(-160%) rotateX(75deg)}55%{transform:translateY(0) rotateX(-16deg)}76%{transform:rotateX(8deg)}100%{transform:none}}
@keyframes xy-rvb{50%{background-position:8px 3px,0 calc(100% - 3px),0 0}}
.xy-rv small{display:block;font:600 .68rem/1.3 var(--mono,ui-monospace,monospace);letter-spacing:.08em;text-transform:uppercase;color:rgb(var(--rc))}
.xy-rv b{display:block;margin-top:3px;font:800 clamp(1.05rem,5.6cqw,1.65rem)/1.15 var(--display,system-ui);color:#FFFBF2;text-shadow:0 0 14px rgba(var(--rc),.95),0 2px 0 #000;text-wrap:balance}
.xy-pj{transition:opacity .5s,filter .5s,transform .6s}
.xy.gagne .xy-pj{animation:none;opacity:.62}.xy.gagne .xy-pj.g{transform:rotate(-20deg)}.xy.gagne .xy-pj.d{transform:rotate(20deg)}.xy.gagne .xy-pj.c{transform:none}
.xy.gagne .xy-mp .hp{animation:xy-hop .52s cubic-bezier(.3,.6,.4,1) infinite;animation-delay:calc(var(--i)*-.09s)}
.xy.gagne .xy-pu i{animation:xy-pub .42s ease-in-out infinite alternate;animation-delay:calc(var(--i)*-.13s)}
@keyframes xy-pub{to{transform:translateY(-11px) scale(var(--s))}}
.xy.perdu .xy-pj{animation-play-state:paused;opacity:.16}
.xy.perdu .xy-vg{background:radial-gradient(ellipse 60% 42% at 50% 24%,rgba(2,0,16,0) 45%,rgba(2,0,16,.66))}
.xy.perdu .xy-mp svg{transform:rotate(0deg) translateY(4%) scaleY(.9)}
.xy-cf{position:absolute;z-index:6;inset:0;overflow:hidden;pointer-events:none}
.xy-cf i{position:absolute;top:-14px;left:var(--l);width:var(--w);height:calc(var(--w)*1.6);background:rgb(var(--c));border-radius:1.5px;animation:xy-cf var(--d) cubic-bezier(.3,.2,.6,1) var(--t) both}
@keyframes xy-cf{from{transform:translate(0,0) rotate(0deg) rotateX(0deg)}to{transform:translate(var(--dx),var(--h)) rotate(var(--r)) rotateX(720deg)}}
.xy.calme .xy-mp,.xy.calme .xy-pu,.xy.calme .xy-rv>div,.xy.calme .xy-mp .hp,.xy.calme .xy-pu i{animation:none}
@media(prefers-reduced-motion:reduce){.xy-mp,.xy-pu,.xy-rv>div,.xy.gagne .xy-mp .hp,.xy.gagne .xy-pu i{animation:none!important}}
/* La harpe (demande du pharmacien, 17 décembre ; dessin revu le 18) : une vraie silhouette de harpe, de face, au milieu
   de la scène, dessinée d'un seul tenant (cadre.svg en data URI : colonne cannelée à couronne, console en S avec ses
   chevilles, caisse de résonance en diagonale du pied à l'épaule, socle) ; les huit lames deviennent huit cordes,
   tendues de la console à la table, de plus en plus courtes vers l'aigu. Cordes rouges et bleue comme les do et le fa
   d'une vraie harpe (simple repère, sans lien avec la note jouée). Ni tubes ni mailloche. Les mesures sont celles du
   dessin (136 sur 128), multipliées par --u. */
.xy.t-harpe .xy-pl{transform:none;display:block;top:0;left:calc(50% - 68px*var(--u));right:auto;width:calc(136px*var(--u));height:calc(128px*var(--u));padding:0;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 136 128' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='o' x1='0' x2='1'%3E%3Cstop offset='0' stop-color='%237a4a18'/%3E%3Cstop offset='.35' stop-color='%23fbe6ad'/%3E%3Cstop offset='.6' stop-color='%23d9a24e'/%3E%3Cstop offset='1' stop-color='%236e3f12'/%3E%3C/linearGradient%3E%3ClinearGradient id='n' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='%23fdeebe'/%3E%3Cstop offset='.45' stop-color='%23dca650'/%3E%3Cstop offset='1' stop-color='%237e4c1b'/%3E%3C/linearGradient%3E%3ClinearGradient id='c' x1='0' y1='0' x2='1' y2='.6'%3E%3Cstop offset='0' stop-color='%23d98a4c'/%3E%3Cstop offset='.5' stop-color='%23a85a26'/%3E%3Cstop offset='1' stop-color='%235e2a0e'/%3E%3C/linearGradient%3E%3CradialGradient id='b' cx='.38' cy='.32' r='.7'%3E%3Cstop offset='0' stop-color='%23fff6d6'/%3E%3Cstop offset='.5' stop-color='%23e0ad55'/%3E%3Cstop offset='1' stop-color='%237e4c1b'/%3E%3C/radialGradient%3E%3C/defs%3E%3Cpath d='M12 117L129 43Q135 41 136 47Q100 96 24 126Q13 127 12 117Z' fill='url(%23c)' stroke='%233b1f08' stroke-width='.8'/%3E%3Cpath d='M14 116L130 44' stroke='%23f6e2b4' stroke-width='3' stroke-linecap='round'/%3E%3Cpath d='M14 116L130 44' stroke='%238a4b1c' stroke-width='.7'/%3E%3Cpath d='M40 112Q90 88 128 54' fill='none' stroke='%23f3c48a' stroke-opacity='.35' stroke-width='1.6' stroke-linecap='round'/%3E%3Cpath d='M1 127.5L37 127.5L34 118.5Q18 116 4 118.5Z' fill='url(%23n)' stroke='%233b1f08' stroke-width='.8' stroke-linejoin='round'/%3E%3Cpath d='M9 12C11.17 12.5 17.5 13.83 22 15C26.5 16.17 31.33 17.67 36 19C40.67 20.33 45.33 22 50 23C54.67 24 59.33 24.58 64 25C68.67 25.42 73.33 25.17 78 25.5C82.67 25.83 87.33 26.08 92 27C96.67 27.92 101.33 29.33 106 31C110.67 32.67 115.67 34.83 120 37C124.33 39.17 130 42.83 132 44Q137 44 135 39L132 36C130 34.67 124.33 30.42 120 28C115.67 25.58 110.67 23.33 106 21.5C101.33 19.67 96.67 18 92 17C87.33 16 82.67 15.83 78 15.5C73.33 15.17 68.67 15.5 64 15C59.33 14.5 54.67 13.58 50 12.5C45.33 11.42 40.67 9.75 36 8.5C31.33 7.25 26.67 6 22 5C17.33 4 10.33 2.92 8 2.5Q3 3 6 9Z' fill='url(%23n)' stroke='%233b1f08' stroke-width='.8' stroke-linejoin='round'/%3E%3Cpath d='M22 7.6C24.33 8.18 31.33 9.85 36 11.1C40.67 12.35 45.33 14.02 50 15.1C54.67 16.18 59.33 17.1 64 17.6C68.67 18.1 73.33 17.77 78 18.1C82.67 18.43 87.33 18.6 92 19.6C96.67 20.6 101.33 22.27 106 24.1C110.67 25.93 117.67 29.52 120 30.6' fill='none' stroke='%23fff3cf' stroke-opacity='.75' stroke-width='1.1' stroke-linecap='round'/%3E%3Ccircle cx='22' cy='11.6' r='1.25' fill='%23fff4cf' stroke='%233b1f08' stroke-width='.45'/%3E%3Ccircle cx='36' cy='15.6' r='1.25' fill='%23fff4cf' stroke='%233b1f08' stroke-width='.45'/%3E%3Ccircle cx='50' cy='19.6' r='1.25' fill='%23fff4cf' stroke='%233b1f08' stroke-width='.45'/%3E%3Ccircle cx='64' cy='21.6' r='1.25' fill='%23fff4cf' stroke='%233b1f08' stroke-width='.45'/%3E%3Ccircle cx='78' cy='22.1' r='1.25' fill='%23fff4cf' stroke='%233b1f08' stroke-width='.45'/%3E%3Ccircle cx='92' cy='23.6' r='1.25' fill='%23fff4cf' stroke='%233b1f08' stroke-width='.45'/%3E%3Ccircle cx='106' cy='27.6' r='1.25' fill='%23fff4cf' stroke='%233b1f08' stroke-width='.45'/%3E%3Ccircle cx='120' cy='33.6' r='1.25' fill='%23fff4cf' stroke='%233b1f08' stroke-width='.45'/%3E%3Ccircle cx='22' cy='111.03' r='1' fill='%233b1f08'/%3E%3Ccircle cx='36' cy='102.34' r='1' fill='%233b1f08'/%3E%3Ccircle cx='50' cy='93.66' r='1' fill='%233b1f08'/%3E%3Ccircle cx='64' cy='84.97' r='1' fill='%233b1f08'/%3E%3Ccircle cx='78' cy='76.28' r='1' fill='%233b1f08'/%3E%3Ccircle cx='92' cy='67.59' r='1' fill='%233b1f08'/%3E%3Ccircle cx='106' cy='58.9' r='1' fill='%233b1f08'/%3E%3Ccircle cx='120' cy='50.21' r='1' fill='%233b1f08'/%3E%3Crect x='2.5' y='13' width='9' height='104' rx='2' fill='url(%23o)' stroke='%233b1f08' stroke-width='.8'/%3E%3Cpath d='M5.3 20V112M8.7 20V112' stroke='%237a4a18' stroke-opacity='.45' stroke-width='.6'/%3E%3Crect x='.8' y='11' width='12.4' height='5' rx='1.8' fill='url(%23o)' stroke='%233b1f08' stroke-width='.7'/%3E%3Crect x='.8' y='113' width='12.4' height='5.5' rx='1.8' fill='url(%23o)' stroke='%233b1f08' stroke-width='.7'/%3E%3Ccircle cx='7' cy='6.5' r='5.6' fill='url(%23b)' stroke='%233b1f08' stroke-width='.8'/%3E%3Cpath d='M3.6 6.5Q7 1.6 10.4 6.5Q7 10.6 3.6 6.5Z' fill='none' stroke='%237e4c1b' stroke-width='.6'/%3E%3C/svg%3E") 0 0/100% 100% no-repeat;filter:drop-shadow(2px 4px 3px rgba(5,0,25,.45))}
.xy.t-harpe .xy-pl::before,.xy.t-harpe .xy-pl::after{display:none}
.xy.t-harpe .xy-l{position:absolute;flex:none;width:calc(10px*var(--u));background:none;border:0;border-radius:0;box-shadow:none;filter:none}
.xy.t-harpe .xy-l:nth-child(1){left:calc(17px*var(--u));top:calc(14.5px*var(--u));height:calc(97.03px*var(--u))}
.xy.t-harpe .xy-l:nth-child(2){left:calc(31px*var(--u));top:calc(18.5px*var(--u));height:calc(84.34px*var(--u))}
.xy.t-harpe .xy-l:nth-child(3){left:calc(45px*var(--u));top:calc(22.5px*var(--u));height:calc(71.66px*var(--u))}
.xy.t-harpe .xy-l:nth-child(4){left:calc(59px*var(--u));top:calc(24.5px*var(--u));height:calc(60.97px*var(--u))}
.xy.t-harpe .xy-l:nth-child(5){left:calc(73px*var(--u));top:calc(25px*var(--u));height:calc(51.78px*var(--u))}
.xy.t-harpe .xy-l:nth-child(6){left:calc(87px*var(--u));top:calc(26.5px*var(--u));height:calc(41.59px*var(--u))}
.xy.t-harpe .xy-l:nth-child(7){left:calc(101px*var(--u));top:calc(30.5px*var(--u));height:calc(28.9px*var(--u))}
.xy.t-harpe .xy-l:nth-child(8){left:calc(115px*var(--u));top:calc(36.5px*var(--u));height:calc(14.21px*var(--u))}
.xy.t-harpe .xy-l::before{top:0;bottom:0;left:50%;width:2px;height:auto;margin-left:-1px;border-radius:1px;background:linear-gradient(90deg,#a8926a,#fffaf0 50%,#c4ad82)}
.xy.t-harpe .xy-l:nth-child(-n+2)::before{width:2.6px;margin-left:-1.3px;background:linear-gradient(90deg,#8d8f9c,#f4f5fa 50%,#a9abb8)}
.xy.t-harpe .xy-l:nth-child(7n+1)::before{background:linear-gradient(90deg,#8e1b2e,#ff9aaa 50%,#a82a3e)}
.xy.t-harpe .xy-l:nth-child(4)::before{background:linear-gradient(90deg,#16205a,#8ea2ff 50%,#22306e)}
.xy.t-harpe .xy-l::after{display:none}
.xy.t-harpe .xy-inst::after{left:calc(50% - 84px*var(--u));right:calc(50% - 84px*var(--u))}
.xy.t-harpe .xy-l.on{animation:none}
.xy.t-harpe .xy-l.on::before{animation:xy-corde 1s ease-out}
@keyframes xy-corde{0%{transform:translateX(-2px) scaleX(2.2);box-shadow:0 0 10px 3px rgba(255,214,110,.95)}9%{transform:translateX(2px) scaleX(2)}18%{transform:translateX(-1.6px) scaleX(1.8)}28%{transform:translateX(1.2px) scaleX(1.5)}40%{transform:translateX(-.8px) scaleX(1.3)}55%{transform:translateX(.5px)}72%{transform:translateX(-.2px)}100%{transform:none;box-shadow:0 0 0 0 rgba(255,214,110,0)}}
.xy.t-harpe .xy-tb{display:none}
.xy.t-harpe .xy-m{display:none}
.xy.calme.t-harpe .xy-l.on::before{animation:xy-cordec .5s steps(1,end)}
@keyframes xy-cordec{0%{box-shadow:0 0 10px 3px rgba(255,214,110,.95)}100%{box-shadow:none}}
@media(prefers-reduced-motion:reduce){.xy.t-harpe .xy-l.on::before{animation:xy-cordec .5s steps(1,end)}}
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
    // duree (secondes, facultatif) : l'écoute dure exactement ce temps. L'air est repris en boucle, après une courte
    // respiration calée sur le temps, puis fondu à la fin ; un air plus long est coupé en fondu.
    const temps = 60 / Math.min(300, Math.max(30, Number(opt.tempo) || 100)), D = Number(opt.duree) > 0 ? Math.min(120, Number(opt.duree)) : 0;
    if (D && part.coups.length && part.duree > 0) {
      const base = part.coups, per = (Math.ceil(part.duree / temps - 1e-6) + Math.max(1, Math.round(0.9 / temps))) * temps, tous = [];
      for (let off = 0; off < D; off += per) base.forEach(k => { if (k.t + off < D - 0.2 && tous.length < MAX_COUPS) tous.push({ t: k.t + off, m: k.m, n: k.n, l: k.l }); });
      part.coups = tous; part.duree = D;
    }
    const permises = Math.max(0, Math.floor(opt.relectures === undefined || opt.relectures === null ? 2 : Number(opt.relectures) || 0));
    let lectures = 0, joue = null, attente = false, garde = 0, monte = true;
    let calme = false, mq = null;
    const majCalme = () => { calme = Boolean(mq && mq.matches); racine.classList.toggle("calme", calme); };

    const racine = document.createElement("div");
    racine.className = "xy t-" + timbre + " d-" + (opt.decor === "meeples" || opt.decor === "disco" ? opt.decor : "concert"); racine.setAttribute("role", "group"); racine.setAttribute("aria-label", "Xylophone : écoutez l'air");
    // Ambiance de soirée : une scène sombre, trois projecteurs qui balaient, des lumières autour de l'instrument.
    const soiree = !(opt.ambiance === false || opt.ambiance === "non");
    const GU = Array.from({ length: 12 }, (_, i) => '<i style="--c:' + COUL[i % 4] + ";--y:" + (Math.sin(i / 11 * Math.PI) * 5).toFixed(1) + 'px"></i>').join("");
    const decor = DECORS.indexOf(opt.decor) > 0 ? opt.decor : "concert";
    let extra = "";
    const DS = Array.isArray(opt.danseurs) ? opt.danseurs.map(String) : []; // meeples des joueurs, fournis par l'appelant
    if (decor !== "concert") {
      extra = DEGRADE + '<span class="xy-mp">' + TEINTES.map((c, i) => '<span class="mp" style="--s:' + (i % 2 ? 0.78 : 1) + ";--up:" + (i % 2 ? 22 : 0) + ";--i:" + i + '"><span class="hp"><span class="st">' + (DS[i] || meeple(c)) + "</span></span></span>").join("") + "</span>"
        + '<span class="xy-pu">' + Array.from({ length: 9 }, (_, i) => '<i style="--s:' + (0.85 + (i * 7 % 4) * 0.08).toFixed(2) + ";--i:" + i + '">' + meeple("#150536", "rgba(255,150,220,.55)") + "</i>").join("") + "</span>";
      extra += '<b class="xy-br"></b>';
      if (decor === "disco") extra += '<b class="xy-bf"></b><i class="xy-sp"></i>';
    }
    let h = (soiree ? '<div class="xy-sc" aria-hidden="true"><b class="xy-fr"></b><b class="xy-sol"></b><span class="xy-gu">' + GU + '</span><span class="xy-eq">' + "<i></i>".repeat(NB_EQ) + "</span>" + extra + '<b class="xy-vg"></b><b class="xy-lp g"></b><b class="xy-lp c"></b><b class="xy-lp d"></b><i class="xy-pj g"></i><i class="xy-pj c"></i><i class="xy-pj d"></i>' : "")
      + '<div class="xy-inst" aria-hidden="true"><div class="xy-pl">', tubes = "";
    for (let i = 0; i < LAMES; i++) {
      const haut = (100 - i * 38 / (LAMES - 1)).toFixed(1);
      // Chaque lame a son veinage et sa teinte : aucune planche de palissandre ne ressemble à sa voisine.
      h += '<span class="xy-l" style="--h:' + haut + ";--g:" + ((i * 5) % 7 - 3) + ";--b:" + (0.94 + ((i * 3) % 5) * 0.035).toFixed(3) + '"></span>';
      tubes += '<i style="--h:' + haut + '"></i>';
    }
    h += '</div><div class="xy-tb">' + tubes + "</div>";
    h += '<span class="xy-m"><b></b><i><s></s><em></em></i></span><span class="xy-fx"></span></div>' + (soiree ? "</div>" : "") + '<div class="xy-bar"><button type="button" class="xy-btn"></button><span class="xy-etat" role="status" aria-live="polite"></span></div>'
      + '<p class="xy-aide">Aucun son ? Montez le volume et désactivez le mode silencieux.</p>';
    racine.innerHTML = h;
    el.appendChild(racine);
    const inst = racine.querySelector(".xy-inst"), lames = Array.from(racine.querySelectorAll(".xy-l")), mail = racine.querySelector(".xy-m");
    const btn = racine.querySelector(".xy-btn"), etat = racine.querySelector(".xy-etat"), scene = racine.querySelector(".xy-sc");
    const fx = racine.querySelector(".xy-fx"), lampes = Array.from(racine.querySelectorAll(".xy-lp")), bulbes = Array.from(racine.querySelectorAll(".xy-gu i")), eq = Array.from(racine.querySelectorAll(".xy-eq i")), niv = eq.map(() => 0);
    const danse = Array.from(racine.querySelectorAll(".xy-mp .mp")).map(m => ({ hp: m.querySelector(".hp"), st: m.querySelector(".st"), sv: m.querySelector("svg") })), pub = Array.from(racine.querySelectorAll(".xy-pu i"));
    let nbEclats = 0;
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
    // Le spectacle, en rythme : à chaque frappe, une onde, des étincelles et une note s'envolent de la lame, le
    // projecteur de son côté claque et l'égaliseur bondit ; à chaque temps, la guirlande avance et l'instrument bat.
    function eclat(k) {
      const b = lames[k.l]; if (!b) return;
      const f = Math.min(1.5, k.n || 1), lp = lampes[k.l < 3 ? 0 : k.l > 4 ? 2 : 1]; if (lp) relance(lp, "on");
      eq.forEach((_, i) => { const d = Math.abs(i - (k.l * 2 + 0.5)); niv[i] = Math.min(1, Math.max(niv[i], f * (d < 1 ? 0.95 : d < 3 ? 0.6 : 0.16 + 0.22 * Math.random()))); });
      if (danse.length) relance(danse[Math.min(danse.length - 1, Math.floor(k.l * danse.length / LAMES))].st, "on"); // le danseur placé derrière la lame bondit
      if (!fx || fx.childElementCount > 60) return;
      const r = b.getBoundingClientRect(), o = inst.getBoundingClientRect(), x = r.left - o.left + r.width / 2, y = r.top - o.top + r.height * 0.36;
      const pose = (tag, vars, ms, txt) => { const e = document.createElement(tag); e.setAttribute("style", "--x:" + x.toFixed(1) + "px;--y:" + y.toFixed(1) + "px;" + vars); if (txt) e.textContent = txt; fx.appendChild(e); setTimeout(() => e.remove(), ms); };
      pose("u", "", 520);
      for (let i = 0; i < 5; i++) { const a = -Math.PI * (0.15 + 0.7 * Math.random()), d = (22 + 30 * Math.random()) * f; pose("b", "--c:" + COUL[(k.l + i) % 4] + ";--dx:" + (Math.cos(a) * d).toFixed(1) + "px;--dy:" + (Math.sin(a) * d).toFixed(1) + "px", 600); }
      if (nbEclats++ % 2 === 0) pose("em", "--c:" + COUL[k.l % 4] + ";--dx:" + (Math.random() * 50 - 25).toFixed(1) + "px;--r:" + (Math.random() * 50 - 25).toFixed(0) + "deg", 1340, nbEclats % 4 === 1 ? "\u266A" : "\u266B");
    }
    function battement(b) {
      // Les danseurs se balancent d'un temps sur l'autre et sautent un temps sur deux, en vague ; le public suit.
      danse.forEach(m => m.hp.classList.remove("on"));
      relance(inst, "bat");
      danse.forEach((m, i) => { m.sv.style.setProperty("--r", ((b + i) % 2 ? 11 : -11) + "deg"); if ((b + i) % 2 === 0) m.hp.classList.add("on"); });
      pub.forEach((x, i) => x.style.setProperty("--y", ((b + i) % 2 ? -9 : 0) + "px"));
      if (scene) scene.style.setProperty("--hf", (b % 3) * 120 + "deg");
      bulbes.forEach((x, i) => x.classList.toggle("on", (i + b) % 3 === 0));
      if (scene && b % 4 === 0) scene.style.setProperty("--hu", (b / 4 % 6) * 45 + "deg");
    }
    function repos() { danse.forEach(m => m.sv.style.setProperty("--r", "0deg")); pub.forEach(x => x.style.setProperty("--y", "0px")); bulbes.forEach(x => x.classList.remove("on")); eq.forEach((x, i) => { niv[i] = 0; x.style.transform = ""; }); }
    // L'animation suit l'horloge audio : la mailloche part un peu avant la note pour toucher la lame à l'instant du son.
    function image() {
      if (!joue) return;
      const J = joue, t = ctx.currentTime - (ctx.outputLatency || 0) - J.t0, K = part.coups;
      while (J.iv < K.length && K[J.iv].t - 0.07 <= t) { if (!calme) { viser(K[J.iv].l); relance(mail, "on"); } J.iv++; }
      while (J.il < K.length && K[J.il].t <= t) { if (K[J.il].t > t - 0.25) { relance(lames[K[J.il].l], "on"); if (scene) relance(scene, "pop"); if (!calme) eclat(K[J.il]); } J.il++; }
      if (!calme) {
        const b = Math.floor(t / temps); if (t >= 0 && b !== J.b) { J.b = b; battement(b); }
        for (let i = 0; i < eq.length; i++) { niv[i] *= 0.9; eq[i].style.transform = "scaleY(" + Math.max(0.04, niv[i]).toFixed(3) + ")"; }
      }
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
      const t0 = ctx.currentTime + AVANCE, fin = t0 + part.duree + (D ? 0 : 0.45);
      const bus = ctx.createGain(); bus.connect(sortie);
      if (D) { bus.gain.setValueAtTime(1, fin - 0.7); bus.gain.linearRampToValueAtTime(0, fin); }
      // Un témoin muet, arrêté à la fin de l'air : sa fin, donnée par l'horloge audio, clôt la lecture.
      const tem = ctx.createOscillator(), muet = ctx.createGain(); muet.gain.value = 0; tem.connect(muet); muet.connect(bus); tem.start(t0); tem.stop(fin);
      const J = joue = { t0, bus, src: tracer(ctx, bus, part, t0, timbre), garde: tem, iv: 0, il: 0, raf: 0, b: -1 };
      tem.onended = () => {
        if (joue !== J) return;
        joue = null; cancelAnimationFrame(J.raf); setTimeout(() => { try { bus.disconnect(); } catch (e) {} }, 9000); // la dernière lame finit de sonner (un vibraphone tient longtemps)
        seance("auto"); repos(); affiche();
        if (typeof opt.onFin === "function") try { opt.onFin({ lecture: lectures, restantes: restantes() }); } catch (e) {}
      };
      try { if (typeof window.PharmacoVibre === "function") window.PharmacoVibre("tic"); } catch (e) {}
      affiche();
      if (typeof opt.onDebut === "function") try { opt.onDebut({ lecture: lectures }); } catch (e) {}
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
    // La révélation : panneau lumineux au titre de l'air, lumières et salle selon le verdict, confettis si c'est juste.
    function reveler(ok, titre, sous) {
      if (!monte || !scene) return;
      racine.classList.remove("gagne", "perdu"); racine.classList.add(ok ? "gagne" : "perdu");
      scene.querySelectorAll(".xy-rv,.xy-cf").forEach(x => x.remove());
      const rv = document.createElement("div"), d = document.createElement("div"), sm = document.createElement("small"), b = document.createElement("b");
      rv.className = "xy-rv"; sm.textContent = sous || ""; b.textContent = titre || ""; d.append(sm, b); rv.append(d); scene.appendChild(rv);
      jingle(ok);
      if (ok && !calme) {
        const cf = document.createElement("span"); cf.className = "xy-cf"; let hc = "";
        for (let i = 0; i < 40; i++) hc += '<i style="--l:' + (Math.random() * 100).toFixed(1) + "%;--w:" + (5 + Math.random() * 5).toFixed(1) + "px;--c:" + COUL[i % 4] + ";--d:" + (1.5 + Math.random() * 1.3).toFixed(2) + "s;--t:" + (Math.random() * 0.5).toFixed(2) + "s;--dx:" + (Math.random() * 80 - 40).toFixed(0) + "px;--h:" + (scene.clientHeight + 30) + "px;--r:" + (Math.random() * 900 - 450).toFixed(0) + 'deg"></i>';
        cf.innerHTML = hc; scene.appendChild(cf); setTimeout(() => cf.remove(), 3600);
      }
    }
    function arreter() { attente = false; clearTimeout(garde); const J = joue; joue = null; couper(J); repos(); if (monte) affiche(); }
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
    return { jouer, arreter, demonter, reveler };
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
      const haut = Number(opt.haut) > 0 ? Number(opt.haut) : Math.max.apply(null, airs.concat(1)), ul = mk("ul", "xy-fin-airs"); ul.setAttribute("aria-hidden", "true");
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

  window.PharmacoXylophone = { monter, eveil, bilan, meeple, etendue: [GRAVE, AIGU], timbres: Object.keys(TIMBRES), _partition: partition, _tracer: tracer, _chaine: chaine };
})();

