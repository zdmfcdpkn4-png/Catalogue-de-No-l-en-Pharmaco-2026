/* Bilan de conformité de la goutte du 18 (demande du pharmacien, 18 décembre) : quand le joueur identifié a répondu aux quatre
   questions du test « quel joueur êtes-vous ? » (formulaire .ap-ts d'index.html, intact), ses réponses partent au serveur
   (action « bilan » de /api/enigme : { rep: [0|1|2 x 4] }), qui en tire son profil avec la règle de la page et le compte
   dans la répartition anonyme du palmarès (onglet « Profils » du détail par famille, palmares-familles.js). Dernier envoi
   retenu : changer une réponse renvoie le tout. Une ligne sous le résultat le dit au joueur (.bs-n). Sans joueur identifié,
   rien n'est envoyé et rien ne s'affiche ; sans ce fichier, le test reste comme avant. « ?bilan=non » coupe tout. */
(() => {
  "use strict";
  if (/[?&]bilan=non\b/.test(location.search)) return;
  const API = "/api/enigme";
  const st = document.createElement("style");
  st.textContent = ".bs-n{margin:.5rem 0 0;font-size:.82rem;line-height:1.35;color:#26076D;opacity:.85}.bs-n b{font-weight:700}.bs-n a{color:inherit}";
  document.head.appendChild(st);
  let tour = 0, dernier = "";
  const note = (f, html) => { let n = f.querySelector(".bs-n"); if (!html) { if (n) n.remove(); return; } if (!n) { n = document.createElement("p"); n.className = "bs-n"; n.setAttribute("role", "status"); const r = f.querySelector(".ts-r"); (r || f).after(n); } n.innerHTML = html; };
  async function envoyer(f) {
    const groupes = [...f.querySelectorAll("fieldset")], rep = groupes.map(g => { const c = g.querySelector("input:checked"); return c ? +c.value : -1; });
    if (!rep.length || rep.some(x => !(x >= 0 && x <= 2))) { note(f, ""); return; }
    const A = window.PharmacoAcces, code = A && A.code && A.code(), id = code && A.identite && A.identite();
    if (!id || !id.pseudo) { note(f, ""); return; }
    const cle = id.pseudo + "|" + rep.join(""), moi = ++tour;
    if (cle === dernier) return;
    let ok = false;
    try { const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, prenom: id.pseudo, action: "bilan", rep }) }); const j = r.ok ? await r.json() : null; ok = Boolean(j && j.bilan && j.bilan.moi !== undefined); } catch (e) { ok = false; }
    if (moi !== tour || !f.isConnected) return;
    if (ok) dernier = cle;
    note(f, ok ? '<b>Bilan transmis au palmarès.</b> Votre profil compte dans la répartition de l\'équipe, sans votre nom : <a href="#vote">Palmarès</a>, « Détail par famille », onglet « Profils ».' : "");
  }
  document.addEventListener("change", e => { const f = e.target.closest && e.target.closest(".ap-ts"); if (f) setTimeout(() => envoyer(f), 0); });
  document.addEventListener("reset", e => { if (e.target.classList && e.target.classList.contains("ap-ts")) { tour++; note(e.target, ""); } });
})();
