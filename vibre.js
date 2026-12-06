/* Vibrations sur téléphone (demande du pharmacien, 5 décembre) : propre au site Vercel.
   window.PharmacoVibre(nom) fait vibrer l'appareil selon un motif court : "tic", "ok", "coup", "rate", "bravo", "boum", "fin".
   Android : navigator.vibrate. iPhone : rien. Safari ne fait pas vibrer les pages web, et le retour haptique d'un interrupteur
   caché, tenté le 5 décembre, ne répond plus aux pages depuis iOS 26.5 : abandonné (décision du pharmacien, 6 décembre).
   Actives d'office, courtes ; rien en mouvement réduit ; `?vibre=non` coupe tout. Aucun appel serveur, aucune trace gardée.
   Les jeux d'adresse (jeux.js), le chrono des questions (enigme.js) l'appellent ; le reste est écouté ici, sans toucher aux
   autres fichiers : gouttes et booster du sapin, tampons de l'enquête, tirette du rappel, réponses, minuteurs du menu,
   médailles de la cérémonie et de la remise des prix. */
(() => {
  if (typeof window === "undefined" || window.PharmacoVibre) return;
  const MOTIFS = { tic: 10, ok: 20, coup: 35, rate: [14, 60, 14], bravo: [25, 45, 25, 45, 70], boum: [40, 30, 100], fin: [20, 60, 20, 60, 90] };
  const coupe = /[?&]vibre=non\b/.test(location.search);
  let calme = false;
  try { const m = matchMedia("(prefers-reduced-motion: reduce)"); calme = m.matches; m.addEventListener("change", e => { calme = e.matches; }); } catch (e) {}
  const android = typeof navigator.vibrate === "function";
  const tactile = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  let dernier = 0;
  const vibre = nom => {
    if (coupe || calme || !android || !tactile || document.hidden) return false;
    const m = MOTIFS[nom] || MOTIFS.tic, t = Date.now();
    if (t - dernier < 45) return false; // pas de bourdonnement continu quand les événements se bousculent
    dernier = t;
    try { return navigator.vibrate(m); } catch (e) { return false; }
  };
  window.PharmacoVibre = vibre;
  window.PharmacoVibre.motifs = MOTIFS;

  // Gestes écoutés dans la page (en capture : le battement part pendant le toucher, avant tout traitement).
  const GESTES = [
    ["#avTree .dp[data-d]", "ok"],            // une goutte du sapin
    [".ap-bo button, .ap-ca[data-plv]", "coup"], // le booster de l'enquête
    [".enq-tpc .enq-act", "coup"],            // un coup de tampon sur une carte
    [".rp-plus", "tic"],                      // la tirette du rouleau de rappel
    ["#egSend", "coup"],                      // réponse scellée
    [".eg-opts .eg-opt", "tic"],              // une proposition choisie
    ["#egPlay, #egTry, [data-try], #egGo", "tic"],
  ];
  document.addEventListener("click", e => {
    const c = e.target && e.target.closest ? e.target : null;
    if (!c) return;
    for (const [sel, nom] of GESTES) if (c.closest(sel)) { vibre(nom); return; }
  }, true);
  // Un minuteur du menu saute.
  window.addEventListener("pm-rebours-ouvert", () => vibre("boum"));
  // Cérémonie et remise des prix : une médaille posée, un certificat tamponné (classes posées par palmares.js).
  try {
    const vu = new WeakSet();
    const guet = new MutationObserver(L => {
      if (!document.documentElement.classList.contains("pl-cer-on")) return;
      for (const m of L) {
        const el = m.target;
        if (!el.classList || vu.has(el) || !el.classList.contains("pose")) continue;
        if (el.classList.contains("vt-med")) { vu.add(el); vibre("bravo"); } else if (el.classList.contains("pl-tampon")) { vu.add(el); vibre("boum"); }
      }
    });
    guet.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["class"] });
  } catch (e) {}
})();
