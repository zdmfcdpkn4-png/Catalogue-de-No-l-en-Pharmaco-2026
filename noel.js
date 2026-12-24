/* Habillage de Noël du site, les 24 et 25 décembre (demandes du pharmacien, 21 décembre). Simple affichage ; un seul appel
   serveur, en lecture seule : les airs de Noël de la musique des grelots, pour un joueur identifié.
   - Une guirlande d'ampoules en haut de la page d'accueil (.nl-guir) et une banderole de nuit sous le titre, avant la citation
     du jour (.nl-ban) : « Joyeux Noël » en ampoules de verre de sept couleurs, un message du jour, et un traîneau en relief
     tiré par deux rennes, qui la traverse en semant des cadeaux et une traînée de poudre d'étoiles. Le meeple assis dedans
     est celui du joueur identifié sur l'appareil (PharmacoAcces, lecture seule), sinon un meeple doré.
   - Séquences de guirlande : le programme de clignotement change toutes les sept secondes (lettres, guirlande, sapin).
   - Tournée plein écran à la première visite du jour sur l'appareil ; musique des grelots synthétisée, activée par défaut.
   - Habillages posés dans les autres modules sans toucher à leurs fichiers : bonnets du menu et du podium des joueurs,
     portes 24 et 25 en paquets, étoile et ampoules du sapin.
   - Dates à l'heure de Paris, surveillées sur une page restée ouverte (arrivée le 24 à minuit, retrait le 26 à minuit).
   - Mouvement réduit : ampoules allumées sans battement, traîneau posé, quelques cadeaux au sol, ni tournée ni poudre.
   - Essais : « ?noel=essai » montre le 25, « ?noel=essai-24 » le 24, quelle que soit la date ; « ?noel=non » coupe tout. */
(() => {
  "use strict";
  const voulu = new URLSearchParams(location.search).get("noel");
  if (voulu === "non") return;
  const essai = voulu === "essai" || voulu === "essai-24";
  const DE = "2026-12-24", A = "2026-12-25";
  const jourParis = () => { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date(Date.now())); } catch (e) { return new Date(Date.now()).toISOString().slice(0, 10); } };
  const jourFete = () => { if (essai) return voulu === "essai-24" ? 24 : 25; const j = jourParis(); return j >= DE && j <= A ? Number(j.slice(8)) : 0; };
  const calme = !!(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches);
  const TEXTES = {
    24: ["Réveillon : le traîneau est chargé, lot libéré ce soir.", "Le père Noël, sous double contrôle"],
    25: ["Posologie du jour : de la joie, à volonté. Aucun effet indésirable connu.", "Le père Noël, tournée validée"],
  };
  const COUL = ["#FF4D5E", "#FFC53D", "#38D67A", "#3DB8FF", "#FF7AD9", "#FF8A3D", "#B48CFF"];
  // Lettres en points, 5 colonnes sur 7 lignes ; le tréma occupe la ligne du dessus.
  const L = {
    J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
    O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  };
  // Une ampoule : culot, verre éteint, puis le calque allumé (.l : halo, verre lumineux, reflet) que les séquences font battre.
  // Variables lues par les séquences : --x colonne, --y ligne, --k couleur, --p parité, --r retard tiré.
  let rang = 0;
  const ampoule = (cx, cy, R, x, y) => {
    const i = rang++, k = i % COUL.length;
    return '<g class="nl-a" style="--x:' + x + ";--y:" + y + ";--k:" + k + ";--p:" + (i % 2) + ";--r:" + ((i * 37) % 23) / 10 + 's" data-k="' + k + '"><rect class="q" x="' + (cx - R * 0.42) + '" y="' + (cy - R * 1.42) + '" width="' + R * 0.84 + '" height="' + R * 0.62 + '" rx="' + R * 0.14 + '"/><circle class="o" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="url(#nlO' + k + ')"/><g class="l"><circle cx="' + cx + '" cy="' + cy + '" r="' + R * 2.5 + '" fill="url(#nlH' + k + ')"/><circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="url(#nlG' + k + ')"/></g><ellipse class="e" cx="' + (cx - R * 0.34) + '" cy="' + (cy - R * 0.4) + '" rx="' + R * 0.3 + '" ry="' + R * 0.2 + '" transform="rotate(-35 ' + (cx - R * 0.34) + " " + (cy - R * 0.4) + ')"/></g>';
  };
  let colonne = 0;
  function mot(m) {
    const P = 10, R = 3.7, lettres = [...m], larg = lettres.length * 6 - 1, c0 = colonne;
    let s = "";
    lettres.forEach((c, k) => {
      const g = L[c === "Ë" ? "E" : c], x0 = k * 6;
      const pt = (x, y) => { s += ampoule((x0 + x) * P + P / 2, (y + 2) * P + P / 2 + 1, R, c0 + x0 + x, y + 2); };
      if (c === "Ë") { pt(1, -2); pt(3, -2); }
      g.forEach((l, y) => [...l].forEach((v, x) => { if (v === "1") pt(x, y); }));
    });
    colonne += larg + 2;
    return '<svg class="nl-mot" viewBox="0 0 ' + larg * P + " " + 9 * P + '" style="--n:' + larg + '" aria-hidden="true">' + s + "</svg>";
  }
  // Dégradés communs des ampoules (verre allumé, verre éteint, halo), un jeu par couleur.
  const mel = (h, v, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - t) + v * t).toString(16).padStart(2, "0")).join("");
  const DEGRADES = '<svg class="nl-defs" width="0" height="0" aria-hidden="true"><defs>' + COUL.map((c, k) =>
    '<radialGradient id="nlG' + k + '" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="' + mel(c, 255, 0.6) + '"/><stop offset=".6" stop-color="' + c + '"/><stop offset="1" stop-color="' + mel(c, 0, 0.42) + '"/></radialGradient>'
    + '<radialGradient id="nlO' + k + '" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="' + mel(c, 0, 0.35) + '"/><stop offset=".55" stop-color="' + mel(c, 0, 0.68) + '"/><stop offset="1" stop-color="' + mel(c, 0, 0.86) + '"/></radialGradient>'
    + '<radialGradient id="nlH' + k + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".75"/><stop offset=".4" stop-color="' + c + '" stop-opacity=".3"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>').join("")
    + '<linearGradient id="nlTs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7482"/><stop offset=".45" stop-color="#E5283C"/><stop offset="1" stop-color="#9A0F23"/></linearGradient>'
    + '<linearGradient id="nlTb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF7482"/><stop offset=".55" stop-color="#E5283C"/><stop offset="1" stop-color="#A8132A"/></linearGradient>'
    + '<linearGradient id="nlTo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6C2"/><stop offset=".5" stop-color="#F6C83C"/><stop offset="1" stop-color="#B9820A"/></linearGradient>'
    + '<linearGradient id="nlTr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D0955A"/><stop offset=".55" stop-color="#A9682F"/><stop offset="1" stop-color="#74431A"/></linearGradient>'
    + '<linearGradient id="nlTk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B98549"/><stop offset="1" stop-color="#6B4220"/></linearGradient>'
    + '<radialGradient id="nlTf" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#F1EEFA"/><stop offset="1" stop-color="#CFC8E6"/></radialGradient>'
    + "</defs></svg>";
  const MEEPLE = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#FFF6DD" stroke="#26076D" stroke-width="2"/><path d="M20 7.5a4.6 4.6 0 0 1 4.5 5.6c4 1 7.6 2.9 7.6 5.2 0 1.9-2.6 2.3-5.2 2.1l2.7 9.6h-6.3L20 24.6 16.7 30h-6.3l2.7-9.6c-2.6.2-5.2-.2-5.2-2.1 0-2.3 3.6-4.2 7.6-5.2A4.6 4.6 0 0 1 20 7.5Z" fill="#ECD567" stroke="#26076D" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  // Bonnet : corps qui retombe sur le côté, bord de fourrure en touffes, brin de houx, pompon qui se balance (.nl-pp).
  const BONNET_IN = '<path d="M5 28C4 14 12 5 22 5c8 0 15 4 18 12 .6 2-.4 3.200-2 3.200C36 15.500 32 13 28.500 13.500 31 17.500 32.500 22 32.500 28Z" fill="url(#nlTb)" stroke="#26076D" stroke-width="1.500" stroke-linejoin="round"/><path d="M28.500 13.500C31 17.500 32.500 22 32.500 28H25c1.500-6 2.500-10.500 3.500-14.500Z" fill="#6E0A1B" opacity=".42"/><path d="M9 21C10 14 15 9.500 21 8.500" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round" opacity=".55"/><path d="M25 8.300c4 .5 8 2.300 10.500 5.500" fill="none" stroke="#fff" stroke-width="1.100" stroke-linecap="round" opacity=".3"/><circle cx="5.5" cy="28.6" r="4.8" fill="#26076D"/><circle cx="11.1" cy="27.2" r="5.2" fill="#26076D"/><circle cx="16.7" cy="26.3" r="5.2" fill="#26076D"/><circle cx="22.3" cy="26.3" r="5.2" fill="#26076D"/><circle cx="27.9" cy="27.2" r="5.2" fill="#26076D"/><circle cx="33.5" cy="28.6" r="4.8" fill="#26076D"/><circle cx="5.5" cy="28.6" r="3.9" fill="url(#nlTf)"/><circle cx="11.1" cy="27.2" r="4.3" fill="url(#nlTf)"/><circle cx="16.7" cy="26.3" r="4.3" fill="url(#nlTf)"/><circle cx="22.3" cy="26.3" r="4.3" fill="url(#nlTf)"/><circle cx="27.9" cy="27.2" r="4.3" fill="url(#nlTf)"/><circle cx="33.5" cy="28.6" r="3.9" fill="url(#nlTf)"/><path d="M5 31.200Q19 34.500 33 31.200" fill="none" stroke="#CFC8E6" stroke-width="1.500" stroke-linecap="round" opacity=".85"/><path d="M7 25.500q1.500-1.200 3-.6M17 23.300q1.600-.9 3.200-.2M27 24.200q1.300-.6 2.600 0" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round"/><g transform="rotate(-20 11 24)"><ellipse cx="8.300" cy="24.500" rx="3.300" ry="1.600" fill="#2FB866" stroke="#26076D" stroke-width=".800"/><ellipse cx="13.500" cy="24.300" rx="3.300" ry="1.600" fill="#38D67A" stroke="#26076D" stroke-width=".800"/></g><circle cx="10.800" cy="24.800" r="1.500" fill="#FF3B4E" stroke="#26076D" stroke-width=".700"/><circle cx="12.600" cy="26.300" r="1.300" fill="#E5283C" stroke="#26076D" stroke-width=".700"/><circle cx="10.400" cy="24.400" r=".400" fill="#fff"/><g class="nl-pp"><circle cx="39.6" cy="22.2" r="4.3" fill="#26076D"/><circle cx="42.1" cy="23" r="3.1" fill="#26076D"/><circle cx="39.5" cy="24.8" r="3.1" fill="#26076D"/><circle cx="37.1" cy="22.8" r="3.1" fill="#26076D"/><circle cx="38.3" cy="19.9" r="3.1" fill="#26076D"/><circle cx="41.3" cy="20.2" r="3.1" fill="#26076D"/><circle cx="39.6" cy="22.2" r="3.5" fill="url(#nlTf)"/><circle cx="42.1" cy="23" r="2.3" fill="url(#nlTf)"/><circle cx="39.5" cy="24.8" r="2.3" fill="url(#nlTf)"/><circle cx="37.1" cy="22.8" r="2.3" fill="url(#nlTf)"/><circle cx="38.3" cy="19.9" r="2.3" fill="url(#nlTf)"/><circle cx="41.3" cy="20.2" r="2.3" fill="url(#nlTf)"/><circle cx="38.400" cy="20.800" r=".900" fill="#fff"/></g>';
  const bonnet = cls => '<svg class="' + cls + '" viewBox="0 0 44 36" aria-hidden="true">' + BONNET_IN + "</svg>";
  const BONNET = bonnet("nl-bon");
  // L'attelage, en deux calques : le fond (rênes, deux rennes, hotte, patins) puis la caisse du traîneau, posée par-dessus
  // le meeple (.nl-av) pour qu'il soit assis dedans. Dégradés dans DEGRADES (nlT…).
  const renne = (x, rouge, r) => '<g transform="translate(' + x + ' 0)"><g class="nl-ren" style="--r:' + r + 's">'
    + '<path d="M15 49l-8 7 1 8M20 51l-4 8-4 5" fill="none" stroke="#6E3F18" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M39 49l9 6 5 4M35 51l6 8 6 3" fill="none" stroke="#7E4A1E" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<ellipse cx="8" cy="64.500" rx="2.600" ry="1.700" fill="#2B1608"/><ellipse cx="12" cy="64.500" rx="2.600" ry="1.700" fill="#2B1608"/><ellipse cx="53.500" cy="59.500" rx="2.600" ry="1.700" fill="#2B1608"/><ellipse cx="47.500" cy="62.500" rx="2.600" ry="1.700" fill="#2B1608"/>'
    + '<path d="M9 41q-6-1-6-6 5 0 8 3Z" fill="#FFF6DD" stroke="#26076D" stroke-width="1.100" stroke-linejoin="round"/>'
    + '<path d="M37 41Q43 31 45 21l9 4q-3 11-8 21Z" fill="url(#nlTr)" stroke="#26076D" stroke-width="1.500" stroke-linejoin="round"/>'
    + '<ellipse cx="27" cy="44" rx="19" ry="9.500" fill="url(#nlTr)" stroke="#26076D" stroke-width="1.500"/><ellipse cx="41" cy="46.500" rx="5" ry="5.500" fill="#EBCB9E" opacity=".85"/><ellipse cx="23" cy="39" rx="11" ry="2.600" fill="#fff" opacity=".2"/>'
    + '<path d="M24 34.500v19" stroke="url(#nlTs)" stroke-width="2.600"/><circle cx="24" cy="54" r="2.300" fill="url(#nlTo)" stroke="#26076D" stroke-width=".800"/>'
    + '<path d="M39 33q4 7 9 9" fill="none" stroke="url(#nlTs)" stroke-width="3.200" stroke-linecap="round"/><circle cx="41" cy="37" r="1.500" fill="url(#nlTo)"/><circle cx="44.500" cy="40" r="1.500" fill="url(#nlTo)"/>'
    + '<path d="M49 15q-2-8-8-11M46.500 9l-4.500 1M48.500 12l3.500-6M54 15q2-7 7-9M57 9.500l4.500 1" fill="none" stroke="#8A5A2B" stroke-width="2" stroke-linecap="round"/><path d="M48 16l-6-3.500 6.500-.5Z" fill="#7A4A22" stroke="#26076D" stroke-width="1" stroke-linejoin="round"/>'
    + '<ellipse cx="53" cy="20.500" rx="9" ry="6.500" transform="rotate(14 53 20.500)" fill="url(#nlTr)" stroke="#26076D" stroke-width="1.500"/><ellipse cx="59.500" cy="23.500" rx="4.600" ry="3.600" fill="#EBCB9E" stroke="#26076D" stroke-width="1.100"/>'
    + '<circle cx="54" cy="18.500" r="1.500" fill="#26076D"/><circle cx="54.500" cy="18" r=".500" fill="#fff"/>'
    + (rouge ? '<circle cx="63.500" cy="22.500" r="7" fill="url(#nlH0)"/><circle cx="63.500" cy="22.500" r="2.900" fill="url(#nlG0)" stroke="#26076D" stroke-width="1"/>' : '<circle cx="63.500" cy="22.500" r="2.400" fill="#3A2110" stroke="#26076D" stroke-width=".800"/><circle cx="62.800" cy="21.800" r=".600" fill="#fff" opacity=".7"/>')
    + "</g></g>";
  const ATTELAGE = '<svg class="nl-att" viewBox="0 0 240 70" aria-hidden="true">'
    + '<path d="M64 41C90 36 130 38 152 36M64 43C92 44 150 46 216 35" fill="none" stroke="url(#nlTo)" stroke-width="1.500" stroke-dasharray="5 2.500"/>'
    + renne(96, false, 0.25) + renne(166, true, 0)
    + '<path d="M10 31C5 18 11 7 22 8c9 1 12 9 10 18l-2 8H12Z" fill="url(#nlTk)" stroke="#26076D" stroke-width="1.600" stroke-linejoin="round"/><path d="M12 14c2-3 5-4.500 9-4.500" fill="none" stroke="#fff" stroke-width="1.200" stroke-linecap="round" opacity=".35"/>'
    + '<g transform="rotate(-12 26 10)"><rect x="21" y="3" width="10" height="10" rx="1.500" fill="#38D67A" stroke="#26076D" stroke-width="1.200"/><path d="M26 3v10M21 8h10" stroke="#FFD84A" stroke-width="1.500"/></g><g transform="rotate(14 14 8)"><rect x="9" y="3" width="8" height="8" rx="1.300" fill="#FF7AD9" stroke="#26076D" stroke-width="1.100"/><path d="M13 3v8" stroke="#fff" stroke-width="1.300"/></g>'
    + '<path d="M5 63C-1 63-2 57 3 55M5 63H66C77 63 81 55 78 49 76 45 71 46 72 50" fill="none" stroke="#7A5207" stroke-width="4.200" stroke-linecap="round"/><path d="M5 63C-1 63-2 57 3 55M5 63H66C77 63 81 55 78 49 76 45 71 46 72 50" fill="none" stroke="url(#nlTo)" stroke-width="2.800" stroke-linecap="round"/><path d="M8 62H66" stroke="#fff" stroke-width=".800" opacity=".7"/>'
    + '<path d="M20 54v9M54 54v9" stroke="url(#nlTo)" stroke-width="2.600"/></svg>';
  const CAISSE = '<svg class="nl-att nl-cai" viewBox="0 0 240 70" aria-hidden="true">'
    + '<path d="M8 30C8 22 12 19 17 20c2 1 3 4 3 8v4H56C57 24 61 19 67 19c5 0 8 4 8 9C75 44 67 56 54 56H22C13 56 8 46 8 30Z" fill="url(#nlTs)" stroke="#26076D" stroke-width="1.800" stroke-linejoin="round"/>'
    + '<path d="M10 39C14 52 22 55 54 55c8 0 16-7 19-17C66 48 58 51 40 51 24 51 16 49 10 39Z" fill="#6E0A1B" opacity=".5"/>'
    + '<path d="M11 28c1-4 3-5.500 5-5M60 26c2-3 5-4.500 8-4" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round" opacity=".65"/>'
    + '<rect x="18.500" y="29.500" width="39" height="5.400" rx="2.700" fill="url(#nlTf)" stroke="#26076D" stroke-width="1.200"/>'
    + '<path d="M13 43C24 49 50 49 69 39" fill="none" stroke="url(#nlTo)" stroke-width="2.400" stroke-linecap="round"/><path d="M40 37.500l1.300 2.700 3 .4-2.200 2.100.5 3-2.600-1.400-2.600 1.400.5-3-2.200-2.100 3-.4Z" fill="url(#nlTo)" stroke="#26076D" stroke-width=".700" stroke-linejoin="round"/></svg>';
  const cadeau = c => '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="7" width="16" height="12" rx="2" fill="' + c + '" stroke="#26076D" stroke-width="1.500"/><rect x="1" y="5" width="18" height="4.500" rx="1.500" fill="' + c + '" stroke="#26076D" stroke-width="1.500"/><path d="M10 5v14" stroke="#FFF6DD" stroke-width="2.600"/><path d="M10 5C7 1 3 2 5 4.500c1 1 3 .800 5 .500 2 .300 4 .500 5-.500 2-2.500-2-3.500-5 .500Z" fill="#FFF6DD" stroke="#26076D" stroke-width="1.200" stroke-linejoin="round"/></svg>';

  const CSS = `
.nl-guir{position:absolute;top:0;left:0;right:0;height:34px;overflow:hidden;pointer-events:none;z-index:2}
.nl-guir svg{display:block;width:100%;height:34px}
.nl-guir .f{fill:none;stroke:#1B0B4B;stroke-width:1.6;opacity:.75}
.nl-ban{position:relative;overflow:hidden;max-width:600px;margin:14px 0 18px;padding:60px 14px 14px;border:3px solid #26076D;border-radius:22px;background:radial-gradient(120% 90% at 50% 0,#3A1C8C 0,#1B0B4B 55%,#0E0530 100%);box-shadow:5px 5px 0 #26076D,inset 0 0 0 2px rgba(236,213,103,.55);color:#FFF6DD;text-align:center;isolation:isolate;animation:nlEntre .7s cubic-bezier(.2,.9,.3,1.2) both}
.nl-ban::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background-image:radial-gradient(1.4px 1.4px at 12% 22%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 31% 64%,#FFE9A8 99%,transparent),radial-gradient(1.6px 1.6px at 54% 14%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 71% 52%,#fff 99%,transparent),radial-gradient(1.5px 1.5px at 88% 28%,#FFE9A8 99%,transparent),radial-gradient(1.2px 1.2px at 94% 78%,#fff 99%,transparent),radial-gradient(1.3px 1.3px at 6% 82%,#fff 99%,transparent);opacity:.8;animation:nlEtoiles 3.4s ease-in-out infinite alternate}
.nl-ban::after{content:"";position:absolute;left:0;right:0;bottom:0;height:16px;z-index:-1;pointer-events:none;background:radial-gradient(60% 130% at 20% 100%,#fff 60%,transparent 61%),radial-gradient(50% 120% at 62% 100%,#F3F0FF 60%,transparent 61%),radial-gradient(40% 110% at 95% 100%,#fff 60%,transparent 61%)}
.nl-mots{position:relative;z-index:2;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 44px;pointer-events:none}
.nl-mot{flex:0 1 auto;width:calc(var(--n)*9.5px);max-width:100%;height:auto;overflow:visible}
.nl-defs{position:absolute}
.nl-a .q{fill:#2B2440;stroke:#6E6A86;stroke-width:.35}
.nl-a .e{fill:#fff;opacity:.8}
.nl-a .l{opacity:1}
[data-seq="0"] .nl-a .l{animation:nlScint 2.3s ease-in-out var(--r) infinite}
[data-seq="1"] .nl-a .l{animation:nlPasse 1.9s linear calc(var(--x)*42ms) infinite both}
[data-seq="2"] .nl-a .l{animation:nlAlt 1.1s steps(1) calc(var(--p)*-.55s) infinite}
[data-seq="3"] .nl-a .l{animation:nlPasse 1.5s linear calc(var(--y)*110ms) infinite both}
[data-seq="4"] .nl-a .l{animation:nlCoul 2.8s steps(1) calc(var(--k)*.4s) infinite both}
[data-seq="5"] .nl-a .l{animation:nlTout 1.25s ease-in-out infinite}
.nl-txt{position:relative;z-index:2;margin:10px auto 0;max-width:34em;font:700 1rem/1.35 var(--display,system-ui);text-shadow:0 2px 0 rgba(8,0,31,.5)}
.nl-sig{position:relative;z-index:2;margin:4px 0 12px;font:600 .8rem/1.2 var(--mono,ui-monospace,monospace);color:#ECD567;letter-spacing:.02em}
.nl-vol{position:absolute;top:4px;left:0;z-index:3;width:212px;height:62px;pointer-events:none;transform:translateX(-230px);animation:nlVol var(--d,15s) linear infinite;will-change:transform}
.nl-vol>div{position:relative;width:100%;height:100%;animation:nlBerce 1.7s ease-in-out infinite alternate}
.nl-att{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 3px 2px rgba(8,0,31,.45))}
.nl-cai{filter:none}
.nl-ren{transform-box:fill-box;transform-origin:50% 60%;animation:nlTrot .5s ease-in-out var(--r,0s) infinite alternate}
.nl-av{position:absolute;left:30px;top:0;width:31px;height:31px;border-radius:50%;box-shadow:0 2px 3px rgba(8,0,31,.5)}
.nl-av::after{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;background:radial-gradient(circle at 32% 24%,rgba(255,255,255,.6),transparent 40%),radial-gradient(circle at 72% 88%,rgba(8,0,31,.3),transparent 55%)}
.nl-av svg{display:block;width:100%;height:100%}
.nl-pp{transform-box:fill-box;transform-origin:15% 0;animation:nlPompon 1.3s ease-in-out infinite alternate}
.nl-bm,.nl-bon{overflow:visible}
.nl-bon{position:absolute;left:26.500px;top:-16px;width:31px;height:25.400px;transform:rotate(-13deg);filter:drop-shadow(0 1.5px 1px rgba(8,0,31,.45))}
.nl-pd{position:absolute;z-index:1;width:var(--s);height:var(--s);border-radius:50%;background:radial-gradient(circle,#fff 0 28%,var(--c) 55%,transparent 72%);box-shadow:0 0 6px 1px var(--c);pointer-events:none;animation:nlPoudre var(--t) ease-in both}
.nl-pd.e{border-radius:0;box-shadow:none;background:var(--c);clip-path:polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%);filter:drop-shadow(0 0 3px var(--c))}
.nl-kdo{position:absolute;z-index:1;width:20px;height:20px;pointer-events:none;animation:nlTombe 1.15s cubic-bezier(.45,0,.9,.6) both,nlFond .6s ease-in 5.2s both}
.nl-kdo svg{display:block;width:100%;height:100%}
@keyframes nlScint{0%,100%{opacity:1}45%{opacity:.18}60%{opacity:.9}}
@keyframes nlPasse{0%{opacity:.04}8%{opacity:1}34%{opacity:1}52%{opacity:.04}100%{opacity:.04}}
@keyframes nlAlt{0%{opacity:1}50%{opacity:.04}}
@keyframes nlCoul{0%{opacity:1}30%{opacity:.04}}
@keyframes nlTout{0%,100%{opacity:1}50%{opacity:.08}}
@keyframes nlEtoiles{from{opacity:.45}to{opacity:.95}}
@keyframes nlEntre{from{opacity:0;transform:translateY(-10px) scale(.97)}to{opacity:1;transform:none}}
@keyframes nlPoudre{0%{opacity:0;transform:translate(0,0) scale(.2)}7%{opacity:1;transform:translate(-2px,0) scale(1.3)}20%{opacity:.45;transform:translate(calc(var(--dx)*.3),2px) scale(.8)}32%{opacity:1;transform:translate(calc(var(--dx)*.55),6px) scale(1.15)}46%{opacity:.6;transform:translate(calc(var(--dx)*.7),calc(var(--h)*.16)) scale(.9)}100%{opacity:0;transform:translate(var(--dx),var(--h)) scale(.4)}}
@keyframes nlVol{from{transform:translateX(-230px)}to{transform:translateX(var(--w,110vw))}}
@keyframes nlBerce{from{transform:translateY(-3px) rotate(-2deg)}to{transform:translateY(4px) rotate(1.5deg)}}
@keyframes nlTrot{from{transform:translateY(0) rotate(-2deg)}to{transform:translateY(-2.5px) rotate(2deg)}}
@keyframes nlTombe{0%{transform:translateY(0) rotate(0)}82%{transform:translateY(var(--h)) rotate(var(--a))}91%{transform:translateY(calc(var(--h) - 7px)) rotate(var(--a))}100%{transform:translateY(var(--h)) rotate(var(--a))}}
@keyframes nlFond{to{opacity:0}}
.hero-in>div:has(>.nl-ban){display:flex;flex-direction:column}.hero-in>div:has(>.nl-ban)>:is(.pensee,.rp){order:1}
@media (max-width:560px){.nl-ban{padding:58px 10px 12px;border-radius:18px}.nl-mot{width:calc(var(--n)*8.2px)}.nl-txt{font-size:.92rem}.nl-vol{width:181px;height:53px}.nl-av{left:25.500px;top:0;width:26.500px;height:26.500px}.nl-bon{left:22.500px;top:-13.700px;width:26.500px;height:21.700px}}
@media (prefers-reduced-motion:reduce){.nl-ban,.nl-ban::before,.nl-a .l,.nl-vol>div,.nl-ren{animation:none!important}.nl-vol{animation:none;left:50%;transform:translateX(-50%)}.nl-kdo{animation:none;transform:translateY(var(--h)) rotate(var(--a))}}
/* Bonnets du menu et du podium, portes en paquets, sapin illuminé */
.pm .pm-d svg.nl-bm{position:absolute;inset:auto;left:-13%;top:-27%;width:66%;height:auto;z-index:4;transform:rotate(-19deg);filter:drop-shadow(0 2px 0 rgba(38,7,109,.35));pointer-events:none}
.nl-on #plJ .pl-pod svg.gd{overflow:visible}
.nl-on #plJ .pl-pod svg.gd.nl-gb{transform:scale(1.6);filter:drop-shadow(0 5.6px 3.1px rgba(38,7,109,.5))}
.nl-rubw{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none}
.nl-rubw::before{content:"";position:absolute;top:0;bottom:0;left:50%;width:17%;transform:translateX(-50%);background:linear-gradient(90deg,#B3122A,#F0364E 35%,#FF7B8C 50%,#F0364E 65%,#B3122A);box-shadow:0 0 0 1px rgba(38,7,109,.55);opacity:.94}
.nl-rubw::after{content:"";position:absolute;left:0;right:0;top:56%;height:13%;background:linear-gradient(#B3122A,#F0364E 35%,#FF7B8C 50%,#F0364E 65%,#B3122A);box-shadow:0 0 0 1px rgba(38,7,109,.55);opacity:.94}
.eg-door .nl-noeud{position:absolute;left:50%;top:-13%;width:58%;height:auto;transform:translateX(-50%);z-index:3;pointer-events:none;filter:drop-shadow(0 2px 0 rgba(38,7,109,.3))}
.nl-on .eg-door b,.nl-on .eg-door small,.nl-on .eg-door .eg-jx{z-index:2}
.eg-door.op .nl-rubw{display:none}
.nl-on #egGrid .eg-cell[data-n="24"] .eg-door.op,.nl-on #egGrid .eg-cell[data-n="25"] .eg-door.op{animation:nlPorte 2.2s ease-in-out infinite}
.nl-eto .hl{transform-box:fill-box;transform-origin:center;animation:nlEto 2.4s ease-in-out infinite}
.nl-eto .et{transform-box:fill-box;transform-origin:center;animation:nlEtoT 2.4s ease-in-out infinite}
/* Tournée du traîneau en plein écran, une fois par jour et par appareil */
.nl-plein{position:fixed;inset:0;z-index:1200;overflow:hidden;pointer-events:none}
.nl-gv{position:absolute;top:15vh;left:0;width:212px;height:62px;animation:nlTraverse 7.5s cubic-bezier(.35,.05,.6,1) both}
.nl-gv>div{position:relative;width:212px;height:62px;transform-origin:0 0;transform:scale(var(--z,1.55))}
.nl-gv>div>div{position:relative;width:100%;height:100%;animation:nlBerce 1.2s ease-in-out infinite alternate}
.nl-gk{position:absolute;width:26px;height:26px;animation:nlChute var(--t,2.4s) cubic-bezier(.4,0,.9,.7) both}
.nl-gk svg{display:block;width:100%;height:100%}
.nl-fl{position:absolute;top:-12px;width:var(--s);height:var(--s);border-radius:50%;background:#fff;opacity:.9;box-shadow:0 0 6px rgba(255,255,255,.8);animation:nlNeige var(--t) linear var(--r) both}
/* Grelots */
.nl-son{position:absolute;right:10px;bottom:22px;z-index:4;display:grid;place-items:center;width:36px;height:36px;padding:0;border:2px solid rgba(236,213,103,.8);border-radius:50%;background:linear-gradient(#34187E,#1B0B4B);color:#FFF6DD;cursor:pointer;box-shadow:0 3px 0 #0E0530,inset 0 1px 0 rgba(255,255,255,.25)}
.nl-son::after{content:"";position:absolute;inset:-6px}
.nl-son:active{transform:translateY(2px);box-shadow:0 1px 0 #0E0530}
.nl-son svg{width:20px;height:20px}
.nl-son .on{display:none}
.nl-son[aria-pressed="true"]{background:linear-gradient(#FFE98A,#F6C83C);color:#26076D;border-color:#FFF6DD}
.nl-son[aria-pressed="true"] .on{display:inline}.nl-son[aria-pressed="true"] .off{display:none}
@keyframes nlPorte{0%,100%{filter:drop-shadow(0 0 3px rgba(255,216,74,.9)) drop-shadow(0 0 9px rgba(240,54,78,.55))}50%{filter:drop-shadow(0 0 7px rgba(255,216,74,1)) drop-shadow(0 0 16px rgba(240,54,78,.8))}}
@keyframes nlPompon{from{transform:rotate(-16deg)}to{transform:rotate(20deg)}}
@keyframes nlEto{0%,100%{opacity:.85;transform:scale(1.15)}50%{opacity:.35;transform:scale(.8)}}
@keyframes nlEtoT{0%,100%{transform:scale(1.06) rotate(-4deg)}50%{transform:scale(.94) rotate(4deg)}}
@keyframes nlTraverse{0%{transform:translate(-360px,7vh) rotate(-7deg)}50%{transform:translate(30vw,-5vh) rotate(3deg)}100%{transform:translate(calc(100vw + 60px),4vh) rotate(-3deg)}}
@keyframes nlChute{0%{transform:translateY(0) rotate(0);opacity:1}85%{opacity:1}100%{transform:translateY(105vh) rotate(var(--a));opacity:.9}}
@keyframes nlNeige{0%{transform:translate(0,0)}100%{transform:translate(var(--dx),108vh)}}
@media (max-width:560px){.nl-gv>div{--z:1.15}.nl-gv .nl-av{left:30px;top:0;width:31px;height:31px}.nl-gv .nl-bon{left:26.500px;top:-16px;width:31px;height:25.400px}}
@media (prefers-reduced-motion:reduce){.nl-eto .hl,.nl-eto .et,.nl-pp,.nl-on #egGrid .eg-cell .eg-door.op{animation:none!important}}
@media print{.nl-ban,.nl-guir,.nl-plein,.nl-bm,.nl-rubw,.nl-noeud{display:none}}`;

  let ban = null, guir = null, pose = null, trace = null, style = null, defs = null, tHab = null;
  function guirlande(hero) {
    const W = 1200, pas = 40, n = W / pas;
    let fil = "M0 6", amp = "";
    for (let i = 0; i < n; i++) {
      const x0 = i * pas, xm = x0 + pas / 2;
      fil += " Q" + xm + " 26 " + (x0 + pas) + " 6";
      amp += '<g transform="translate(' + xm + ' 22.500) scale(1 1.25) translate(' + -xm + ' -22.500)">' + ampoule(xm, 22.500, 4.300, i * 2, i % 5) + "</g>";
    }
    const g = document.createElement("div"); g.className = "nl-guir"; g.setAttribute("aria-hidden", "true");
    g.innerHTML = '<svg viewBox="0 0 ' + W + ' 34" preserveAspectRatio="xMidYMin slice"><path class="f" d="' + fil + '"/>' + amp + "</svg>";
    hero.appendChild(g);
    return g;
  }
  // Poudre d'étoiles : des étincelles naissent derrière le traîneau, scintillent, puis descendent en pluie de lumière.
  const POUDRE = ["#FFF3B0", "#FFD84A", "#FFFFFF", "#FFE9A8", "#FFC53D", "#BFEFFF"];
  function poudrer(dans, x, y, chute, vie) {
    const k = document.createElement("i"); k.className = "nl-pd" + (Math.random() < 0.34 ? " e" : ""); k.setAttribute("aria-hidden", "true");
    const s = k.classList.contains("e") ? 7 + Math.random() * 6 : 3 + Math.random() * 4;
    k.style.cssText = "left:" + Math.round(x + Math.random() * 14 - 7) + "px;top:" + Math.round(y + Math.random() * 16 - 8) + "px;--s:" + s.toFixed(1) + "px;--c:" + POUDRE[Math.floor(Math.random() * POUDRE.length)] + ";--dx:" + Math.round(-8 - Math.random() * 34) + "px;--h:" + Math.round(chute * (0.55 + Math.random() * 0.45)) + "px;--t:" + (vie * (0.75 + Math.random() * 0.5)).toFixed(2) + "s";
    dans.appendChild(k); setTimeout(() => k.remove(), vie * 1300);
  }
  function semer(vol) {
    if (!ban || !ban.isConnected || document.hidden) return;
    const B = ban.getBoundingClientRect(), V = vol.getBoundingClientRect(), x = V.left - B.left + V.width * 0.14;
    if (x < 8 || x > B.width - 30 || B.bottom < 0 || B.top > innerHeight) return;
    deposer(x, V.bottom - B.top - 16, B.height);
  }
  function deposer(x, y, haut, fixe) {
    const k = document.createElement("span"); k.className = "nl-kdo"; k.setAttribute("aria-hidden", "true");
    k.style.cssText = "left:" + Math.round(x) + "px;top:" + Math.round(y) + "px;--h:" + Math.max(10, Math.round(haut - y - 30)) + "px;--a:" + Math.round(Math.random() * 50 - 25) + "deg";
    k.innerHTML = cadeau(COUL[Math.floor(Math.random() * COUL.length)]);
    ban.appendChild(k);
    if (!fixe) setTimeout(() => k.remove(), 5900);
  }
  function monter() {
    const j = jourFete();
    if (!j) return retirer();
    if (ban && ban.isConnected) return;
    const hero = document.querySelector(".hero"), ancre = document.querySelector(".hero .pensee") || document.querySelector(".hero .lead");
    if (!hero || !ancre) return;
    if (!style) { style = document.createElement("style"); style.textContent = CSS; document.head.appendChild(style); }
    document.documentElement.classList.add("nl-on");
    if (getComputedStyle(hero).position === "static") hero.style.position = "relative";
    rang = 0; colonne = 0;
    const T = TEXTES[j] || TEXTES[25];
    ban = document.createElement("div"); ban.className = "nl-ban"; ban.setAttribute("role", "group"); ban.setAttribute("aria-label", "Joyeux Noël ! " + T[0]);
    ban.innerHTML = '<div class="nl-vol" aria-hidden="true"><div>' + ATTELAGE + '<span class="nl-av">' + MEEPLE + "</span>" + CAISSE + BONNET + '</div></div><div class="nl-mots">' + mot("JOYEUX") + mot("NOËL") + '</div><p class="nl-txt" aria-hidden="true">' + T[0] + '</p><p class="nl-sig" aria-hidden="true">' + T[1] + '</p><button type="button" class="nl-son" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 9.500h3.800L12.500 5v14l-5.200-4.500H3.500Z" fill="currentColor" stroke="currentColor" stroke-width="1.200" stroke-linejoin="round"/><g class="on" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15.500 9.200a4 4 0 0 1 0 5.600"/><path d="M18 6.500a8 8 0 0 1 0 11"/></g><path class="off" d="M15.500 9.500l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>';
    if (!defs) { document.body.insertAdjacentHTML("beforeend", DEGRADES); defs = document.body.lastElementChild; }
    ancre.parentNode.insertBefore(ban, ancre);
    guir = guirlande(hero);
    sequence();
    habiller();
    if (!tHab) { let d = 0; tHab = new MutationObserver(M => { if (!M.some(m => !(m.target.closest && m.target.closest(".nl-ban,.nl-plein")))) return; if (!d) d = setTimeout(() => { d = 0; habiller(); }, 120); }); tHab.observe(document.body, { childList: true, subtree: true }); }
    brancherSon();
    tournee();
    const vol = ban.querySelector(".nl-vol");
    const regler = () => { const w = ban.clientWidth; ban.style.setProperty("--w", w + 20 + "px"); ban.style.setProperty("--d", Math.max(9, Math.min(22, (w + 250) / 62)).toFixed(1) + "s"); };
    regler(); addEventListener("resize", regler);
    // Le meeple du joueur identifié, s'il a sa fiche (dessin de participants.js, lecture seule).
    try {
      const A = window.PharmacoAcces, qui = A && A.identite && A.identite();
      if (qui && qui.avatar && A.dessin) A.dessin(qui.avatar, qui.brigade).then(svg => { const av = ban && ban.querySelector(".nl-av"); if (av && typeof svg === "string" && svg.indexOf("<svg") >= 0) av.innerHTML = svg; }).catch(() => { /* meeple doré */ });
    } catch (e) { /* meeple doré */ }
    if (calme) { const w = ban.clientWidth, h = ban.clientHeight; [0.14, 0.3, 0.68, 0.86].forEach(p => deposer(w * p, 40, h, true)); }
    else { pose = setInterval(() => { if (!document.hidden && !ban.closest(".pm-veille")) semer(vol); }, 1250); trace = setInterval(() => { if (!ban || document.hidden || ban.closest(".pm-veille")) return; const B = ban.getBoundingClientRect(), V = vol.getBoundingClientRect(), x = V.left - B.left + 4; if (x > -4 && x < B.width - 4 && B.bottom > 0 && B.top < innerHeight) poudrer(ban, x, V.top - B.top + V.height * 0.62, B.height - (V.top - B.top) - V.height * 0.62 - 12, 2.6); }, 75); }
  }
  // Habillages posés dans les autres modules, sans toucher à leurs fichiers ; ces modules réécrivent leur contenu, d'où la
  // repose à chaque changement de la page (observateur, regroupé sur 120 ms). Sélecteurs à garder accordés avec menu.js, palmares.js, enigme.js et index.html.
  const SVGNS = "http://www.w3.org/2000/svg";
  const NOEUD = '<svg class="nl-noeud" viewBox="0 0 40 22" aria-hidden="true"><path d="M20 12C12 2 3 2 3 9c0 6 9 6 17 3Zm0 0C28 2 37 2 37 9c0 6-9 6-17 3Z" fill="#F0364E" stroke="#26076D" stroke-width="1.800" stroke-linejoin="round"/><path d="M20 12l-6 9m6-9l6 9" stroke="#F0364E" stroke-width="3.200" stroke-linecap="round"/><circle cx="20" cy="11.500" r="3.600" fill="#FF7B8C" stroke="#26076D" stroke-width="1.600"/></svg>';
  function habiller() {
    if (!ban) return;
    // Bonnets sur les pièces du menu et la pastille Pharmacomeeple.
    document.querySelectorAll(".pm .pm-d").forEach(d => { if (!d.querySelector(".nl-bm")) d.insertAdjacentHTML("beforeend", bonnet("nl-bm")); });
    // Bonnets sur les meeples du podium des joueurs (dessin posé dans le SVG de l'avatar, 120 de côté).
    document.querySelectorAll("#plJ .pl-pod svg.gd").forEach(g => {
      if (g.querySelector(".nl-bp")) return;
      const b = document.createElementNS(SVGNS, "g");
      b.setAttribute("class", "nl-bp"); b.setAttribute("aria-hidden", "true"); b.setAttribute("transform", "translate(-10 -33) rotate(-17 40 34) scale(1.9)");
      b.innerHTML = BONNET_IN; g.appendChild(b);
      // Safari rogne ce qui dépasse d'un SVG filtré (ombre portée du jeton) : le bonnet y était coupé en haut et à gauche (signalé
      // par le pharmacien le 24 décembre sur iPhone). Le cadre du dessin est donc agrandi de 30 % de chaque côté pour contenir le
      // bonnet, et la feuille de styles le regrossit d'autant (transform, ombre réduite en proportion) : le jeton garde sa taille et sa place.
      const v = (g.getAttribute("viewBox") || "").trim().split(/[ ,]+/).map(Number);
      if (v.length === 4 && v.every(Number.isFinite) && !g.dataset.nlVb) {
        g.dataset.nlVb = v.join(" "); g.setAttribute("viewBox", [v[0] - v[2] * 0.3, v[1] - v[3] * 0.3, v[2] * 1.6, v[3] * 1.6].join(" ")); g.classList.add("nl-gb");
      }
    });
    // Portes 24 et 25 en paquets cadeaux : ruban en croix et nœud.
    document.querySelectorAll('#egGrid .eg-cell[data-n="24"] .eg-door,#egGrid .eg-cell[data-n="25"] .eg-door').forEach(d => { if (!d.querySelector(".nl-rubw")) d.insertAdjacentHTML("afterbegin", '<span class="nl-rubw" aria-hidden="true"></span>' + NOEUD); });
    // Sapin : étoile qui brille au sommet et guirlande d'ampoules le long de chaque rangée.
    const sap = document.querySelector("#avTree svg");
    if (sap && !sap.hasAttribute("data-nl")) {
      sap.setAttribute("data-nl", "1");
      const r0 = rang; rang = 0;
      let i = 0;
      // Une ampoule dans chaque intervalle entre deux gouttes et une à chaque bout, pendue au fil de la rangée
      // (tracé « M x0 y0 Q 320 yc x1 y0 » d'index.html, gouttes tous les 56, la première à x0 + 26).
      sap.querySelectorAll('path[stroke-dasharray="1 6"]').forEach((p, k) => {
        const m = (p.getAttribute("d") || "").match(/-?\d+(?:\.\d+)?/g); if (!m || m.length < 6) return;
        const [x0, y0, , yc, x1] = m.map(Number), X = [x0 + 6];
        for (let x = x0 + 54; x < x1 - 30; x += 56) X.push(x);
        X.push(x1 - 6);
        const amp = X.map(x => { const t = (x - x0) / (x1 - x0), y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * yc + t * t * y0 + 9; return '<g transform="translate(' + x + " " + y + ") scale(1 1.22) translate(" + -x + " " + -y + ')">' + ampoule(x, y, 5.200, i++, k) + "</g>"; }).join("");
        const g = document.createElementNS(SVGNS, "g"); g.setAttribute("class", "nl-sap"); g.setAttribute("aria-hidden", "true"); g.innerHTML = amp;
        sap.appendChild(g);
      });
      rang = r0;
      const e = document.createElementNS(SVGNS, "g"); e.setAttribute("class", "nl-eto"); e.setAttribute("aria-hidden", "true"); e.setAttribute("transform", "translate(320 86)");
      e.innerHTML = '<circle class="hl" r="40" fill="url(#nlH1)"/><path class="et" d="M0-20l5.900 12 13.100 1.900-9.500 9.200 2.300 13.100L0 10l-11.800 6.200 2.300-13.100-9.500-9.200 13.100-1.900Z" fill="#FFD84A" stroke="#26076D" stroke-width="2.500" stroke-linejoin="round"/><path d="M-4-8l2.500 5" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".85"/>';
      sap.appendChild(e);
      poserSeq();
    }
  }
  // Tournée en plein écran : à la première visite du jour sur l'appareil, le traîneau traverse l'écran en lâchant des cadeaux
  // sous la neige. Calque sans prise sur les touchers, retiré à la fin. Rien en mouvement réduit.
  const CLE = "pm-noel";
  function tournee() {
    if (calme || document.querySelector(".nl-plein")) return;
    const j = essai ? "essai" : jourParis();
    try { if (!essai && localStorage.getItem(CLE) === j) return; localStorage.setItem(CLE, j); } catch (e) { /* sans mémoire : jouée */ }
    const o = document.createElement("div"); o.className = "nl-plein"; o.setAttribute("aria-hidden", "true");
    let fl = "";
    for (let i = 0; i < 26; i++) fl += '<i class="nl-fl" style="left:' + Math.round(Math.random() * 100) + "%;--s:" + (4 + Math.round(Math.random() * 5)) + "px;--t:" + (4 + Math.random() * 3.5).toFixed(1) + "s;--r:" + (Math.random() * 4).toFixed(1) + "s;--dx:" + Math.round(Math.random() * 80 - 40) + 'px"></i>';
    o.innerHTML = fl + '<div class="nl-gv"><div><div>' + ATTELAGE + '<span class="nl-av">' + ((ban && ban.querySelector(".nl-av") || {}).innerHTML || MEEPLE) + "</span>" + CAISSE + BONNET + "</div></div></div>";
    document.body.appendChild(o);
    const gv = o.querySelector(".nl-gv");
    const lache = setInterval(() => {
      const r = gv.firstElementChild.getBoundingClientRect(), x = r.left + r.width * 0.14;
      if (x < 0 || x > innerWidth - 26) return;
      const k = document.createElement("span"); k.className = "nl-gk";
      k.style.cssText = "left:" + Math.round(x) + "px;top:" + Math.round(r.top + r.height * 0.8) + "px;--a:" + Math.round(Math.random() * 240 - 120) + "deg;--t:" + (2 + Math.random()).toFixed(1) + "s";
      k.innerHTML = cadeau(COUL[Math.floor(Math.random() * COUL.length)]); o.appendChild(k);
    }, 330);
    const sillage = setInterval(() => { const r = gv.firstElementChild.getBoundingClientRect(); if (r.right < 0 || r.left > innerWidth) return; for (let n = 0; n < 2; n++) poudrer(o, r.left + 4, r.top + r.height * 0.6, innerHeight * 0.7, 3.4); }, 60);
    setTimeout(() => { clearInterval(lache); clearInterval(sillage); }, 7600);
    setTimeout(() => o.remove(), 11500);
  }
  // Grelots : musique de clochettes et de grelots de traîneau, synthétisée dans le navigateur, sans fichier. Activée par
  // défaut (demande du pharmacien, 21 décembre) : elle part au premier geste du visiteur (règle des navigateurs), le bouton
  // de la banderole la coupe, choix gardé sur l'appareil (pm-noel-son). Airs : d'abord le premier air (PREMIER), puis, pour
  // un joueur identifié, les airs de Noël du blind test, servis sans titre par le serveur les 24 et 25 (action `noel` de
  // /api/enigme, lecture seule, une fois par page), dans un ordre mêlé ; sinon, ou si le serveur refuse, le premier air
  // alterne avec un petit air de clochettes propre au site. Elle se tait
  // onglet masqué, pendant une question au chrono, un jeu d'adresse, un air du blind test, une partie en plein écran ou
  // une cérémonie.
  const CLE_SON = "pm-noel-son", PAS = 0.3;
  const AIR = { 0: 659, 2: 784, 4: 880, 6: 784, 8: 988, 10: 880, 12: 784, 13: 659, 16: 740, 18: 880, 20: 1175, 22: 988, 24: 880, 26: 784, 28: 659 };
  // Premier air de la musique (demande du pharmacien, 21 décembre) : « All I Want for Christmas Is You », lu par
  // l'orchestration sur la partition piano et voix fournie par le pharmacien (ligne de voix : début du couplet, mesures 24
  // à 29, puis la phrase du titre, mesures 44 à 48), une octave plus haut ; écoute approuvée par lui. Il n'est pas dans la
  // banque du blind test.
  const PREMIER = { tempo: 135, notes: [[67, 1], [71, 1], [74, 1], [78, 0.5], [79, 1], [78, 1], [76, 1], [74, 1.5], [81, 1], [79, 1], [79, 0.5], [78, 1], [79, 1], [78, 1], [76, 0.5], [74, 2], [72, 1], [76, 1], [79, 1], [81, 0.5], [83, 1], [81, 1], [79, 1], [76, 1.5], [0, 1], [74, 1], [76, 1], [79, 0.5], [86, 1], [84, 0.5], [86, 0.5], [83, 3.5], [83, 1], [81, 1], [79, 1], [76, 1], [75, 1], [81, 2], [83, 1], [79, 4]] };
  let entracte = 0; // sans les airs du serveur : pas de l'air du site joués entre deux passages du premier air
  let ac = null, veut = true, tSon = null, prochain = 0, pas = 0, bruit = null, AIRS = [PREMIER], airsLus = false, iAir = 0, iNote = 0, temps = 0;
  const muet = () => { const H = document.documentElement.classList; return document.hidden || H.contains("eg-plein") || H.contains("bt-plein-on") || H.contains("pl-cer-on") || Boolean(window.PharmacoJeuxSon) || Boolean(window.PharmacoBlindSon) || Boolean(document.querySelector("#egTime,.eg-ill.jeu")); };
  const grelot = (t, fort) => [0, 0.07].forEach((d, i) => { const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = bruit; f.type = "bandpass"; f.frequency.value = 7200; f.Q.value = 5; g.gain.setValueAtTime((fort ? 0.07 : 0.035) * (i ? 0.6 : 1), t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.09); src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t + d); src.stop(t + d + 0.1); });
  const cloche = (f0, t, tenue) => [[1, 0.06], [2.76, 0.022], [5.4, 0.01]].forEach(([h, v]) => { const o = ac.createOscillator(), g = ac.createGain(), fin = Math.max(0.5, tenue) / Math.sqrt(h); o.type = "sine"; o.frequency.value = f0 * h; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + fin); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + fin + 0.05); });
  function sonner(n, t) { if (n % 2 === 0) grelot(t, n % 4 === 0); const f0 = AIR[n % 32]; if (f0) cloche(f0, t, 1.1); }
  const meler = L => { for (let i = L.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [L[i], L[k]] = [L[k], L[i]]; } return L; };
  // Une note d'un air servi : [hauteur MIDI ou silence, durée en temps] ; un grelot à chaque temps entier.
  function avancer() {
    const a = AIRS[iAir], n = a.notes[iNote], d = Math.max(0.05, (Number(n && n[1]) || 1) * 60 / (a.tempo || 100)), m = Number(n && n[0]);
    if (m > 0) cloche(440 * Math.pow(2, (m - 69) / 12), prochain, d * 1.7);
    if (Math.floor(temps + 1e-6) !== Math.floor(temps + (Number(n && n[1]) || 1) + 1e-6) || temps === 0) grelot(prochain, Math.floor(temps) % 2 === 0);
    temps += Number(n && n[1]) || 1; prochain += d; iNote++;
    if (iNote >= a.notes.length) { iNote = 0; temps = 0; prochain += 1.8; iAir++; if (iAir >= AIRS.length) { iAir = 0; if (AIRS.length > 1) meler(AIRS); else entracte = 64; } }
  }
  function lireAirs() {
    if (airsLus) return; airsLus = true;
    let code = ""; try { code = window.PharmacoAcces && window.PharmacoAcces.code ? window.PharmacoAcces.code() : ""; } catch (e) { /* rien */ }
    if (!code) return;
    fetch("/api/enigme", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, action: "noel" }) })
      .then(r => (r.status === 200 ? r.json() : null)).then(j => { const L = j && Array.isArray(j.noel) ? j.noel.filter(a => a && Array.isArray(a.notes) && a.notes.length) : []; if (L.length) { AIRS = [PREMIER].concat(meler(L)); entracte = 0; } }).catch(() => { /* air du site */ });
  }
  function lancerSon() {
    try {
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ac = new A(); bruit = ac.createBuffer(1, Math.round(ac.sampleRate * 0.12), ac.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (ac.state === "suspended") ac.resume();
    } catch (e) { return false; }
    window.PharmacoNoelSon = true;
    if (tSon) return true;
    prochain = ac.currentTime + 0.1; pas = 0;
    tSon = setInterval(() => {
      if (!ac) return;
      if (prochain < ac.currentTime) prochain = ac.currentTime + 0.05;
      if (muet()) return;
      while (prochain < ac.currentTime + 0.5) { if (entracte > 0) { sonner(pas, prochain); pas++; prochain += PAS; if (--entracte === 0) { pas = 0; prochain += 1.2; } } else avancer(); }
    }, 160);
    return true;
  }
  function couperSon() { if (tSon) { clearInterval(tSon); tSon = null; } if (ac) { try { ac.close(); } catch (e) { /* rien */ } ac = null; } window.PharmacoNoelSon = false; }
  function brancherSon() {
    const bt = ban.querySelector(".nl-son"); if (!bt) return;
    try { veut = localStorage.getItem(CLE_SON) !== "0"; } catch (e) { veut = true; }
    const montrer = () => { bt.setAttribute("aria-pressed", String(veut)); bt.setAttribute("aria-label", veut ? "Musique de Noël : activée. La couper" : "Musique de Noël : coupée. L'activer"); };
    bt.addEventListener("click", () => { veut = !veut; try { localStorage.setItem(CLE_SON, veut ? "1" : "0"); } catch (e) { /* rien */ } if (veut) lancerSon(); else couperSon(); montrer(); });
    montrer(); lireAirs();
    // Le son part au premier geste du visiteur ailleurs que sur le bouton (règle des navigateurs).
    const geste = e => { if (!ban) return; if (e.target && e.target.closest && e.target.closest(".nl-son")) { if (veut && !tSon) lancerSon(); return; } if (veut && !tSon) lancerSon(); };
    addEventListener("pointerdown", geste, true); addEventListener("keydown", geste, true);
  }
  // Séquences de la guirlande : scintillement, chenillard, un sur deux, cascade, couleur par couleur, tout ensemble.
  // Le programme change toutes les sept secondes, sur les lettres, la guirlande du haut et celle du sapin.
  const ORDRE = [0, 1, 2, 3, 4, 1, 5], DUREE_SEQ = 7000;
  let seq = 0, tSeq = null;
  const poserSeq = () => document.querySelectorAll(".nl-mots,.nl-guir,.nl-sap").forEach(e => e.setAttribute("data-seq", String(ORDRE[seq % ORDRE.length])));
  function sequence() {
    poserSeq();
    if (calme || tSeq) return;
    tSeq = setInterval(() => { seq++; poserSeq(); }, DUREE_SEQ);
  }
  function retirer() {
    if (pose) { clearInterval(pose); pose = null; }
    if (trace) { clearInterval(trace); trace = null; }
    if (tSeq) { clearInterval(tSeq); tSeq = null; }
    if (tHab) { tHab.disconnect(); tHab = null; }
    couperSon();
    document.querySelectorAll("svg.nl-gb").forEach(g => { if (g.dataset.nlVb) g.setAttribute("viewBox", g.dataset.nlVb); delete g.dataset.nlVb; g.classList.remove("nl-gb"); });
    document.querySelectorAll(".nl-bm,.nl-bp,.nl-rubw,.nl-noeud,.nl-sap,.nl-eto,.nl-plein").forEach(e => e.remove());
    document.querySelectorAll("#avTree svg[data-nl]").forEach(e => e.removeAttribute("data-nl"));
    if (defs) { defs.remove(); defs = null; }
    if (ban) { ban.remove(); ban = null; }
    if (guir) { guir.remove(); guir = null; }
    document.documentElement.classList.remove("nl-on");
  }
  const lancer = () => { monter(); if (!essai) setInterval(monter, 60000); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();
