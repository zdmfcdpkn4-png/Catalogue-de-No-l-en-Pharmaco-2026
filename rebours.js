/* Mini comptes à rebours du menu : sous la pancarte d'une page pas encore ouverte (« En quarantaine », « En attente de
   libération », « Dossier sous scellé », « Jury sous hotte »), une minuterie de hotte égrène le temps jusqu'à l'ouverture.
   Propre au site Vercel, chargé après menu.js. Simple affichage : la barrière reste le serveur, aucun appel ni écriture.
   Heure de Paris quel que soit le fuseau de l'appareil. À zéro, la minuterie annonce « Libéré », puis pancarte, rubalise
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
  const SABLIER = '<svg viewBox="0 0 12 16" aria-hidden="true" focusable="false"><path d="M1.5 1h9M1.5 15h9M2.5 1c0 4 3.5 5 3.5 7S2.5 11 2.5 15M9.5 1c0 4-3.5 5-3.5 7s3.5 3 3.5 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path class="rb-g" d="M4 4.2h4L6 7.2z M6 10.6l2.6 3.4H3.4z" fill="currentColor"/></svg>';

  const st = document.createElement("style");
  st.textContent = `
.rb{display:inline-flex;align-items:center;gap:4px;box-sizing:border-box;max-width:calc(100% - 6px);margin-top:4px;padding:2px 6px 2px 5px;background:#26076D;color:#ECD567;border:2px solid var(--line,#26076D);border-radius:6px;box-shadow:2px 2px 0 var(--shadow,rgba(38,7,109,.35)),inset 0 0 0 1px rgba(236,213,103,.25);font:700 .68rem/1.15 var(--mono,ui-monospace,monospace);font-style:normal;font-variant-numeric:tabular-nums;letter-spacing:.02em;white-space:nowrap;transform:rotate(2deg)}
.pm a:nth-child(odd) .rb{transform:rotate(-2deg)}
.rb svg{flex:none;width:8px;height:11px;animation:rbTour 4s ease-in-out infinite}
.rb-j{color:#FFFBF2}
.rb.rb-h{background:#ECD567;color:#26076D}.rb.rb-h .rb-j{color:#26076D}
.rb.rb-m{animation:rbPouls 1s ease-in-out infinite}
.rb.rb-ok{background:#3E9B76;color:#FFFBF2;letter-spacing:.06em;text-transform:uppercase;animation:rbOk .5s ease-out both}
.rb.rb-ok svg{display:none}
.pm a.rb-fin .pm-s,.pm a.rb-fin .pm-r,.pm a.rb-fin .rb{transition:opacity .6s,transform .6s;opacity:0}
.pm a.rb-fin .pm-r{transform:rotate(-17deg) translateY(-12px)}
@keyframes rbTour{0%,40%{transform:rotate(0)}50%,90%{transform:rotate(180deg)}100%{transform:rotate(360deg)}}
@keyframes rbPouls{50%{box-shadow:2px 2px 0 var(--shadow,rgba(38,7,109,.35)),0 0 0 4px rgba(236,119,57,.55)}}
@keyframes rbOk{0%{scale:.6}70%{scale:1.15}100%{scale:1}}
@media(min-width:861px) and (max-width:1100px){.rb{padding:2px 4px;font-size:.58rem;gap:3px}}
@media(max-width:560px){.rb{margin-top:2px;padding:1px 3px;gap:2px;border-width:1.5px;border-radius:5px;font-size:.5rem;letter-spacing:0;box-shadow:1.5px 1.5px 0 var(--shadow,rgba(38,7,109,.35))}.rb svg{width:6px;height:8px}.rb.rb-long .rb-pc{display:none}.rb.rb-long .rb-tl{display:inline}}
.rb-tl{display:none}
@media(prefers-reduced-motion:reduce){.rb svg,.rb.rb-m,.rb.rb-ok{animation:none}.pm a.rb-fin .pm-s,.pm a.rb-fin .pm-r,.pm a.rb-fin .rb{transition:none}}`;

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
      // Plus d'un jour : sur téléphone, « 1j 14h » (sans les secondes, qui ne tiendraient pas) ; ailleurs, « 1j 14:00:00 ».
      const txt = (j ? '<span class="rb-j">' + j + "j</span> " : "") + '<span class="rb-pc">' + deux(h) + ":" + deux(mn) + ":" + deux(s) + "</span>" + (j ? '<span class="rb-tl">' + h + "h</span>" : "");
      if (txt !== w.txt) { w.txt = txt; w.m.innerHTML = SABLIER + "<span>" + txt + "</span>"; }
      w.m.classList.toggle("rb-long", j > 0);
      w.m.classList.toggle("rb-h", r <= 3600);
      w.m.classList.toggle("rb-m", r <= 60);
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
