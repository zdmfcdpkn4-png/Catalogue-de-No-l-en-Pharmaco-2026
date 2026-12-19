/* Cartes du sapin en grand, inclinées et brillantes (demande du pharmacien, 12 décembre) : la carte agrandie du sapin (`.bdz`,
   ouverte par avCaZ d'index.html : cartes du booster de l'enquête, tamponnées ou non) penche sous la souris, sous le doigt
   glissé de côté (le glissement vertical reste le défilement) et avec l'appareil qu'on penche, un reflet la balaie, et le
   tampon comme le texte posés dessus se décalent un peu (parallaxe), comme la carte en grand du classeur d'enquête
   (enquete.js, `incliner`). Après l'ouverture d'un booster (film terminé, cartes retournées), la première carte passe
   d'elle-même en grand ; les flèches font défiler les autres.
   Propre au site : rien n'est écrit dans index.html hors la ligne de script ; ce fichier lit son balisage (`.bdz`, `.bdc`,
   `.carte`, `.tp`, `.ct`, `.ap-bo`, `.ap-ca`, `[data-bo]`) et appelle sa fonction avCaZ : à garder accordés.
   Mouvement réduit : pas d'inclinaison ni de reflet, pas d'ouverture automatique. Carte doublée (`.zz`) : à plat.
   Aucun appel serveur. Sans ce fichier, la carte en grand reste à plat et s'ouvre au toucher, comme avant. */
(() => {
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
  const calme = () => { try { return matchMedia("(prefers-reduced-motion:reduce)").matches; } catch (e) { return false; } };
  const st = document.createElement("style");
  st.textContent = `
.bdz .bdc{perspective:900px}
.bdz .carte.cr{filter:none;transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) scale(var(--sc,1));will-change:transform;touch-action:pan-y}
.bdz .carte.cr>img{box-shadow:calc(var(--ox,0)*-18px) calc(14px + var(--oy,0)*16px) 34px rgba(0,0,0,.5)}
.bdz .carte.cr .tp{translate:calc(var(--ox,0)*-8px) calc(var(--oy,0)*-8px);text-shadow:0 1px 0 rgba(255,255,255,.35);box-shadow:calc(var(--ox,0)*-5px) calc(3px + var(--oy,0)*4px) 6px rgba(0,0,0,.28)}
.bdz .carte.cr .ct{translate:calc(var(--ox,0)*-3px) calc(var(--oy,0)*-3px)}
.cr-gl{position:absolute;inset:0;z-index:3;border-radius:4.5% / 3%;pointer-events:none;opacity:var(--go,0);transition:opacity .45s;mix-blend-mode:screen;background:radial-gradient(circle at var(--gx,50%) var(--gy,30%),rgba(255,255,255,.5),rgba(255,255,255,0) 42%),linear-gradient(115deg,rgba(255,255,255,0) 32%,rgba(255,214,120,.3) 44%,rgba(150,225,255,.26) 54%,rgba(255,255,255,0) 66%) var(--gx,50%) var(--gy,50%)/240% 240% no-repeat}
.bdz .bdc.zz .cr-gl{display:none}
.cr-gy{display:block;min-height:44px;margin:12px auto 0;padding:8px 14px;border:2px solid #ECD567;border-radius:999px;font:inherit;font-weight:800;background:none;color:#FFFBF2;cursor:pointer}`;
  document.head.appendChild(st);

  // L'inclinaison d'une carte (k) dans son cadre (b, `.bdc`). Rend la fonction qui retire les écoutes.
  let gyroOk = false;
  function incliner(k, b) {
    const MAX = 13, borne = v => Math.max(-1, Math.min(1, v)), gl = document.createElement("span");
    gl.className = "cr-gl"; gl.setAttribute("aria-hidden", "true"); k.appendChild(gl); k.classList.add("cr");
    let doigt = null, glisse = 0, base = null, recu = false, bouton = null, minuterie = 0;
    const double = () => b.classList.contains("zz");
    // Mouvement lissé (demande du pharmacien, 19 décembre, même recette que la carte du classeur) : les gestes ne donnent
    // qu'une cible, une boucle d'images en rapproche la carte ; angle, ombres, parallaxe et reflet ne changent pas.
    let cx = 0, cy = 0, cs = 0, tx = 0, ty = 0, boucle = 0, t0 = 0, cadre = null;
    const ecrire = () => {
      const S = k.style; S.setProperty("--ry", (cx * MAX).toFixed(2) + "deg"); S.setProperty("--rx", (-cy * MAX).toFixed(2) + "deg"); S.setProperty("--ox", cx.toFixed(3)); S.setProperty("--oy", cy.toFixed(3));
      S.setProperty("--gx", ((cx + 1) * 50).toFixed(1) + "%"); S.setProperty("--gy", ((cy + 1) * 50).toFixed(1) + "%"); S.setProperty("--go", tx || ty ? "1" : "0"); S.setProperty("--sc", (1 + .03 * cs).toFixed(4));
    };
    const image = t => {
      const dt = Math.min(64, t0 ? t - t0 : 16); t0 = t;
      const f = 1 - Math.exp(-dt / (tx || ty ? 70 : 105)), ts = tx || ty ? 1 : 0; // suit vite le geste, revient plus doucement à plat
      cx += (tx - cx) * f; cy += (ty - cy) * f; cs += (ts - cs) * f;
      if (Math.abs(tx - cx) < .002 && Math.abs(ty - cy) < .002 && Math.abs(ts - cs) < .004) { cx = tx; cy = ty; cs = ts; boucle = 0; t0 = 0; ecrire(); return; }
      ecrire(); boucle = requestAnimationFrame(image);
    };
    const poser = (px, py) => { tx = px; ty = py; if (!boucle) boucle = requestAnimationFrame(image); };
    const repos = () => { doigt = null; cadre = null; poser(0, 0); };
    const suivre = ev => {
      if (double()) return repos();
      if (ev.pointerType !== "mouse" && doigt === null) return;
      const r = cadre || (cadre = k.getBoundingClientRect()); // mesuré une fois par geste
      if (doigt && Math.hypot(ev.clientX - doigt.x, ev.clientY - doigt.y) > 10) glisse = Date.now();
      poser(borne((ev.clientX - r.left) / r.width * 2 - 1), borne((ev.clientY - r.top) / r.height * 2 - 1));
    };
    k.addEventListener("pointerdown", ev => { if (ev.pointerType !== "mouse") { doigt = { x: ev.clientX, y: ev.clientY }; suivre(ev); } });
    k.addEventListener("pointermove", suivre);
    ["pointerleave", "pointerup", "pointercancel"].forEach(t => k.addEventListener(t, repos));
    // Un doigt qui a fait pencher la carte ne la double pas en se relevant.
    k.addEventListener("click", ev => { if (Date.now() - glisse < 400) { ev.stopPropagation(); ev.preventDefault(); } else if (!double()) repos(); }, true);
    // L'appareil qu'on penche : écart avec sa position à l'ouverture de la carte.
    const penche = ev => {
      if (ev.beta === null || ev.gamma === null) return;
      recu = true; if (bouton) { bouton.remove(); bouton = null; }
      if (doigt || double()) return;
      if (!base) base = { b: ev.beta, g: ev.gamma };
      poser(borne((ev.gamma - base.g) / 22), borne((ev.beta - base.b) / 22));
    };
    const DO = window.DeviceOrientationEvent;
    let tactile = false; try { tactile = matchMedia("(pointer:coarse)").matches; } catch (e) {}
    if (DO && tactile) {
      window.addEventListener("deviceorientation", penche);
      // iPhone et iPad : rien n'arrive sans l'accord du joueur, demandé dans son geste, par un bouton sous la carte.
      if (typeof DO.requestPermission === "function" && !gyroOk) minuterie = setTimeout(() => {
        if (recu || !k.isConnected) return;
        bouton = document.createElement("button"); bouton.type = "button"; bouton.className = "cr-gy"; bouton.textContent = "Incliner la carte en penchant l'appareil";
        bouton.addEventListener("click", ev => { ev.stopPropagation(); const x = bouton; bouton = null; DO.requestPermission().then(r => { gyroOk = r === "granted"; }).catch(() => {}).then(() => x.remove()); });
        b.insertAdjacentElement("afterend", bouton);
      }, 700);
    }
    return () => { clearTimeout(minuterie); cancelAnimationFrame(boucle); window.removeEventListener("deviceorientation", penche); if (bouton) bouton.remove(); };
  }

  // La carte en grand du moment : habillée à son arrivée, déshabillée quand une autre la remplace ou que le zoom se ferme.
  let vue = null, fin = null;
  function voir() {
    const b = document.querySelector(".bdz .bdc"), k = b && b.querySelector(":scope > .carte");
    if (k === vue) return;
    if (fin) { fin(); fin = null; }
    vue = k || null;
    if (k && !calme()) fin = incliner(k, b);
  }

  // Après l'ouverture d'un booster : sa première carte passe en grand dès que le film est fini et les cartes retournées.
  let guet = 0, limite = 0;
  function guetter() {
    limite = Date.now() + 90000;
    if (guet) return;
    guet = setInterval(() => {
      if (Date.now() > limite) { clearInterval(guet); guet = 0; return; }
      const a = document.querySelector(".ap-bo .ap-ca.fin:not([data-cr])"), s = a && a.querySelector(".cas");
      if (!s || !s.getClientRects().length || !s.querySelector(".carte:not(.dos)") || document.querySelector(".av-pl,.bdz")) return; // booster hors de l'écran (page quittée) : rien
      a.setAttribute("data-cr", "1"); clearInterval(guet); guet = 0;
      setTimeout(() => { if (s.isConnected && s.getClientRects().length && !document.querySelector(".av-pl,.bdz") && typeof window.avCaZ === "function") { try { window.avCaZ(s, 0); } catch (e) {} } }, 900);
    }, 300);
  }
  function scruter() {
    voir();
    if (!calme() && document.querySelector(".ap-bo .ap-ca[data-plv]:not(.fin)")) guetter(); // un booster vient de s'ouvrir sur son film
  }
  new MutationObserver(scruter).observe(document.body, { childList: true, subtree: true });
  scruter();
})();
