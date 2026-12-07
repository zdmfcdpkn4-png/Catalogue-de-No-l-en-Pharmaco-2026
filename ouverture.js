/* Ouverture du site : un feu d'artifice à l'arrivée et une banderole du père Noël qui se déplie sous le titre.
   Propre au site Vercel, sans dépendance. Simple affichage : aucun appel au serveur, aucune écriture hors une clé du navigateur.
   Sans ce fichier, rien ne change.
   - Feu d'artifice : un calque plein écran qui ne capte aucun toucher, environ sept secondes, une fois par appareil et par jour
     (clé « pm-ouverture »), les jours de FEU. Fusées, bouquets en sphère, saules dorés, anneaux, retombées qui scintillent.
   - Banderole : un tissu de satin dessiné dans un canevas, posé juste avant le bloc de présentation ; il se déroule depuis le
     haut, comme un rouleau qui descend de sous le titre, puis ondule quelques secondes avant de se poser. Affichée les jours de BANDEROLE.
   - Dates à l'heure de Paris, quel que soit le fuseau de l'appareil.
   - Mouvement réduit : pas de feu d'artifice, banderole fixe.
   - Essais : « ?ouverture=essai » rejoue tout sans tenir compte ni de la date ni de la clé ; « ?ouverture=non » coupe tout. */
(() => {
  const voulu = new URLSearchParams(location.search).get("ouverture");
  if (voulu === "non") return;
  const essai = voulu === "essai" || voulu === "essai-palmares";
  // Les jours de fête, du premier au dernier instant, heure de Paris. Le 1er décembre : l'ouverture du site. Le mardi 8 décembre
  // à partir de 6 h (demande du pharmacien, 7 décembre) : l'ouverture du palmarès et les premiers points, avec en plus un
  // habillage doré du jour (`or` : pièce Palmarès du menu en or, pluie de confettis dorés en haut de page).
  // « ?ouverture=essai » rejoue le 1er, « ?ouverture=essai-palmares » le 8.
  const FETES = [
    { de: "2026-12-01 00:00", a: "2026-12-01 23:59", message: "Amusez-vous bien !", signature: "Le père Noël" },
    { de: "2026-12-08 06:00", a: "2026-12-08 23:59", message: "Le palmarès est ouvert : premiers points !", signature: "Le jury, sorti de hotte", or: true },
  ];
  const instant = ms => { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(Date.now() + (ms || 0))).replace(",", ""); } catch (e) { return ""; } };
  const feteA = ms => { const i = instant(ms); return FETES.find(f => i >= f.de && i <= f.a) || null; };
  const fete = () => (essai ? FETES[voulu === "essai-palmares" ? 1 : 0] : feteA(0));
  const FEU = 1, BANDEROLE = 1; // les deux se jouent à chaque fête
  let MESSAGE = "", SIGNATURE = "";
  const CLE = "pm-ouverture";
  let jour = "";
  try { jour = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date()); } catch (e) { jour = new Date().toISOString().slice(0, 10); }
  const entre = () => Boolean(fete());
  const calme = !!(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches);
  const al = (a, b) => a + Math.random() * (b - a);

  const st = document.createElement("style");
  st.textContent = `
.ov-b{display:block;max-width:560px;margin:5px 0 0;line-height:0}
.ov-b canvas{display:block;width:100%;filter:drop-shadow(0 7px 5px rgba(38,7,109,.38))}
.ov-f,.ov-v{position:fixed;inset:0;z-index:90;pointer-events:none}
.ov-f{width:100%;height:100%}
.ov-v{background:radial-gradient(120% 90% at 50% 30%,rgba(22,6,70,.5),rgba(12,3,44,.72));opacity:0;transition:opacity .5s ease}
.ov-v.on{opacity:1}
.ov-f{transition:opacity .9s ease}
.ov-f.fin,.ov-v.fin{opacity:0;transition-duration:.9s}
.ov-or{position:absolute;top:0;left:0;right:0;height:340px;overflow:hidden;pointer-events:none;z-index:0}
.ov-or i{position:absolute;top:-14px;width:var(--t);height:calc(var(--t)*1.5);background:var(--c);opacity:.85;box-shadow:0 0 4px rgba(255,214,110,.7);animation:ovOr var(--d) linear var(--r) infinite}
@keyframes ovOr{0%{transform:translateY(-20px) rotate(0);opacity:0}8%{opacity:.9}80%{opacity:.7}100%{transform:translateY(340px) rotate(540deg);opacity:0}}
.ov-dore .pm a[data-page="vote"] .pm-j{border-radius:50%;animation:ovHalo 2.2s ease-in-out infinite}
.ov-dore .pm a[data-page="vote"] b{padding:1px 8px 2px;border-radius:999px;background:linear-gradient(#FFE98A,#F6C83C);color:#26076D;box-shadow:0 0 0 2px #26076D}
@keyframes ovHalo{0%,100%{box-shadow:0 0 0 3px #F6C83C,0 0 10px 3px rgba(255,196,0,.55)}50%{box-shadow:0 0 0 4px #FFE98A,0 0 22px 9px rgba(255,196,0,.9)}}
@media (prefers-reduced-motion:reduce){.ov-or i{animation:none;top:auto;opacity:.6;transform:translateY(calc(var(--t)*14))}.ov-dore .pm a[data-page="vote"] .pm-j{animation:none;box-shadow:0 0 0 3px #F6C83C,0 0 14px 5px rgba(255,196,0,.7)}}
@media print{.ov-b,.ov-f,.ov-v,.ov-or{display:none}}`;
  document.head.appendChild(st);

  /* ---------- Les sons ---------- */
  // Synthèse dans le navigateur, aucun fichier. Un navigateur ne laisse sortir un son qu'après un geste du visiteur : le
  // contexte audio s'ouvre au premier toucher ou à la première touche du clavier ; avant ce geste, tout reste muet, sans
  // erreur (la séquence ne l'attend pas). Rien en mouvement réduit. « ?ouverture=essai&son=non » coupe le son.
  const AC = !calme && new URLSearchParams(location.search).get("son") !== "non" && (window.AudioContext || window.webkitAudioContext);
  let ac = null, sortie = null;
  // Le contexte audio n'est créé que le jour de l'ouverture, ou dans l'heure qui la précède (page gardée ouverte jusqu'à minuit).
  const jourDans = ms => { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + ms)); } catch (e) { return jour; } };
  const bientot = () => essai || [0, 3600e3].some(ms => Boolean(feteA(ms)));
  const ouvrirSon = () => { if (!AC || !bientot()) return; try { if (!ac) { ac = new AC(); sortie = ac.createGain(); sortie.gain.value = .5; sortie.connect(ac.destination); } if (ac.state === "suspended") ac.resume(); } catch (e) {} };
  ["pointerdown", "touchend", "keydown"].forEach(e => window.addEventListener(e, ouvrirSon, { passive: true, capture: true }));
  const sonne = fn => { if (ac && ac.state === "running") try { fn(ac.currentTime); } catch (e) {} };
  const bruit = d => { const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; };
  // Détonation : un souffle de bruit filtré qui s'assourdit, sur un coup grave. vol de 0 à 1 ; grave : le pétard d'un minuteur.
  const boum = (vol, grave) => sonne(t => {
    const s = bruit(1.3), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = "lowpass"; f.frequency.setValueAtTime(grave ? 1400 : 2600, t); f.frequency.exponentialRampToValueAtTime(grave ? 70 : 140, t + .9);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.2);
    s.connect(f); f.connect(g); g.connect(sortie); s.start(t); s.stop(t + 1.3);
    const o = ac.createOscillator(), go = ac.createGain();
    o.frequency.setValueAtTime(grave ? 120 : 160, t); o.frequency.exponentialRampToValueAtTime(40, t + .32);
    go.gain.setValueAtTime(vol * .9, t); go.gain.exponentialRampToValueAtTime(.001, t + .42);
    o.connect(go); go.connect(sortie); o.start(t); o.stop(t + .45);
  });
  // Montée d'une fusée : un sifflement qui grimpe, discret.
  const sifflet = d => sonne(t => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(al(520, 700), t); o.frequency.exponentialRampToValueAtTime(al(1500, 1900), t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + d * .5); g.gain.exponentialRampToValueAtTime(.0005, t + d);
    o.connect(g); g.connect(sortie); o.start(t); o.stop(t + d + .02);
  });
  // Retombées d'un saule : un crépitement de petites étincelles.
  const crepite = () => sonne(t => {
    const s = bruit(1.6), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = "highpass"; f.frequency.value = 3200;
    g.gain.setValueAtTime(0, t);
    for (let u = .25; u < 1.5; u += al(.02, .07)) { g.gain.setValueAtTime(al(.03, .12) * (1 - u / 1.6), t + u); g.gain.setValueAtTime(0, t + u + .012); }
    s.connect(f); f.connect(g); g.connect(sortie); s.start(t); s.stop(t + 1.6);
  });

  /* ---------- La banderole ---------- */
  const banderole = () => {
    const lead = document.querySelector(".hero .pensee") || document.querySelector(".hero .lead"); // sous le titre : avant la citation du jour (la présentation est descendue en bas du catalogue)
    if (!lead || document.querySelector(".ov-b")) return;
    const F = fete() || FETES[0]; MESSAGE = F.message; SIGNATURE = F.signature;
    const boite = document.createElement("div"), cv = document.createElement("canvas"), c = cv.getContext("2d");
    boite.className = "ov-b"; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Banderole : « " + MESSAGE + " » signé " + SIGNATURE);
    boite.appendChild(cv); lead.insertAdjacentElement("beforebegin", boite);
    const BAS = 22; // place laissée sous le tissu au rouleau et à l'ondulation
    let L = 0, H = 0, haut = 0, R = 1, tissu = null, debut = 0, image = 0;

    // Le tissu à plat : satin rouge, galons dorés, message brodé et signature manuscrite.
    const tisser = () => {
      L = Math.round(boite.clientWidth); if (!L) return false;
      R = Math.min(2, window.devicePixelRatio || 1);
      const t = document.createElement("canvas"), g = t.getContext("2d"), bord = Math.round(L * .06);
      let corps = Math.min(24, Math.max(15, L / 21)), lignes = [MESSAGE];
      const large = (s, px) => { g.font = "800 " + px + 'px "Bricolage Grotesque",system-ui,sans-serif'; return g.measureText(s).width; };
      while (corps > 14 && large(MESSAGE, corps) > L - 2 * bord) corps -= .5;
      if (large(MESSAGE, corps) > L - 2 * bord) { // trop long pour une ligne : coupe au plus près du milieu
        const m = MESSAGE.split(" "); let mieux = 1, ecart = 1e9;
        for (let i = 1; i < m.length; i++) { const e = Math.abs(m.slice(0, i).join(" ").length - m.slice(i).join(" ").length); if (e < ecart) { ecart = e; mieux = i; } }
        lignes = [m.slice(0, mieux).join(" "), m.slice(mieux).join(" ")]; corps = Math.min(19, Math.max(13, L / 24));
        while (corps > 11 && Math.max(large(lignes[0], corps), large(lignes[1], corps)) > L - 2 * bord) corps -= .5;
      }
      const sig = Math.round(corps * .98);
      haut = Math.round(17 + corps * .86 + (lignes.length - 1) * corps * 1.16 + sig * 1.14 + 17);
      H = haut + BAS;
      t.width = L * R; t.height = haut * R; g.scale(R, R);
      let d = g.createLinearGradient(0, 0, 0, haut);
      d.addColorStop(0, "#7A0A1C"); d.addColorStop(.14, "#C2172E"); d.addColorStop(.46, "#E63A4C"); d.addColorStop(.64, "#D1203A"); d.addColorStop(1, "#8E0E22");
      g.fillStyle = d; g.fillRect(0, 0, L, haut);
      g.globalAlpha = .07; g.fillStyle = "#000"; for (let y = 0; y < haut; y += 2) g.fillRect(0, y, L, 1); // trame du tissu
      g.globalAlpha = 1;
      d = g.createLinearGradient(0, haut * .12, 0, haut * .6); d.addColorStop(0, "rgba(255,255,255,0)"); d.addColorStop(.7, "rgba(255,255,255,.18)"); d.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = d; g.fillRect(0, 0, L, haut); // reflet du satin
      d = g.createLinearGradient(0, 0, L, 0); d.addColorStop(0, "rgba(40,0,10,.4)"); d.addColorStop(.04, "rgba(40,0,10,0)"); d.addColorStop(.96, "rgba(40,0,10,0)"); d.addColorStop(1, "rgba(40,0,10,.4)");
      g.fillStyle = d; g.fillRect(0, 0, L, haut); // lisières plus sombres
      for (const y of [7, haut - 9]) { // galons dorés, avec leur ombre portée
        d = g.createLinearGradient(0, y, 0, y + 3); d.addColorStop(0, "#FFF2B0"); d.addColorStop(.5, "#E8C24A"); d.addColorStop(1, "#9C7412");
        g.fillStyle = "rgba(60,0,10,.45)"; g.fillRect(0, y + 3, L, 1.2); g.fillStyle = d; g.fillRect(0, y, L, 3);
        g.fillStyle = "rgba(120,80,0,.5)"; for (let x = 3; x < L; x += 7) g.fillRect(x, y + 1, 3, 1); // points de couture
      }
      d = g.createLinearGradient(0, 0, 0, 9); d.addColorStop(0, "rgba(20,0,30,.6)"); d.addColorStop(1, "rgba(20,0,30,0)");
      g.fillStyle = d; g.fillRect(0, 0, L, 9); // ombre du titre, d'où sort le tissu
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      let y = 17 + corps * .86, dernier = y;
      for (const s of lignes) {
        g.font = "800 " + corps + 'px "Bricolage Grotesque",system-ui,sans-serif';
        g.fillStyle = "rgba(70,0,12,.75)"; g.fillText(s, L / 2 + 1, y + 1.6);        // creux de la broderie
        g.fillStyle = "rgba(255,255,255,.35)"; g.fillText(s, L / 2 - .5, y - .7);    // arête éclairée
        g.fillStyle = "#FFF6E0"; g.fillText(s, L / 2, y);
        dernier = y; y += corps * 1.16;
      }
      g.font = sig + 'px "Kaushan Script","Brush Script MT",cursive'; g.textAlign = "right";
      const xs = L - bord - 2, ys = dernier + sig * 1.14;
      g.fillStyle = "rgba(70,0,12,.7)"; g.fillText(SIGNATURE, xs + 1, ys + 1.4);
      d = g.createLinearGradient(0, ys - sig, 0, ys + 3); d.addColorStop(0, "#FFF4B8"); d.addColorStop(.55, "#F1CE5A"); d.addColorStop(1, "#C9982A");
      g.fillStyle = d; g.fillText(SIGNATURE, xs, ys);
      tissu = t; cv.width = L * R; cv.height = H * R; cv.style.height = H + "px";
      return true;
    };

    // Une image. Le tissu sort de sous le titre : son bord haut reste droit, coupé par le haut du canevas, et le rouleau descend.
    // Il est découpé en tranches verticales, chacune décalée par l'onde et éclairée selon sa pente.
    // u : part déjà déroulée (0 à 1) ; a : amplitude de l'onde ; t : temps en secondes.
    const peindre = (u, a, t) => {
      const sorti = Math.max(2, u * haut), pas = 2, r = 3.5 + 8 * (1 - u); // r : rayon du rouleau, qui maigrit en se déroulant
      c.setTransform(R, 0, 0, R, 0, 0); c.clearRect(0, 0, L, H);
      const onde = x => a * (.55 + .45 * u) * (Math.sin(x * .021 - t * 2.3) + .35 * Math.sin(x * .047 + t * 1.6)) + a;
      const pente = x => Math.cos(x * .021 - t * 2.3) + .5 * Math.cos(x * .047 + t * 1.6);
      for (let x = 0; x < L; x += pas) { const o = onde(x) * sorti / haut;
        c.drawImage(tissu, x * R, 0, pas * R, R, x, -1, pas, o + 2);                              // le tissu encore sous le titre
        c.drawImage(tissu, x * R, 0, pas * R, sorti * R, x, o, pas, sorti); }
      c.globalCompositeOperation = "source-atop";
      const f = Math.min(1, a / 5);
      for (let x = 0; x < L; x += pas) { const p = pente(x) / 1.5; c.fillStyle = p > 0 ? "rgba(255,255,255," + (.2 * p * f).toFixed(3) + ")" : "rgba(30,0,20," + (-.34 * p * f).toFixed(3) + ")"; c.fillRect(x, 0, pas, H); }
      c.globalCompositeOperation = "source-over";
      for (let x = 0; x < L; x += pas) { // le rouleau du bas, tranche par tranche pour suivre l'onde
        const y = onde(x) * sorti / haut + sorti - r * .35, bout = x < 5 || x >= L - 5, d = c.createLinearGradient(0, y - r, 0, y + r);
        if (bout) { d.addColorStop(0, "#FFF2B0"); d.addColorStop(.45, "#E8C24A"); d.addColorStop(1, "#7A5A0C"); }
        else { d.addColorStop(0, "#5C0514"); d.addColorStop(.3, "#E8455A"); d.addColorStop(.58, "#B5142B"); d.addColorStop(1, "#4A0410"); }
        c.fillStyle = d; c.fillRect(x, y - r, pas, 2 * r); }
    };
    const DEROULE = 1.6, ONDULE = 11; // secondes
    const pas = h => {
      const t = (h - debut) / 1000, v = Math.min(1, t / DEROULE), u = v < 1 ? 1 - Math.pow(1 - v, 2.4) * (1 + .12 * Math.sin(v * 9)) : 1; // le rouleau tombe, avec un léger rebond
      const a = t < DEROULE ? 5 : 2.4 + 2.6 * Math.max(0, 1 - (t - DEROULE) / ONDULE);
      peindre(Math.max(0, Math.min(1, u)), a, t);
      image = t < DEROULE + ONDULE ? requestAnimationFrame(pas) : 0;
    };
    const lancer = () => { if (!tisser()) return; cancelAnimationFrame(image); if (calme) return peindre(1, 2.4, 1.2); debut = performance.now(); image = requestAnimationFrame(pas); };
    const pret = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('800 20px "Bricolage Grotesque"'), document.fonts.load('20px "Kaushan Script"')]).catch(() => {}) : Promise.resolve();
    Promise.race([pret, new Promise(r => setTimeout(r, 1500))]).then(lancer);
    let largeur = 0, attente = 0;
    window.addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => { const l = Math.round(boite.clientWidth); if (l && l !== largeur && l !== L) { largeur = l; if (tisser()) { cancelAnimationFrame(image); image = 0; peindre(1, 2.4, 1.2); } } }, 200); });
  };

  /* ---------- Le feu d'artifice ---------- */
  const feu = () => {
    const voile = document.createElement("div"), cv = document.createElement("canvas"), c = cv.getContext("2d");
    voile.className = "ov-v"; cv.className = "ov-f"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(voile); document.body.appendChild(cv);
    const R = Math.min(1.5, window.devicePixelRatio || 1);
    let L = 0, H = 0;
    const taille = () => { L = window.innerWidth; H = window.innerHeight; cv.width = Math.round(L * R); cv.height = Math.round(H * R); c.setTransform(R, 0, 0, R, 0, 0); };
    taille();
    const petit = Math.min(L, H) < 520, ech = Math.max(.82, Math.min(1.25, Math.min(L, H) / 640));
    // Une lueur par teinte, dessinée une fois : cœur blanc, halo coloré.
    const TEINTES = { or: "255,214,110", rose: "255,150,205", lilas: "190,165,255", orange: "255,150,80", menthe: "150,240,200", blanc: "255,250,235", rouge: "255,90,100" };
    const lueur = {};
    for (const k in TEINTES) { const s = document.createElement("canvas"), g = s.getContext("2d"); s.width = s.height = 64;
      const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, "rgba(255,255,255,1)"); d.addColorStop(.16, "rgba(" + TEINTES[k] + ",.95)"); d.addColorStop(.42, "rgba(" + TEINTES[k] + ",.32)"); d.addColorStop(1, "rgba(" + TEINTES[k] + ",0)");
      g.fillStyle = d; g.fillRect(0, 0, 64, 64); lueur[k] = s; }
    const fusees = [], etincelles = [], eclairs = [];
    const tirer = (x, y, genre, teinte, teinte2) => { const f = {  x: x * L, y: H + 12, x0: x * L + al(-30, 30) * ech, tx: x * L, ty: y * H, t: 0, duree: al(.75, .95), genre, teinte, teinte2 }; fusees.push(f); sifflet(f.duree); };
    const eclater = f => {
      eclairs.push({ x: f.tx, y: f.ty, t: 0, teinte: f.teinte });
      boum(f.genre === "saule" ? .32 : .42); if (f.genre === "saule" || f.genre === "double") crepite();
      const n = Math.round((f.genre === "saule" ? 70 : f.genre === "anneau" ? 56 : 96) * (petit ? .62 : 1)), v0 = (f.genre === "saule" ? 150 : 215) * ech;
      const inc = al(.5, 1.1), tour = al(0, Math.PI);
      for (let i = 0; i < n; i++) {
        let dx, dy, dz;
        if (f.genre === "anneau") { const a = i / n * Math.PI * 2, X = Math.cos(a), Y = Math.sin(a) * Math.cos(inc); dx = X * Math.cos(tour) - Y * Math.sin(tour); dy = X * Math.sin(tour) + Y * Math.cos(tour); dz = Math.sin(a) * Math.sin(inc); }
        else { const z = al(-1, 1), a = al(0, Math.PI * 2), r = Math.sqrt(1 - z * z); dx = r * Math.cos(a); dy = r * Math.sin(a); dz = z; } // point au hasard sur une sphère
        const v = v0 * (f.genre === "anneau" ? 1 : al(.82, 1.12)), deux = f.teinte2 && Math.random() < .4;
        etincelles.push({ x: f.tx, y: f.ty, vx: dx * v, vy: dy * v, z: dz, t: 0, vie: f.genre === "saule" ? al(2.1, 2.9) : al(1.25, 1.9), g: f.genre === "saule" ? 95 : 62, frein: f.genre === "saule" ? 1.25 : 1.75,
          teinte: deux ? f.teinte2 : f.teinte, gros: (f.genre === "saule" ? 9 : 11) * ech * (1 + .4 * dz), scint: Math.random() < .55 });
      }
      if (f.genre === "double") for (let i = 0; i < Math.round(n * .4); i++) { const z = al(-1, 1), a = al(0, Math.PI * 2), r = Math.sqrt(1 - z * z), v = v0 * .45 * al(.8, 1.1);
        etincelles.push({ x: f.tx, y: f.ty, vx: r * Math.cos(a) * v, vy: r * Math.sin(a) * v, z, t: 0, vie: al(1, 1.4), g: 62, frein: 1.75, teinte: "blanc", gros: 9 * ech, scint: true }); }
    };
    // Le programme : (instant en s, position x et hauteur y en part d'écran, genre, teintes).
    const PROGRAMME = [[.25, .5, .3, "pivoine", "or"], [.8, .24, .24, "double", "rose", "lilas"], [1.3, .76, .27, "pivoine", "lilas", "blanc"], [1.9, .42, .2, "anneau", "menthe"], [2.4, .64, .36, "saule", "or"],
      [3.0, .2, .36, "pivoine", "orange", "or"], [3.4, .82, .2, "double", "rouge", "rose"], [4.1, .5, .22, "saule", "or"], [4.25, .28, .3, "pivoine", "rose", "blanc"], [4.4, .72, .3, "pivoine", "lilas", "or"], [4.6, .5, .4, "anneau", "blanc"]]
      .filter((p, i) => !petit || ![3, 6].includes(i));
    const FIN = 7.6;
    let avant = 0, t = 0, prochain = 0, fini = false;
    const retirer = () => { if (fini) return; fini = true; window.removeEventListener("resize", taille); cv.classList.add("fin"); voile.classList.add("fin"); voile.classList.remove("on"); setTimeout(() => { cv.remove(); voile.remove(); }, 1000); };
    const pas = h => {
      if (fini) return;
      const dt = Math.min(.05, (h - avant) / 1000 || 0); avant = h; t += dt;
      while (prochain < PROGRAMME.length && PROGRAMME[prochain][0] <= t) { const p = PROGRAMME[prochain++]; tirer(p[1], p[2], p[3], p[4], p[5]); }
      c.globalCompositeOperation = "destination-out"; c.fillStyle = "rgba(0,0,0,.2)"; c.fillRect(0, 0, L, H); // les traînées s'effacent peu à peu
      c.globalCompositeOperation = "lighter";
      for (let i = fusees.length - 1; i >= 0; i--) { const f = fusees[i]; f.t += dt; const u = Math.min(1, f.t / f.duree), e = 1 - (1 - u) * (1 - u);
        const x = f.x0 + (f.tx - f.x0) * e + Math.sin(u * 9) * 2.5, y = H + 12 + (f.ty - H - 12) * e, s = 13 * ech;
        c.globalAlpha = .95; c.drawImage(lueur.blanc, x - s / 2, y - s / 2, s, s); c.globalAlpha = .6; c.drawImage(lueur.or, x - s, y - s * .2, s * 2, s * 2);
        if (u >= 1) { fusees.splice(i, 1); eclater(f); } }
      for (let i = eclairs.length - 1; i >= 0; i--) { const e = eclairs[i]; e.t += dt; const u = e.t / .32; if (u >= 1) { eclairs.splice(i, 1); continue; }
        const s = (150 + 240 * u) * ech; c.globalAlpha = .55 * (1 - u); c.drawImage(lueur[e.teinte], e.x - s / 2, e.y - s / 2, s, s); }
      for (let i = etincelles.length - 1; i >= 0; i--) { const p = etincelles[i]; p.t += dt; if (p.t >= p.vie) { etincelles.splice(i, 1); continue; }
        const k = Math.exp(-p.frein * dt); p.vx *= k; p.vy = p.vy * k + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const reste = 1 - p.t / p.vie; let a = Math.min(1, reste * 2.2) * (.72 + .28 * p.z);
        if (p.scint && reste < .45 && Math.random() < .35) a *= .15; // scintillement des retombées
        const s = p.gros * (.55 + .45 * reste);
        c.globalAlpha = Math.max(0, a); c.drawImage(lueur[p.teinte], p.x - s / 2, p.y - s / 2, s, s); }
      c.globalAlpha = 1;
      if (t > FIN || (t > 5.2 && !fusees.length && !etincelles.length)) return retirer();
      requestAnimationFrame(pas);
    };
    window.addEventListener("resize", taille);
    requestAnimationFrame(() => { voile.classList.add("on"); requestAnimationFrame(h => { avant = h; requestAnimationFrame(pas); }); });
    setTimeout(retirer, (FIN + 3) * 1000); // garde : rien ne reste à l'écran si l'animation est mise en veille
  };

  // Ordre voulu par le pharmacien (30 novembre) : les minuteurs du menu sautent d'abord (rebours.js, événement
  // « pm-rebours-ouvert »), puis la banderole se déroule et le feu d'artifice part. Sans minuteur à faire sauter (déjà vus
  // sur l'appareil, mouvement réduit, rebours.js absent), la séquence part aussitôt ; garde de neuf secondes sinon.
  let parti = false, garde = 0, apres = 0, petard = 0;
  const leJour = () => { try { jour = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date()); } catch (e) {} };
  window.addEventListener("pm-rebours-ouvert", () => {
    leJour(); // à minuit pile, page restée ouverte : le jour vient de changer
    if ((entre(FEU) || entre(BANDEROLE)) && Date.now() - petard > 300) { petard = Date.now(); boum(.5, true); } // le pétard des minuteurs, une fois s'ils sautent ensemble
    if (parti || !(entre(FEU) || entre(BANDEROLE))) return;
    clearTimeout(garde); clearTimeout(apres); apres = setTimeout(sequence, 1500);
  });
  const partir = () => {
    const R = window.PharmacoRebours;
    let vu = ""; try { vu = localStorage.getItem(CLE) || ""; } catch (e) {}
    // déjà jouée aujourd'hui sur cet appareil : la banderole revient aussitôt, sans attendre un minuteur qui ne sautera plus
    if (!calme && vu !== jour && (entre(FEU) || entre(BANDEROLE)) && R && R.attente && R.attente()) { garde = setTimeout(sequence, 9000); return; }
    sequence();
  };
  const sequence = () => {
    if (parti || !(entre(FEU) || entre(BANDEROLE))) return; // hors des jours d'ouverture, rien n'est consommé : minuit peut encore la lancer
    parti = true; clearTimeout(garde);
    if (entre(BANDEROLE)) banderole();
    dorer();
    if (calme || !entre(FEU)) return;
    let vu = ""; try { vu = localStorage.getItem(CLE) || ""; } catch (e) {}
    if (!essai && vu === jour) return;
    const allumer = () => { try { localStorage.setItem(CLE, jour); } catch (e) {} feu(); };
    const quandVisible = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", quandVisible); setTimeout(allumer, 700); };
    if (document.hidden) document.addEventListener("visibilitychange", quandVisible); else setTimeout(allumer, 700);
  };
  /* ---------- L'habillage doré du jour ---------- */
  // Fête marquée `or` : la pièce Palmarès du menu passe à l'or avec un halo, et une pluie discrète de confettis dorés tombe en
  // haut de page (calque sans prise sur les touchers, derrière le contenu). Retiré quand la fête finit ; confettis fixes en
  // mouvement réduit.
  const dorer = () => {
    const F = fete();
    if (!F || !F.or || document.querySelector(".ov-or")) return;
    document.documentElement.classList.add("ov-dore");
    const pluie = document.createElement("div"); pluie.className = "ov-or"; pluie.setAttribute("aria-hidden", "true");
    const n = window.innerWidth < 600 ? 14 : 26; let h = "";
    for (let i = 0; i < n; i++) h += '<i style="left:' + al(1, 98).toFixed(1) + "%;--d:" + al(5, 11).toFixed(1) + "s;--r:" + al(-8, 0).toFixed(1) + "s;--t:" + Math.round(al(4, 9)) + "px;--c:" + ["#F6C83C", "#FFE98A", "#E8C24A", "#FFF6DC", "#D9A21B"][i % 5] + (i % 3 ? "" : ";border-radius:50%") + '"></i>';
    pluie.innerHTML = h; document.body.appendChild(pluie);
    const veille = setInterval(() => { if (!essai && !feteA(0)) { clearInterval(veille); pluie.remove(); document.documentElement.classList.remove("ov-dore"); } }, 60000);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", partir); else partir();
})();
