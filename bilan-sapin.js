/* Bilan de conformité de la goutte du 18 (demandes du pharmacien, 18 décembre) : sous le test « quel joueur êtes-vous ? »
   (formulaire .ap-ts d'index.html, intact), le joueur identifié qui a répondu aux quatre questions trouve un bouton
   « Sceller ma réponse » (.bs-go). Le toucher envoie ses réponses au serveur (action « bilan » de /api/enigme :
   { rep: [0|1|2 x 4] }), qui en tire son profil avec la règle de la page et le compte dans la répartition anonyme du
   palmarès (onglet « Profils » du détail par famille, palmares-familles.js). Scellé : une seule fois (409 « deja »
   ensuite) ; le test se fige alors sur ses réponses (.bs-scel), sur tous ses appareils (champ « bilan.rep » de l'état, lu
   à l'ouverture de la goutte), et « Recommencer » s'efface. Sans joueur identifié, rien n'est proposé ni envoyé ; sans ce
   fichier, le test reste comme avant. « ?bilan=non » coupe tout. */
(() => {
  "use strict";
  if (/[?&]bilan=non\b/.test(location.search)) return;
  const API = "/api/enigme";
  const st = document.createElement("style");
  st.textContent = ".bs-z{margin:.7rem 0 0}.bs-n{margin:.5rem 0 0;font-size:.86rem;line-height:1.4;color:#26076D}.bs-n b{font-weight:800}.bs-n a{color:inherit}"
    + ".bs-go{display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:9px 18px;border:2.5px solid #26076D;border-radius:999px;background:#ECD567;color:#26076D;font:800 1rem var(--display,inherit);cursor:pointer;box-shadow:3px 3px 0 #26076D}"
    + ".bs-go:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #26076D}.bs-go[disabled]{opacity:.6;cursor:default}"
    + ".bs-tp{display:inline-block;margin-right:8px;padding:1px 8px;border:2px solid #1F7A4D;border-radius:6px;color:#1F7A4D;font:700 .74rem var(--mono,monospace);letter-spacing:.08em;text-transform:uppercase;transform:rotate(-3deg)}"
    + ".ap-ts.bs-scel label{cursor:default}.ap-ts.bs-scel button[type=reset]{display:none}";
  document.head.appendChild(st);
  const moi = () => { const A = window.PharmacoAcces, code = A && A.code && A.code(), id = code && A.identite && A.identite(); return id && id.pseudo ? { code, prenom: id.pseudo } : null; };
  const appel = async corps => { try { const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) }); return await r.json(); } catch (e) { return null; } };
  const zone = f => { let z = f.querySelector(".bs-z"); if (!z) { z = document.createElement("div"); z.className = "bs-z"; z.setAttribute("role", "status"); (f.querySelector(".ts-r") || f).after(z); } return z; };
  const reponses = f => [...f.querySelectorAll("fieldset")].map(g => { const c = g.querySelector("input:checked"); return c ? +c.value : -1; });
  // Test scellé : les réponses gardées par le serveur, figées, et le résultat de la page.
  function figer(f, rep) {
    const G = [...f.querySelectorAll("fieldset")];
    if (!Array.isArray(rep) || rep.length !== G.length) return;
    f.classList.add("bs-scel");
    G.forEach((g, i) => g.querySelectorAll("input").forEach(x => { x.checked = +x.value === rep[i]; }));
    const un = f.querySelector("input:checked"); if (un) un.dispatchEvent(new Event("change", { bubbles: true })); // la page affiche le profil
    f.querySelectorAll("input").forEach(x => { x.disabled = true; });
    zone(f).innerHTML = '<p class="bs-n"><span class="bs-tp">Bilan scellé</span><b>Votre profil compte au palmarès</b>, sans votre nom : <a href="#vote">Palmarès</a>, bouton « Détail par famille », dernier onglet, « Profils ».</p>';
  }
  function proposer(f) {
    if (f.classList.contains("bs-scel")) return;
    const z = zone(f), rep = reponses(f), qui = moi();
    if (!qui || !rep.length || rep.some(x => !(x >= 0 && x <= 2))) { z.innerHTML = ""; return; }
    if (z.querySelector(".bs-go")) return;
    z.innerHTML = '<button type="button" class="bs-go">Sceller ma réponse</button><p class="bs-n">Scellée, elle ne se modifie plus : votre profil rejoint la répartition de l\'équipe au palmarès, sans votre nom.</p>';
  }
  async function sceller(f, b) {
    const qui = moi(), rep = reponses(f);
    if (!qui || rep.some(x => !(x >= 0 && x <= 2))) return;
    b.disabled = true; b.textContent = "Scellement…";
    const j = await appel(Object.assign({ action: "bilan", rep }, qui));
    if (!f.isConnected) return;
    if (j && j.bilan && Array.isArray(j.bilan.rep)) return figer(f, j.bilan.rep); // scellé à l'instant, ou déjà scellé ailleurs (409 « deja »)
    b.disabled = false; b.textContent = "Sceller ma réponse";
    const n = zone(f).querySelector(".bs-n"); if (n) n.textContent = "Le serveur ne répond pas : réessayez dans un instant.";
  }
  // À la pose du test dans la goutte : déjà scellé (sur cet appareil ou un autre) ?
  async function poser(f) {
    f.dataset.bs = "1";
    const qui = moi(); if (!qui) return;
    const j = await appel(qui);
    if (f.isConnected && j && j.bilan && Array.isArray(j.bilan.rep)) figer(f, j.bilan.rep);
  }
  const guet = () => document.querySelectorAll(".ap-ts:not([data-bs])").forEach(poser);
  new MutationObserver(guet).observe(document.documentElement, { childList: true, subtree: true });
  guet();
  document.addEventListener("change", e => { const f = e.target.closest && e.target.closest(".ap-ts"); if (f) setTimeout(() => proposer(f), 0); });
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".bs-go"); if (b) { const f = b.closest(".ap-ts"); if (f) sceller(f, b); } });
  document.addEventListener("reset", e => { if (e.target.classList && e.target.classList.contains("ap-ts") && !e.target.classList.contains("bs-scel")) { const z = e.target.querySelector(".bs-z"); if (z) z.innerHTML = ""; } });
})();
