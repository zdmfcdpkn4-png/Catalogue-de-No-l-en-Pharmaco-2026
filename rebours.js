/* Mini comptes à rebours du menu : sous la pancarte d'une page pas encore ouverte (« En quarantaine », « En attente de
   libération », « Dossier sous scellé », « Jury sous hotte »), un minuteur de bombe aux couleurs du site (afficheur à sept segments), pendu à la pancarte par deux câbles, égrène le temps jusqu'à l'ouverture.
   Propre au site Vercel, chargé après menu.js. Simple affichage : la barrière reste le serveur, aucun appel ni écriture.
   Heure de Paris quel que soit le fuseau de l'appareil. À zéro, le minuteur annonce « Libéré », puis pancarte, rubalise
   et minuterie tombent sans rechargement (le menu ne les dessine plus au chargement suivant).
   Explosion à zéro : secousse du jeton, éclair, boîtier en éclats et gerbe de gouttes du logo, pancarte emportée, rubalise coupée en deux moitiés qui tombent.
   Rattrapage : qui n'était pas là à l'heure voit, à sa première visite dans les 48 h suivant l'ouverture, les cinq dernières
   secondes rejouées puis l'explosion, une fois par module et par appareil (clé « pm-rebours » du navigateur ; sans elle, pas
   de rattrapage). Le rattrapage attend que la pièce soit affichée et visible à l'écran.
   Les dates sont celles du champ « ouvre » de PAGES dans menu.js : les garder accordées. Une pièce sans pancarte dans le
   menu (date passée, pancarte retirée, pièce masquée pour le groupe restreint) n'a pas de minuterie. */
(() => {
  const OUVRE = { sapin: "2026-12-01T00:00", pharmacogames: "2026-12-01T00:00", enquete: "2026-12-03T00:00", vote: "2026-12-03T00:00" };
  // Pancartes de menu.js (champ « pancarte »), redessinées le temps du rattrapage ; ruban : la rubalise de la pièce Enquête.
  const PANCARTE = { sapin: "En quarantaine", pharmacogames: "En attente de libération", enquete: "Dossier sous scellé", vote: "Jury sous hotte" };
  const RUBAN = { enquete: true };
  const RATTRAPAGE = 48 * 3600e3, REJEU = 5;
  const CLE = "pm-rebours";
  const vus = () => { try { return JSON.parse(localStorage.getItem(CLE) || "{}"); } catch (e) { return null; } };
  const marquer = id => { try { const v = vus() || {}; v[id] = 1; localStorage.setItem(CLE, JSON.stringify(v)); } catch (e) {} };

  // Instant (en millisecondes) d'une heure locale de Paris, sans dépendre du fuseau de l'appareil.
  const PARIS = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const decalage = t => { const p = {}; PARIS.formatToParts(new Date(t)).forEach(x => (p[x.type] = x.value)); return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(t / 1000) * 1000; };
  const instant = s => { const [d, h] = s.split("T"), [a, m, j] = d.split("-").map(Number), [hh, mm] = (h || "00:00").split(":").map(Number), u = Date.UTC(a, m - 1, j, hh, mm); let t = u - decalage(u); return u - decalage(t); };

  const deux = n => String(n).padStart(2, "0");
  // Afficheur à sept segments (a en haut, puis b, c, d, e, f dans le sens des aiguilles, g au milieu), segments éteints en fantôme.
  const SEG = { a: "M2 1h6l-1 1.6H3z", b: "M8.4 1.4l.6.6v6.2l-1.4-.8V3z", c: "M8.4 16.6l.6-.6V9.8l-1.4.8V15z", d: "M2 17h6l-1-1.6H3z", e: "M1.6 16.6L1 16V9.8l1.4.8V15z", f: "M1.6 1.4L1 2v6.2l1.4-.8V3z", g: "M1.6 9l1.2-.9h4.4l1.2.9-1.2.9H2.8z" };
  const CAR = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg" };
  const chiffre = c => '<svg class="rb-n" viewBox="0 0 10 18" aria-hidden="true" focusable="false">' + Object.keys(SEG).map(k => '<path d="' + SEG[k] + '"' + (CAR[c].includes(k) ? ' class="on"' : "") + "/>").join("") + "</svg>";
  const POINTS = '<svg class="rb-p" viewBox="0 0 3 18" aria-hidden="true" focusable="false"><circle cx="1.5" cy="5.5" r="1.2"/><circle cx="1.5" cy="12.5" r="1.2"/></svg>';
  // Deux câbles, violet et orange, rivetés sous la pancarte et enfichés dans le boîtier.
  const FILS = '<svg class="rb-f" viewBox="0 0 30 16" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M9 2C9 8 12 9 12 14" fill="none" stroke="#26076D" stroke-width="2.4" stroke-linecap="round"/><path d="M21 2C21 8 18 9 18 14" fill="none" stroke="#26076D" stroke-width="3.8" stroke-linecap="round"/><path d="M21 2C21 8 18 9 18 14" fill="none" stroke="#EC7739" stroke-width="2" stroke-linecap="round"/><rect x="6.5" y=".6" width="5" height="3" rx="1" fill="#26076D"/><rect x="18.5" y=".6" width="5" height="3" rx="1" fill="#26076D"/><rect x="10" y="12.2" width="4" height="3.8" rx=".8" fill="#26076D"/><rect x="16" y="12.2" width="4" height="3.8" rx=".8" fill="#26076D"/></svg>';

  const st = document.createElement("style");
  st.textContent = `
.pm-s.rb-porte{position:relative}
.rb{--cab:9px;display:inline-flex;align-items:center;box-sizing:border-box;padding:3px;background:#ECD567;border:2px solid var(--line,#26076D);border-radius:7px;box-shadow:2px 2px 0 var(--shadow,rgba(38,7,109,.35));font-style:normal;white-space:nowrap;text-transform:none}
.pm-s>.rb{position:absolute;z-index:1;left:50%;top:100%;margin-top:calc(var(--cab) + 2px);transform:translateX(-50%)}
.rb-f{position:absolute;left:50%;bottom:100%;width:30px;height:calc(var(--cab) + 7px);margin:0 0 -2px -15px;overflow:visible}
.rb-e{display:inline-flex;align-items:center;gap:1px;padding:2px 3px;background:#26076D;border-radius:3px;box-shadow:inset 0 1px 2px rgba(0,0,0,.45)}
.rb-n{display:block;width:9px;height:16px}.rb-p{display:block;width:3px;height:16px}
.rb-n path{fill:transparent}.rb-n path.on{fill:#FFFBF2;stroke:#FFFBF2;stroke-width:.7;stroke-linejoin:round}.rb-p circle{fill:#FFFBF2}
.rb:not(.rb-tic) .rb-p circle{opacity:.2}
.rb.rb-m{animation:rbTremble .25s ease-in-out}
.rb.rb-m.rb-tic{animation:rbTremble2 .25s ease-in-out}
.rb.rb-x .rb-e{animation:rbAlerte .5s steps(1) infinite}
.rb.rb-ok{display:inline-block;margin-top:4px;padding:3px 8px 4px;color:#26076D;font:700 .66rem/1.2 var(--mono,monospace);letter-spacing:.06em;text-transform:uppercase;rotate:-3deg;animation:rbOk .5s ease-out both}
.pm a.rb-fin2 .rb{transition:opacity .6s;opacity:0}
.pm a{position:relative}
.pm a.rb-boum .pm-d{animation:rbSecousse .45s ease-in-out}
.rb-bx{position:absolute;z-index:3;width:0;height:0;pointer-events:none}
.rb-bx i{position:absolute;left:0;top:0;display:block}
.rb-ec{width:70px;height:70px;margin:-35px 0 0 -35px;border-radius:50%;background:radial-gradient(circle,#fff 0 18%,#FFF39A 32%,rgba(236,213,103,.75) 48%,rgba(236,119,57,.35) 62%,rgba(236,119,57,0) 72%);animation:rbEclair .6s ease-out both}
.rb-mo{width:9px;height:6px;margin:-3px 0 0 -4.5px;background:#ECD567;border:1.5px solid #26076D;border-radius:2px;animation:rbVol .8s cubic-bezier(.2,.7,.4,1) both}
.rb-go{width:8px;height:11px;margin:-5.5px 0 0 -4px;animation:rbVol .95s cubic-bezier(.15,.75,.35,1) both}
.rb-go svg{display:block;width:100%;height:100%}
.rb-mo.rouge{background:#26076D}.rb-mo.fil{width:12px;height:2.5px;border:0;background:#26076D}.rb-mo.fil.b{background:#EC7739}
.pm a.rb-fin .pm-s{transition:opacity .6s,transform .6s cubic-bezier(.3,.6,.5,1);opacity:0;transform:translate(-26px,-30px) rotate(-38deg)}
/* rubalise coupée net au milieu par l'explosion : chaque moitié pivote sur son bout et tombe */
.pm-r.rb-cg{clip-path:polygon(-5% -50%,51% -50%,48% 150%,-5% 150%);transform-origin:4% 50%;animation:rbChuteG 1.1s cubic-bezier(.4,0,.7,.5) forwards}
.pm-r.rb-cd{clip-path:polygon(52% -50%,105% -50%,105% 150%,49% 150%);transform-origin:96% 50%;animation:rbChuteD 1.2s cubic-bezier(.4,0,.7,.5) .05s forwards}
@keyframes rbChuteG{0%{transform:rotate(-17deg)}35%{transform:rotate(38deg);translate:0 4px}75%{opacity:1}100%{transform:rotate(72deg);translate:-6px 70px;opacity:0}}
@keyframes rbChuteD{0%{transform:rotate(-17deg)}35%{transform:rotate(-72deg);translate:0 4px}75%{opacity:1}100%{transform:rotate(-104deg);translate:6px 70px;opacity:0}}
.rb.rb-ok.rb-pop{animation:rbOk .45s ease-out .3s both}
@keyframes rbSecousse{15%{translate:-4px 2px;rotate:-6deg}35%{translate:4px -2px;rotate:5deg}55%{translate:-3px 1px;rotate:-3deg}75%{translate:2px 0;rotate:2deg}}
@keyframes rbEclair{0%{opacity:0;scale:.2}25%{opacity:1}100%{opacity:0;scale:1.6}}
@keyframes rbVol{0%{opacity:1;translate:0 0;rotate:0}70%{opacity:1}100%{opacity:0;translate:var(--dx) var(--dy);rotate:var(--r)}}
@keyframes rbTremble{25%{translate:-1px 0}75%{translate:1px 0}}
@keyframes rbTremble2{25%{translate:1px 0}75%{translate:-1px 0}}
@keyframes rbAlerte{50%{background:#9A3A12}}
@keyframes rbOk{0%{scale:.6}70%{scale:1.15}100%{scale:1}}
@media(min-width:861px) and (max-width:1100px){.rb{--cab:7px;padding:2px}.rb-n{width:7px;height:12px}.rb-p{width:2.5px;height:12px}.rb.rb-ok{padding:2px 4px;font-size:.54rem;letter-spacing:0}}
@media(max-width:560px){.rb{--cab:6px;padding:2px;border-width:1.5px;border-radius:5px;box-shadow:1.5px 1.5px 0 var(--shadow,rgba(38,7,109,.35))}.rb-e{padding:1px 2px;gap:.5px}.rb-n{width:6px;height:11px}.rb-p{width:2px;height:11px}.rb-f{width:22px;margin-left:-11px}.rb.rb-ok{margin-top:2px;padding:2px 4px;font-size:.5rem;letter-spacing:0;border-width:1.5px;border-radius:6px}}
@media(prefers-reduced-motion:reduce){.rb.rb-m,.rb.rb-m.rb-tic,.rb.rb-x .rb-e,.rb.rb-ok,.rb.rb-ok.rb-pop,.pm a.rb-boum .pm-d{animation:none}.rb-bx,.pm-r.rb-cg,.pm-r.rb-cd{display:none}.rb .rb-p circle{opacity:1!important}.pm a.rb-fin .pm-s,.pm a.rb-fin .pm-r,.pm a.rb-fin2 .rb{transition:none}}`;

  const montres = [];
  let pose = false, bat = false, commun = 0;
  const lancer = () => { if (!bat) { bat = true; battre(); } };
  const minuteur = (a, s, fin, id) => {
    const m = document.createElement("em");
    m.className = "rb";
    m.setAttribute("role", "timer"); // pas d'annonce vocale à chaque seconde : role timer est silencieux par défaut
    s.classList.add("rb-porte"); // le boîtier pend sous la pancarte, branché sur elle, et se balance avec elle
    s.appendChild(m);
    const w = { a, m, fin, id, s, lu: "" };
    montres.push(w);
    if (bat) afficher(w, Date.now()); else lancer();
  };
  // Rattrapage : on redessine pancarte (et rubalise) et l'on rejoue les dernières secondes, une fois la pièce visible.
  const rattraper = (a, id) => {
    const go = () => {
      if (a.querySelector(".rb")) return;
      const s = document.createElement("em");
      s.className = "pm-s";
      s.textContent = PANCARTE[id];
      (a.querySelector("small") || a.lastChild).insertAdjacentElement("afterend", s);
      const d = a.querySelector(".pm-d");
      if (RUBAN[id] && d && !d.querySelector(".pm-r")) d.insertAdjacentHTML("beforeend", '<span class="pm-r"></span>');
      // plusieurs pièces à rattraper (le 1er décembre) : elles explosent ensemble si elles arrivent à moins de trois secondes d'écart
      const t = Date.now();
      if (!commun || commun - t < 2000) commun = t + REJEU * 1000 - 50;
      minuteur(a, s, commun, id);
    };
    const pret = () => !a.hidden && !a.classList.contains("att") && a.offsetParent !== null;
    if (!("IntersectionObserver" in window)) return go();
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && pret()) { io.disconnect(); clearInterval(t); go(); } }, { threshold: 0.6 });
    // la pièce peut n'apparaître qu'après la réponse du serveur : on réobserve tant qu'elle est en attente
    let n = 0;
    const t = setInterval(() => { if (pret()) { io.unobserve(a); io.observe(a); } if (++n > 400) { clearInterval(t); io.disconnect(); } }, 300);
    io.observe(a);
  };
  // Pour ouverture.js : reste-t-il, sur cet appareil, un minuteur du jour à faire sauter en rattrapage (pièce ouverte
  // depuis moins de 48 h, explosion jamais vue) ? Lu dans la clé du navigateur, donc juste avant même la pose des minuteurs.
  window.PharmacoRebours = { attente: () => { const v = vus(), t = Date.now(); return Boolean(v) && Object.keys(OUVRE).some(id => { const fin = instant(OUVRE[id]); return !v[id] && t >= fin && t < fin + RATTRAPAGE; }); } };
  const poser = () => {
    if (pose) return;
    const nav = document.querySelector("nav.pm:not(.pm-haut)");
    if (!nav) return;
    pose = true;
    document.head.appendChild(st);
    const v = vus();
    Object.keys(OUVRE).forEach(id => {
      const a = nav.querySelector('a[data-page="' + id + '"]');
      if (!a) return;
      const s = a.querySelector(".pm-s"), fin = instant(OUVRE[id]), t = Date.now();
      if (s && t < fin) return minuteur(a, s, fin, id);
      // pièce ouverte (le menu n'a plus mis de pancarte) depuis moins de 48 h et explosion jamais vue sur cet appareil
      if (!s && v && !v[id] && t >= fin && t < fin + RATTRAPAGE) rattraper(a, id);
    });
  };

  const PART = [["#26076D", 1], ["#ECD567", 1], ["#EC7739", 1], ["#B9A6F0", 1], ["#ECD567", 1], ["#26076D", 1], ["#EC7739", 1], ["#FFFBF2", 1], ["#ECD567", 1], ["#26076D", 1], ["#EC7739", 1], ["#B9A6F0", 1]];
  const GOUTTE = c => '<svg viewBox="0 0 10 14" aria-hidden="true"><path d="M5 .5C7 4 9 6.3 9 9a4 4 0 0 1-8 0C1 6.3 3 4 5 .5z" fill="' + c + '" stroke="#26076D" stroke-width="1"/></svg>';
  const exploser = w => {
    const a = w.a, m = w.m, ra = a.getBoundingClientRect(), rm = m.getBoundingClientRect();
    const bx = document.createElement("span");
    bx.className = "rb-bx";
    bx.style.left = (rm.left - ra.left + rm.width / 2) + "px";
    bx.style.top = (rm.top - ra.top + rm.height / 2) + "px";
    const al = (x, y) => x + Math.random() * (y - x);
    let h = '<i class="rb-ec"></i>';
    ["", "rouge", "", "fil", "fil b", "rouge", ""].forEach((c, i) => { const g = (i / 7) * 6.283 + al(-.3, .3), d = al(22, 40); h += '<i class="rb-mo ' + c + '" style="--dx:' + (Math.cos(g) * d).toFixed(0) + "px;--dy:" + (Math.sin(g) * d + 14).toFixed(0) + "px;--r:" + al(-300, 300).toFixed(0) + 'deg"></i>'; });
    PART.forEach(([c], i) => { const g = (i / PART.length) * 6.283 + al(-.25, .25), d = al(34, 62); h += '<i class="rb-go" style="--dx:' + (Math.cos(g) * d).toFixed(0) + "px;--dy:" + (Math.sin(g) * d - 10).toFixed(0) + "px;--r:" + al(-200, 200).toFixed(0) + 'deg;animation-delay:' + al(0, .08).toFixed(2) + 's">' + GOUTTE(c) + "</i>"; });
    bx.innerHTML = h;
    a.appendChild(bx);
    a.classList.add("rb-boum", "rb-fin");
    // le boîtier quitte la pancarte (qui s'envole) et devient l'étiquette « Libéré » sous elle
    if (w.s && w.s.contains(m)) { w.s.style.marginBottom = ""; w.s.insertAdjacentElement("afterend", m); }
    m.className = "rb rb-ok rb-pop";
    m.textContent = "Libéré";
    setTimeout(() => bx.remove(), 1200);
    setTimeout(() => a.classList.remove("rb-boum"), 500);
  };
  const ouvrir = w => {
    marquer(w.id);
    try { window.dispatchEvent(new CustomEvent("pm-rebours-ouvert", { detail: { id: w.id } })); } catch (e) {} // ouverture.js enchaîne après l'explosion
    w.m.setAttribute("aria-label", "Ouvert");
    const a = w.a;
    if (a.dataset.ferme) { delete a.dataset.ferme; a.removeAttribute("aria-disabled"); }
    // la rubalise est coupée en deux moitiés qui tombent chacune de son côté
    a.querySelectorAll(".pm-r").forEach(r => { r.insertAdjacentHTML("afterend", '<span class="pm-r rb-cg"></span><span class="pm-r rb-cd"></span>'); r.remove(); });
    exploser(w);
    setTimeout(() => { a.querySelectorAll(".pm-s").forEach(e => e.remove()); }, 800);
    setTimeout(() => { a.querySelectorAll(".pm-r").forEach(e => e.remove()); }, 1400);
    setTimeout(() => {
      a.classList.add("rb-fin2");
      setTimeout(() => { a.querySelectorAll(".rb").forEach(e => e.remove()); a.classList.remove("rb-fin", "rb-fin2"); }, 700);
    }, 2600);
  };

  const battre = () => {
    const t = Date.now();
    montres.forEach(w => afficher(w, t));
    if (montres.some(w => !w.ok)) setTimeout(battre, 1000 - (Date.now() % 1000) + 5); else bat = false;
  };
  function afficher(w, t) {
      if (w.ok) return;
      const r = Math.ceil((w.fin - t) / 1000);
      if (r <= 0) { w.ok = true; return ouvrir(w); }
      const j = Math.floor(r / 86400), h = Math.floor(r / 3600) % 24, mn = Math.floor(r / 60) % 60, s = r % 60;
      // Comme une bombe : heures, minutes, secondes ; les heures comptent les jours (38:00:00 pour 1 jour 14 h).
      w.m.innerHTML = FILS + '<span class="rb-e">' + [Math.floor(r / 3600), mn, s].map(v => [...deux(v)].map(chiffre).join("")).join(POINTS) + "</span>";
      w.m.classList.toggle("rb-tic", s % 2 === 0); // les deux-points battent la seconde
      w.m.classList.toggle("rb-m", r <= 60);
      w.m.classList.toggle("rb-x", r <= 10);
      // place réservée sous la pancarte pour le câble et le boîtier (qui pend hors du flux)
      const place = Math.ceil(w.m.offsetHeight + parseFloat(getComputedStyle(w.m).marginTop) + 4) + "px";
      if (w.s.style.marginBottom !== place) w.s.style.marginBottom = place;
      // Libellé lu par les lecteurs d'écran, mis à jour à la minute seulement.
      const lu = "Ouverture dans " + (j ? j + (j > 1 ? " jours " : " jour ") : "") + (h || j ? h + " h " : "") + (r < 60 ? s + " s" : mn + " min");
      if (lu !== w.lu) { w.lu = lu; w.m.setAttribute("aria-label", lu); w.m.title = lu; }
  }

  // Le menu est dessiné par menu.js (chargé juste avant) ; on l'attend un instant s'il n'est pas encore là.
  poser();
  if (!pose) { let n = 0; const i = setInterval(() => { poser(); if (pose || ++n > 50) clearInterval(i); }, 100); }
})();
