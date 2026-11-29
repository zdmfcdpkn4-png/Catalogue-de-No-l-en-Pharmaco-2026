/* Mini comptes à rebours du menu : sous la pancarte d'une page pas encore ouverte (« En quarantaine », « En attente de
   libération », « Dossier sous scellé », « Jury sous hotte »), un minuteur de bombe (afficheur rouge à sept segments) égrène le temps jusqu'à l'ouverture.
   Propre au site Vercel, chargé après menu.js. Simple affichage : la barrière reste le serveur, aucun appel ni écriture.
   Heure de Paris quel que soit le fuseau de l'appareil. À zéro, le minuteur annonce « Libéré », puis pancarte, rubalise
   et minuterie tombent sans rechargement (le menu ne les dessine plus au chargement suivant).
   Les dates sont celles du champ « ouvre » de PAGES dans menu.js : les garder accordées. Une pièce sans pancarte dans le
   menu (date passée, pancarte retirée, pièce masquée pour le groupe restreint) n'a pas de minuterie. */
(() => {
  const OUVRE = { sapin: "2026-12-01T00:00", pharmacogames: "2026-12-01T00:00", enquete: "2026-12-01T00:00", vote: "2026-12-02T00:00" };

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
  const FILS = '<svg class="rb-f" viewBox="0 0 40 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M3 10C5 1 14 0 20 4S34 9 37 10" fill="none" stroke="#E5332A" stroke-width="2.2" stroke-linecap="round"/><path d="M6 10C10 4 16 2 23 6S33 9 35 10" fill="none" stroke="#2E7BD6" stroke-width="2.2" stroke-linecap="round"/></svg>';

  const st = document.createElement("style");
  st.textContent = `
.rb{position:relative;display:inline-flex;align-items:center;gap:4px;box-sizing:border-box;max-width:calc(100% - 4px);margin-top:9px;padding:3px 5px 3px 4px;background:linear-gradient(#3a3a40,#1d1d22);border:2px solid var(--line,#26076D);border-radius:5px;box-shadow:2px 2px 0 var(--shadow,rgba(38,7,109,.35));font-style:normal;white-space:nowrap;transform:rotate(2deg)}
.pm a:nth-child(odd) .rb{transform:rotate(-2deg)}
.rb-f{position:absolute;left:10%;right:10%;bottom:100%;width:80%;height:7px;overflow:visible}
.rb-l{flex:none;width:5px;height:5px;border-radius:50%;background:#5a1210;box-shadow:inset 0 0 0 1px rgba(0,0,0,.4)}
.rb-e{display:inline-flex;align-items:center;gap:1px;padding:1px 3px;background:#120404;border-radius:2px;box-shadow:inset 0 1px 3px rgba(0,0,0,.9)}
.rb-n{display:block;width:8px;height:14px}.rb-p{display:block;width:3px;height:14px}
.rb-n path{fill:rgba(255,59,48,.13)}.rb-n path.on,.rb-p circle{fill:#FF3B30;filter:drop-shadow(0 0 1.5px rgba(255,70,50,.9))}
.rb.rb-tic .rb-l{background:#FF3B30;box-shadow:0 0 6px 2px rgba(255,59,48,.85)}
.rb:not(.rb-tic) .rb-p circle{opacity:.18}
.rb.rb-m{animation:rbTremble .25s ease-in-out}
.rb.rb-m.rb-tic{animation:rbTremble2 .25s ease-in-out}
.rb.rb-x .rb-e{animation:rbAlerte .5s steps(1) infinite}
.rb.rb-ok{gap:0;padding:3px 8px;background:#3E9B76;color:#FFFBF2;font:700 .66rem/1.2 var(--mono,monospace);letter-spacing:.06em;text-transform:uppercase;animation:rbOk .5s ease-out both}
.pm a.rb-fin .pm-s,.pm a.rb-fin .pm-r,.pm a.rb-fin .rb{transition:opacity .6s,transform .6s;opacity:0}
.pm a.rb-fin .pm-r{transform:rotate(-17deg) translateY(-12px)}
@keyframes rbTremble{25%{translate:-1px 0}75%{translate:1px 0}}
@keyframes rbTremble2{25%{translate:1px 0}75%{translate:-1px 0}}
@keyframes rbAlerte{50%{background:#5a0d08}}
@keyframes rbOk{0%{scale:.6}70%{scale:1.15}100%{scale:1}}
@media(min-width:861px) and (max-width:1100px){.rb{gap:3px;padding:2px 3px}.rb-n{width:6px;height:11px}.rb-p{height:11px}}
@media(max-width:560px){.rb{gap:2px;margin-top:7px;padding:2px 2px 2px 3px;border-width:1.5px;border-radius:4px;box-shadow:1.5px 1.5px 0 var(--shadow,rgba(38,7,109,.35))}.rb-l{width:3px;height:3px}.rb-e{padding:1px 2px;gap:.5px}.rb-n{width:5px;height:9px}.rb-p{width:2px;height:9px}.rb-f{height:5px}.rb.rb-ok{padding:2px 4px;font-size:.5rem;letter-spacing:0}}
@media(prefers-reduced-motion:reduce){.rb.rb-m,.rb.rb-m.rb-tic,.rb.rb-x .rb-e,.rb.rb-ok{animation:none}.rb .rb-p circle{opacity:1!important}.pm a.rb-fin .pm-s,.pm a.rb-fin .pm-r,.pm a.rb-fin .rb{transition:none}}`;

  const montres = [];
  let pose = false;
  const poser = () => {
    if (pose) return;
    const nav = document.querySelector("nav.pm:not(.pm-haut)");
    if (!nav) return;
    pose = true;
    document.head.appendChild(st);
    Object.keys(OUVRE).forEach(id => {
      const a = nav.querySelector('a[data-page="' + id + '"]'), s = a && a.querySelector(".pm-s");
      if (!s) return;
      const fin = instant(OUVRE[id]);
      if (Date.now() >= fin) return;
      const m = document.createElement("em");
      m.className = "rb";
      m.setAttribute("role", "timer"); // pas d'annonce vocale à chaque seconde : role timer est silencieux par défaut
      s.insertAdjacentElement("afterend", m);
      montres.push({ a, m, fin, txt: "", lu: "" });
    });
    if (montres.length) battre();
  };

  const ouvrir = w => {
    w.m.className = "rb rb-ok";
    w.m.textContent = "Libéré";
    w.m.setAttribute("aria-label", "Ouvert");
    const a = w.a;
    if (a.dataset.ferme) { delete a.dataset.ferme; a.removeAttribute("aria-disabled"); }
    setTimeout(() => {
      a.classList.add("rb-fin");
      setTimeout(() => { a.querySelectorAll(".pm-s,.pm-r,.rb").forEach(e => e.remove()); a.classList.remove("rb-fin"); }, 700);
    }, 2400);
  };

  const battre = () => {
    const t = Date.now();
    montres.forEach(w => {
      if (w.ok) return;
      const r = Math.ceil((w.fin - t) / 1000);
      if (r <= 0) { w.ok = true; return ouvrir(w); }
      const j = Math.floor(r / 86400), h = Math.floor(r / 3600) % 24, mn = Math.floor(r / 60) % 60, s = r % 60;
      // Comme une bombe : heures, minutes, secondes ; les heures comptent les jours (38:00:00 pour 1 jour 14 h).
      w.m.innerHTML = FILS + '<span class="rb-l"></span><span class="rb-e">' + [Math.floor(r / 3600), mn, s].map(v => [...deux(v)].map(chiffre).join("")).join(POINTS) + "</span>";
      w.m.classList.toggle("rb-tic", s % 2 === 0); // voyant et deux-points battent la seconde
      w.m.classList.toggle("rb-m", r <= 60);
      w.m.classList.toggle("rb-x", r <= 10);
      // Libellé lu par les lecteurs d'écran, mis à jour à la minute seulement.
      const lu = "Ouverture dans " + (j ? j + (j > 1 ? " jours " : " jour ") : "") + (h || j ? h + " h " : "") + (r < 60 ? s + " s" : mn + " min");
      if (lu !== w.lu) { w.lu = lu; w.m.setAttribute("aria-label", lu); w.m.title = lu; }
    });
    if (montres.some(w => !w.ok)) setTimeout(battre, 1000 - (Date.now() % 1000) + 5);
  };

  // Le menu est dessiné par menu.js (chargé juste avant) ; on l'attend un instant s'il n'est pas encore là.
  poser();
  if (!pose) { let n = 0; const i = setInterval(() => { poser(); if (pose || ++n > 50) clearInterval(i); }, 100); }
})();
