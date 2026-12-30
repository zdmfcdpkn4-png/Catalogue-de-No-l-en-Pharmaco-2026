/* Nouvel an du site (demande du pharmacien, 30 décembre). Simple affichage : aucun appel serveur, aucun son.
   - Le 1er janvier 2027 seulement, heure de Paris : une pancarte de nuit sous le titre de l'accueil (.na-ban), dans l'esprit de la
     banderole de Noël : « Bonne année » en ampoules, « 2027 » en quatre flacons qui pétillent et dont les capsules sautent, un message
     du jour, le meeple du joueur identifié (PharmacoAcces, lecture seule ; sinon un meeple doré) à cheval sur une fusée-seringue ;
     des fanions en haut de page (.na-fan), des chapeaux pointus sur les pièces du menu (.na-ch), et une fois par appareil un feu
     d'artifice et des cotillons en plein écran (.na-feu, sans prise sur les touchers, retiré à la fin).
   - Du 1er janvier à l'ouverture de la salle d'arcade : un minuteur bombe (.na-b) accroché sous l'affiche d'annonce que
     jeux-carrousel.js pose et qu'arcade-teaser.js habille (div.jc-une[data-etat="annonce"]). Il remplace à l'affichage le décompte de
     cette affiche (.at-r) ; la mèche se consume avec le temps qui reste. À zéro il explose en cotillons. Qui n'était pas là voit, à sa
     première visite dans les 48 h, les cinq dernières secondes rejouées puis l'explosion, une fois par appareil, et seulement quand
     l'affiche « ouverte » (a.jc-une) est posée : c'est donc le serveur qui décide de l'ouverture, l'horloge de l'appareil ne sert qu'au décompte.
   - Pancarte ou bombe présente : le menu reste au-dessus de l'annonce, de la citation et des rappels (order), pour garder le premier écran.
   - Animations en pause hors de l'écran (.na-veille) ; mouvement réduit : tout est fixe, ni feu, ni explosion, ni rattrapage.
   - Essais : ?nouvelan=essai (tout, quelle que soit la date), ?nouvelan=essai-boum (la bombe saute au bout de douze secondes),
     ?nouvelan=non coupe tout. ?arcade=non retire l'affiche, donc la bombe. Sans ce fichier, rien ne change. */
(() => {
  "use strict";
  // Instant où la bombe saute : le 6 janvier 2027 à 0 h, heure de Paris. À garder accordé avec OUVRE dans jeux-carrousel.js et arcade-teaser.js.
  const OUVRE = Date.UTC(2027, 0, 5, 23);
  const FETE = Date.UTC(2026, 11, 31, 23), FIN_FETE = FETE + 864e5, RATTRAPAGE = 48 * 36e5, REJEU = 5;
  const voulu = new URLSearchParams(location.search).get("nouvelan");
  if (voulu === "non") return;
  const essai = voulu === "essai" || voulu === "essai-boum", boum = voulu === "essai-boum";
  const calme = !!(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches);
  const q = (s, r) => (r || document).querySelector(s), deux = n => String(n).padStart(2, "0");
  const lire = k => { try { return localStorage.getItem(k); } catch (e) { return "1"; } }, garder = k => { try { localStorage.setItem(k, "1"); } catch (e) { /* sans mémoire */ } };
  const CLE_FEU = "pm-nouvelan-feu", CLE_BOUM = "pm-nouvelan-boum";
  const accueil = () => !location.hash || location.hash === "#";
  const COUL = ["#FFD84A", "#FF7AB8", "#5FE0E6", "#FFF1C9", "#B48CFF", "#FF8A3D"];
  const ENCRE = "#26076D";

  /* ---------- Dessins ---------- */
  const L = {
    B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"], O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"], E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  };
  // Ampoules rangées en six groupes : c'est le groupe qui bat, pas chaque ampoule (six animations au lieu de cent soixante-dix).
  function mot(m) {
    const G = COUL.map(() => ""), P = 10; let x0 = 0, i = 0, lettre = 0;
    const pt = (x, y) => { const k = i++ % COUL.length, C = COUL[lettre % 4], cx = x * P + 5, cy = y * P + 6; G[k] += '<circle cx="' + cx + '" cy="' + cy + '" r="8" fill="' + C + '" opacity=".22"/><circle cx="' + cx + '" cy="' + cy + '" r="4.700" fill="' + C + '"/><circle cx="' + (cx - 1.3) + '" cy="' + (cy - 1.4) + '" r="1.500" fill="#fff"/>'; };
    [...m].forEach(c => {
      if (c === " ") { x0 += 3; return; }
      if (c === "É") { pt(x0 + 2, 1); pt(x0 + 3, 0); }
      L[c === "É" ? "E" : c].forEach((l, y) => [...l].forEach((v, x) => { if (v === "1") pt(x0 + x, y + 2.4); }));
      x0 += 6; lettre++;
    });
    return '<svg class="na-mot" viewBox="0 0 ' + (x0 - 1) * P + ' 97" aria-hidden="true">' + G.map((g, k) => '<g class="na-l" style="--k:' + k + '">' + g + "</g>").join("") + "</svg>";
  }
  // Un flacon : capsule qui saute (.na-cap), bague sertie, verre, liquide doré qui pétille, chiffre sur l'étiquette.
  const flacon = (n, k) => '<svg class="na-fl" viewBox="0 -30 64 134" style="--i:' + k + '" aria-hidden="true">'
    + '<g class="na-bul"><path d="M24 4l-4-14M32 2v-18M40 4l4-14" stroke="#FFF1C9" stroke-width="2.400" stroke-linecap="round"/><circle cx="16" cy="-12" r="2" fill="#FFD84A"/><circle cx="48" cy="-13" r="2" fill="#FFD84A"/></g>'
    + '<path d="M22 14v8C22 27 6 28 6 40v52a9 9 0 0 0 9 9h34a9 9 0 0 0 9-9V40c0-12-16-13-16-18v-8Z" fill="#D9D3FF" fill-opacity=".3" stroke="#EDE6FF" stroke-width="2.200" stroke-linejoin="round"/>'
    + '<path d="M9 44q12-5 23 0t23 0v47a7 7 0 0 1-7 7H16a7 7 0 0 1-7-7Z" fill="url(#naOr)"/><path d="M9 44q12-5 23 0t23 0" fill="none" stroke="#FFF6D6" stroke-width="1.600"/>'
    + '<g fill="#FFFBE8">' + [[17, 0], [46, .9], [31, 1.7]].map(([x, r]) => '<circle class="na-bu" cx="' + x + '" cy="93" r="2" style="--r:' + r + 's"/>').join("") + "</g>"
    + '<rect x="9.500" y="53" width="45" height="38" rx="4" fill="#FFFBF2" stroke="' + ENCRE + '" stroke-width="1.600"/><text x="32" y="84.500" text-anchor="middle" font-family="Lilita One,sans-serif" font-size="35" fill="' + ENCRE + '">' + n + "</text>"
    + '<path d="M12.500 42v7" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>'
    + '<rect x="19" y="5" width="26" height="11" rx="2" fill="url(#naAl)" stroke="' + ENCRE + '" stroke-width="1.500"/><path d="M24 6v9M29 6v9M35 6v9M40 6v9" stroke="#8E8AA6" stroke-width="1"/>'
    + '<g class="na-cap"><rect x="17" y="-2" width="30" height="8" rx="3" fill="' + ["#FF7AB8", "#5FE0E6", "#FF8A3D", "#B48CFF"][k] + '" stroke="' + ENCRE + '" stroke-width="1.600"/><path d="M21 .8h12" stroke="#fff" stroke-width="1.500" stroke-linecap="round" opacity=".8"/></g></svg>';
  const CHAPEAU = c => '<path d="M20 2L35 36Q20 43 5 36Z" fill="' + c + '" stroke="' + ENCRE + '" stroke-width="2" stroke-linejoin="round"/><path d="M15.500 13l9.500 3M11.500 22l17 5.500M8 31l19 6.500" stroke="#FFF6DD" stroke-width="2.600" stroke-linecap="round"/><path d="M20 3l-5-4M20 3V-4M20 3l5-4M20 3l-6 2M20 3l6 2" stroke="#FFD84A" stroke-width="2.400" stroke-linecap="round"/><circle cx="20" cy="2.500" r="3" fill="#FFF1C9" stroke="' + ENCRE + '" stroke-width="1.200"/>';
  const chapeau = (cls, c) => '<svg class="' + cls + '" viewBox="0 -7 40 48" aria-hidden="true">' + CHAPEAU(c) + "</svg>";
  const MEEPLE = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#FFF6DD" stroke="#26076D" stroke-width="2"/><path d="M20 7.500a4.600 4.600 0 0 1 4.500 5.600c4 1 7.600 2.900 7.600 5.200 0 1.900-2.600 2.300-5.200 2.100l2.700 9.600h-6.300L20 24.600 16.700 30h-6.300l2.700-9.600c-2.600.2-5.200-.2-5.200-2.100 0-2.300 3.600-4.200 7.600-5.200A4.600 4.600 0 0 1 20 7.500Z" fill="#ECD567" stroke="#26076D" stroke-width="1.600" stroke-linejoin="round"/></svg>';
  // Fusée-seringue : piston à l'arrière d'où sort la gerbe, corps gradué, embout bouché en guise d'ogive (jamais d'aiguille).
  const FUSEE = '<svg class="na-fu" viewBox="0 0 220 60" aria-hidden="true"><path d="M92 40L4 30l22 9-24 5 25 2-19 9Z" fill="url(#naTr)"/>'
    + '<g class="na-ec">' + [[14, 26], [30, 52], [46, 33], [58, 50], [72, 30], [22, 40]].map(([x, y], i) => '<path style="--i:' + i % 3 + '" d="M' + x + " " + (y - 5) + "l1.500 3.500 3.500 1.500-3.500 1.500-1.500 3.500-1.500-3.500-3.500-1.500 3.500-1.500Z" + '" fill="' + COUL[i % 4] + '"/>').join("") + "</g>"
    + '<rect x="88" y="29" width="7" height="22" rx="3" fill="#FF8A3D" stroke="' + ENCRE + '" stroke-width="1.800"/><rect x="95" y="36" width="16" height="8" fill="#FFD0A8" stroke="' + ENCRE + '" stroke-width="1.600"/><rect x="109" y="25" width="6" height="30" rx="3" fill="#EDE6FF" stroke="' + ENCRE + '" stroke-width="1.800"/>'
    + '<rect x="114" y="30" width="72" height="20" rx="4" fill="#F4F0FF" stroke="' + ENCRE + '" stroke-width="1.900"/><rect x="124" y="32" width="60" height="16" rx="2.500" fill="url(#naOr)"/><path d="M134 32v6M144 32v9M154 32v6M164 32v9M174 32v6" stroke="' + ENCRE + '" stroke-width="1.500"/><path d="M119 34h62" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".75"/>'
    + '<path d="M186 33h7v14h-7Z" fill="#EDE6FF" stroke="' + ENCRE + '" stroke-width="1.600"/><path d="M193 31q17 2 22 9-5 7-22 9Z" fill="#FF7AB8" stroke="' + ENCRE + '" stroke-width="1.900" stroke-linejoin="round"/></svg>';
  // Bouquet : gouttes du logo en couronne.
  const bouquet = (c, d) => '<svg class="na-bq" viewBox="-50 -50 100 100" style="--r:' + d + 's" aria-hidden="true">' + Array.from({ length: 12 }, (_, i) => '<g transform="rotate(' + i * 30 + ')"><path d="M0-46C2.500-40 4-38 4-35a4 4 0 0 1-8 0c0-3 1.500-5 4-11Z" fill="' + c + '"/><path d="M0-27V-16" stroke="#FFF1C9" stroke-width="1.800" stroke-linecap="round" opacity=".8"/></g>').join("") + "</svg>";
  const DEF = '<svg class="na-defs" width="0" height="0" aria-hidden="true"><defs>'
    + '<linearGradient id="naOr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE98A"/><stop offset=".6" stop-color="#F6B93C"/><stop offset="1" stop-color="#D98A12"/></linearGradient>'
    + '<linearGradient id="naAl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#A9A5BD"/><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#9A96B0"/></linearGradient>'
    + '<linearGradient id="naTr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF7AB8" stop-opacity="0"/><stop offset=".6" stop-color="#FFB03D"/><stop offset="1" stop-color="#FFF6C2"/></linearGradient>'
    + '<radialGradient id="naBo" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#8D6BE8"/><stop offset=".38" stop-color="#43209C"/><stop offset="1" stop-color="#150440"/></radialGradient>'
    + '<radialGradient id="naFl"><stop offset="0" stop-color="#FFF6C2"/><stop offset=".4" stop-color="#FFB03D" stop-opacity=".75"/><stop offset="1" stop-color="#FF5A2A" stop-opacity="0"/></radialGradient></defs></svg>';

  /* ---------- Bombe ---------- */
  const SEG = { a: "M2 1h6l-1 1.600H3z", b: "M8.400 1.400l.6.6v6.200l-1.400-.8V3z", c: "M8.400 16.600l.6-.6V9.800l-1.400.8V15z", d: "M2 17h6l-1-1.600H3z", e: "M1.600 16.600L1 16V9.800l1.400.8V15z", f: "M1.600 1.400L1 2v6.200l1.400-.8V3z", g: "M1.600 9l1.200-.9h4.400l1.200.9-1.200.9H2.800z" };
  const CAR = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
  const chiffres = v => [...deux(v)].map((c, i) => '<g transform="translate(' + i * 15 + ' 0) scale(1.400)">' + Object.keys(SEG).map(k => '<path d="' + SEG[k] + '"' + (CAR[c].includes(k) ? ' class="on"' : "") + "/>").join("") + "</g>").join("");
  // La mèche part du goulot : elle brûle par le bout libre, la flamme recule vers la bombe.
  const MECHE = "M180 66C186 40 214 36 220 52 226 68 250 62 246 40 243 24 222 14 200 16 176 18 160 10 146 12";
  const BOMBE = '<svg class="na-bs" viewBox="0 0 280 238" aria-hidden="true"><ellipse cx="140" cy="230" rx="84" ry="7" fill="' + ENCRE + '" opacity=".25"/>'
    + '<path d="M104 214q-26 2-24 15h36ZM176 214q26 2 24 15h-36Z" fill="#FF7AB8" stroke="' + ENCRE + '" stroke-width="3" stroke-linejoin="round"/>'
    + '<path d="' + MECHE + '" fill="none" stroke="#B9A98A" stroke-width="3" stroke-dasharray="2 5" opacity=".7"/><path class="na-me" d="' + MECHE + '" fill="none" stroke="' + ENCRE + '" stroke-width="9" stroke-linecap="round"/><path class="na-me" d="' + MECHE + '" fill="none" stroke="#FFF1C9" stroke-width="4.500" stroke-linecap="round"/>'
    + '<g transform="rotate(26 140 138)"><rect x="120" y="42" width="40" height="22" rx="5" fill="url(#naAl)" stroke="' + ENCRE + '" stroke-width="3.500"/></g>'
    + '<circle cx="140" cy="138" r="84" fill="url(#naBo)" stroke="' + ENCRE + '" stroke-width="4"/><path d="M76 116C82 92 98 76 116 70" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".55"/><circle cx="71" cy="131" r="4" fill="#fff" opacity=".55"/>'
    + '<g transform="translate(58 14) rotate(-27 40 50) scale(1.500)">' + CHAPEAU("#FF7AB8") + "</g>"
    + '<g class="na-ye"><ellipse cx="122" cy="102" rx="11" ry="13" fill="#fff" stroke="' + ENCRE + '" stroke-width="2.500"/><ellipse cx="160" cy="102" rx="11" ry="13" fill="#fff" stroke="' + ENCRE + '" stroke-width="2.500"/><circle cx="126" cy="100" r="5" fill="' + ENCRE + '"/><circle cx="164" cy="100" r="5" fill="' + ENCRE + '"/><circle cx="128" cy="98" r="1.700" fill="#fff"/><circle cx="166" cy="98" r="1.700" fill="#fff"/></g>'
    + '<path d="M110 86l19 2M172 84l-19 4" stroke="#FFD84A" stroke-width="4.500" stroke-linecap="round"/>'
    + '<rect x="48" y="122" width="184" height="62" rx="11" fill="#ECD567" stroke="' + ENCRE + '" stroke-width="3.500"/><rect class="na-ecr" x="56" y="129" width="168" height="48" rx="6" fill="#1B0B4B"/>'
    + [0, 1, 2, 3].map(i => '<g class="na-n" transform="translate(' + (62.5 + i * 42) + ' 133)"></g><text x="' + (77 + i * 42) + '" y="173" text-anchor="middle">' + ["jours", "h", "min", "s"][i] + "</text>" + (i ? '<g class="na-pt"><circle cx="' + (56.6 + i * 42) + '" cy="141" r="1.900"/><circle cx="' + (56.6 + i * 42) + '" cy="150" r="1.900"/></g>' : "")).join("")
    + '<path d="M118 196q22 17 44 0-4 19-22 19t-22-19Z" fill="#FF7AB8" stroke="' + ENCRE + '" stroke-width="3" stroke-linejoin="round"/><path d="M121 198q19 11 38 0" stroke="#fff" stroke-width="4" fill="none"/>'
    + '<g class="na-fla"><circle r="21" fill="url(#naFl)"/><g class="na-eti">' + Array.from({ length: 8 }, (_, i) => '<path transform="rotate(' + (i * 45 + 10) + ')" d="M0-7V' + (i % 2 ? -15 : -20) + '" stroke="' + (i % 2 ? "#FF8A3D" : "#FF5A2A") + '" stroke-width="2.600" stroke-linecap="round"/>').join("") + '</g><circle r="5.500" fill="#FFF6C2" stroke="#FF8A3D" stroke-width="2.500"/></g></svg>';

  const CSS = `@font-face{font-family:"Lilita One";src:url(fonts/lilita-one-latin-400-normal.woff2);font-display:swap}
.na-defs{position:absolute}
.na-fan{position:absolute;top:0;left:0;right:0;height:32px;overflow:hidden;pointer-events:none;z-index:2}.na-fan svg{display:block;width:100%;height:32px}
.na-ban{position:relative;box-sizing:border-box;overflow:hidden;max-width:600px;margin:14px 0 18px;padding:67px 14px 14px;border:3px solid #26076D;border-radius:22px;background:radial-gradient(90% 70% at 50% 62%,#5A2BB0 0,transparent 70%),linear-gradient(#12063A,#2A1070 70%,#3D1A8E);box-shadow:5px 5px 0 #26076D,inset 0 0 0 2px rgba(255,216,74,.6);color:#FFF6DD;text-align:center;isolation:isolate;animation:naEntre .7s cubic-bezier(.2,.9,.3,1.2) both}
.na-ban::before{content:"";position:absolute;inset:0;z-index:-2;pointer-events:none;opacity:.8;background-image:radial-gradient(1.4px 1.4px at 10% 20%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 28% 58%,#FFE9A8 99%,transparent),radial-gradient(1.6px 1.6px at 52% 9%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 74% 46%,#fff 99%,transparent),radial-gradient(1.5px 1.5px at 90% 24%,#FFE9A8 99%,transparent),radial-gradient(1.3px 1.3px at 5% 74%,#fff 99%,transparent)}
.na-bq{position:absolute;z-index:-1;width:112px;height:112px;opacity:0;animation:naBouq 5.4s ease-out var(--r) infinite}
.na-bq:nth-of-type(1){left:-22px;top:112px}.na-bq:nth-of-type(2){right:-20px;top:104px}.na-bq:nth-of-type(3){left:calc(50% - 56px);top:104px}
.na-mot{display:block;width:min(100%,500px);height:auto;margin:0 auto;overflow:visible}
.na-l{animation:naBat 4.2s steps(1) calc(var(--k)*-.7s) infinite}
.na-an{display:flex;justify-content:center;gap:clamp(6px,2.4vw,14px);margin:2px 0 0}
.na-fl{width:clamp(54px,16.500vw,76px);height:auto;overflow:visible}.na-fl:nth-child(odd){rotate:-3deg}.na-fl:nth-child(even){rotate:3deg}
.na-cap,.na-bul{transform-box:fill-box;transform-origin:50% 100%}
.na-cap{animation:naCap 7.2s calc(var(--i)*.55s + 1s) infinite}.na-bul{opacity:0;animation:naGic 7.2s calc(var(--i)*.55s + 1s) infinite}
.na-bu{opacity:0;animation:naBulle 2.6s linear var(--r) infinite}
.na-txt{margin:9px auto 0;max-width:32em;font:700 1rem/1.35 var(--display,system-ui);text-shadow:0 2px 0 rgba(8,0,31,.5);text-wrap:balance}
.na-sig{margin:4px 0 0;font:600 .8rem/1.25 var(--mono,ui-monospace,monospace);color:#FFD84A}
.na-voir{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin:9px 0 0;padding:6px 18px;border:2px solid #26076D;border-radius:999px;background:linear-gradient(#FFE98A,#F6B93C);box-shadow:0 4px 0 #93600F;color:#26076D;font:800 .92rem/1.15 var(--display,system-ui);cursor:pointer}
.na-voir:active{transform:translateY(3px);box-shadow:0 1px 0 #93600F}.na-voir:focus-visible{outline:3px solid #fff;outline-offset:3px}.na-voir[hidden]{display:none}
.na-vol{position:absolute;top:13px;left:0;z-index:3;width:206px;height:56px;pointer-events:none;transform:translateX(-220px);animation:naVol var(--d,13s) linear infinite;will-change:transform}
.na-vol>div{position:relative;width:100%;height:100%;animation:naBerce 1.5s ease-in-out infinite alternate}
.na-fu{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.na-ec path{animation:naPet .9s steps(1) calc(var(--i)*-.3s) infinite}
.na-av{position:absolute;left:121px;top:1px;width:31px;height:31px}.na-av svg{display:block;width:100%;height:100%}.na-av+.na-cv{position:absolute;left:125px;top:-12px;width:17px;height:20px;transform:rotate(-14deg);overflow:visible}
.pm .pm-d svg.na-ch{position:absolute;inset:auto;left:-3%;top:-27%;width:36%;height:auto;z-index:4;transform:rotate(-24deg);filter:drop-shadow(0 2px 0 rgba(38,7,109,.35));pointer-events:none;overflow:visible}
.na-feu{position:fixed;inset:0;width:100%;height:100%;z-index:1200;pointer-events:none}
/* Minuteur bombe */
.jc-une.at:has(+.na-b) .at-r{display:none!important}
.jc-une[hidden]+.na-b{display:none}
.na-b{position:relative;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,270px) minmax(0,1fr);align-items:center;gap:4px 16px;max-width:60ch;margin:14px 0 0;padding:12px 16px 12px 10px;border:3px solid #26076D;border-radius:20px;color:#26076D;text-align:left;font:600 .9rem/1.3 var(--display,sans-serif);box-shadow:5px 5px 0 var(--shadow,#0003);isolation:isolate;
 background:radial-gradient(circle at 26% 54%,#FFF6D6 0 22%,#FFF6D600 60%),repeating-conic-gradient(from 4deg at 26% 54%,#FFE27A 0 12deg,#FFCF5C 12deg 24deg)}
.na-b::before,.na-b::after{content:"";position:absolute;top:-21px;width:7px;height:23px;border:2.5px solid #26076D;border-radius:5px;background:#ECD567}.na-b::before{left:17%}.na-b::after{right:17%}
.na-bs{display:block;width:100%;height:auto;overflow:visible}
.na-bs text{font:700 10.500px/1 var(--display,sans-serif);fill:#D9CCFF}
.na-n path{fill:#ffffff14}.na-n path.on{fill:#FFE98A;stroke:#FFE98A;stroke-width:.6;stroke-linejoin:round}.na-pt{fill:#FFE98A}.na-b.tic .na-pt{opacity:.25}
.na-eti{animation:naEti .36s steps(1) infinite}
.na-ye{transform-box:fill-box;transform-origin:50% 60%;animation:naCil 5s infinite}
.na-bt small{display:block;font:700 .7rem/1.2 var(--mono,monospace);letter-spacing:.06em;text-transform:uppercase}
.na-bt b{display:block;margin:4px 0 6px;font:400 1.6rem/1.04 "Lilita One",var(--display,sans-serif);text-wrap:balance}
.na-bt span{display:block;text-wrap:balance;font:600 .92rem/1.35 var(--display,system-ui)}
.na-b.vif .na-bs{animation:naTr .25s ease-in-out infinite}.na-b.vif .na-ecr{fill:#B3122A}
.na-b.fini{display:block;padding:14px 16px;text-align:center}.na-b.fini .na-bs{display:none}.na-b.fini .na-bt b{font-size:2rem}
.na-b.fini.saute{animation:naSaute .55s ease-out both}
.na-onde{position:absolute;left:50%;top:50%;z-index:-1;width:150px;height:150px;margin:-75px;border-radius:50%;border:12px solid #FF8A3D;opacity:0;animation:naOnde .8s ease-out both;pointer-events:none}
.na-veille,.na-veille *{animation-play-state:paused!important}
/* Menu au premier écran : l'annonce, puis la citation et les rappels passent dessous */
.hero-in>div:has(>.na-ban,>.na-b){display:flex;flex-direction:column}
.hero-in>div:has(>.na-ban,>.na-b)>:is(.jc-une,.na-b){order:1}.hero-in>div:has(>.na-ban,>.na-b)>:is(.pensee,.rp,.vk-une){order:2}
@media(max-width:560px){.na-ban{padding:63px 10px 12px;border-radius:18px}.na-txt{font-size:.92rem}.na-vol{width:176px;height:48px}.na-av{left:103px;width:27px;height:27px}.na-av+.na-cv{left:106px;top:-11px;width:15px;height:18px}}
@media(max-width:560px),(min-width:861px) and (max-width:1010px){.na-b{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center;padding:10px 12px 14px;background:radial-gradient(circle at 50% 40%,#FFF6D6 0 26%,#FFF6D600 62%),repeating-conic-gradient(from 4deg at 50% 40%,#FFE27A 0 12deg,#FFCF5C 12deg 24deg)}.na-bs{width:min(100%,270px)}}
/* Ordinateur, le 1er janvier : la poche surprise monte à côté de la pancarte, sinon elle couvre le menu */
@media(min-width:1011px){.hero-in:has(>div>.na-ban)>.bagzone{align-self:start}}
@keyframes naEntre{from{opacity:0;transform:translateY(-10px) scale(.97)}}
@keyframes naBat{0%,66%{opacity:1}67%,99%{opacity:.5}}
@keyframes naBouq{0%{opacity:0;transform:scale(.1)}8%{opacity:1}32%{opacity:.75;transform:scale(1)}48%,100%{opacity:0;transform:translateY(12px) scale(1.06)}}
@keyframes naCap{0%{transform:none}3%{transform:translateY(2px)}10%{transform:translate(7px,-22px) rotate(48deg)}15%{transform:translate(10px,-18px) rotate(120deg)}24%{transform:translateY(0) rotate(360deg)}100%{transform:rotate(360deg)}}
@keyframes naGic{0%,3%{opacity:0;transform:scaleY(.2)}8%{opacity:1;transform:none}18%,100%{opacity:0;transform:none}}
@keyframes naBulle{0%{opacity:0;transform:none}15%{opacity:.9}80%{opacity:.9}100%{opacity:0;transform:translateY(-46px)}}
@keyframes naVol{from{transform:translateX(-220px)}to{transform:translateX(var(--w,110vw))}}
@keyframes naBerce{from{transform:translateY(-1px) rotate(-3deg)}to{transform:translateY(4px) rotate(1deg)}}
@keyframes naPet{50%{opacity:.15}}
@keyframes naEti{50%{transform:rotate(22deg) scale(.82)}}
@keyframes naCil{0%,92%,100%{transform:none}95%{transform:scaleY(.1)}}
@keyframes naTr{25%{transform:translate(-2px,1px) rotate(-1deg)}75%{transform:translate(2px,-1px) rotate(1deg)}}
@keyframes naSaute{0%{transform:scale(.7)}60%{transform:scale(1.06)}}
@keyframes naOnde{0%{opacity:1;transform:scale(.2)}100%{opacity:0;transform:scale(3.4)}}
@media(prefers-reduced-motion:reduce){.na-ban,.na-ban *,.na-b,.na-b *{animation:none!important}.na-bq{opacity:.75}.na-bu{opacity:.8}.na-bu:nth-child(1){translate:0 -34px}.na-bu:nth-child(2){translate:0 -44px}.na-vol{left:50%;transform:translateX(-58%)}}
@media print{.na-ban,.na-fan,.na-ch,.na-feu,.na-b{display:none!important}}`;

  let stylee = false;
  const styler = () => { if (stylee) return; stylee = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); document.body.insertAdjacentHTML("beforeend", DEF); };
  const io = "IntersectionObserver" in window ? new IntersectionObserver(E => E.forEach(e => { e.target.classList.toggle("na-veille", !e.isIntersecting); if (e.isIntersecting && e.target === bombe) battre(); }), { rootMargin: "60px 0px" }) : null;

  /* ---------- Feu d'artifice et cotillons (canevas, retiré à la fin) ---------- */
  // bouquets : [instant en ms, x, y (parts de l'écran), nombre d'étincelles] ; pluie : cotillons tombant du haut ; gerbe : cotillons projetés d'un point.
  function feu(bouquets, pluie, gerbe) {
    if (calme || q(".na-feu")) return;
    const c = document.createElement("canvas"), x = c.getContext("2d"); if (!x) return;
    c.className = "na-feu"; c.setAttribute("aria-hidden", "true");
    const W = innerWidth, H = innerHeight, D = Math.min(1.5, devicePixelRatio || 1); c.width = W * D; c.height = H * D; x.scale(D, D); document.body.appendChild(c);
    const al = (a, b) => a + Math.random() * (b - a), P = [], B = bouquets.slice();
    const cot = (px, py, vx, vy, r) => P.push({ k: 1, x: px, y: py, vx, vy, r, v: 1, d: 0.16, a: al(0, 6), w: al(-7, 7), c: COUL[Math.floor(al(0, COUL.length))], l: al(5, 9) });
    for (let i = 0; i < pluie; i++) cot(al(0, W), al(-40, -10), al(-25, 25), al(70, 130), al(0, 4));
    if (gerbe) for (let i = 0; i < 80; i++) { const g = al(-Math.PI, 0), v = al(180, 620); cot(gerbe[0], gerbe[1], Math.cos(g) * v, Math.sin(g) * v, 0); }
    let t = 0, avant = performance.now();
    const pas = n => {
      const d = Math.min(0.05, (n - avant) / 1000); avant = n; t += d;
      while (B.length && B[0][0] <= t * 1000) { const [, bx, by, nb] = B.shift(), k = Math.floor(al(0, COUL.length)), V = Math.min(W, 700) * 0.42; for (let i = 0; i < nb; i++) { const g = i / nb * 6.283, v = V * al(0.55, 1); P.push({ k: 0, x: bx * W, y: by * H, vx: Math.cos(g) * v, vy: Math.sin(g) * v, v: 1, d: al(0.5, 0.75), r: 0, c: i % 3 ? COUL[k] : "#FFF6D6" }); } }
      x.clearRect(0, 0, W, H);
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; if (p.r > 0) { p.r -= d; continue; }
        p.v -= p.d * d; const f = Math.exp(-(p.k ? 1.1 : 1.7) * d); p.vx *= f; p.vy = p.vy * f + (p.k ? 170 : 70) * d; p.x += p.vx * d; p.y += p.vy * d;
        if (p.v <= 0 || p.y > H + 20) { P.splice(i, 1); continue; }
        x.globalAlpha = Math.min(1, p.v * 2); x.fillStyle = x.strokeStyle = p.c;
        if (p.k) { p.a += p.w * d; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(p.a * 1.7)); x.fillRect(-p.l / 2, -p.l / 3, p.l, p.l * 0.66); x.restore(); }
        else { x.lineWidth = 2.4; x.lineCap = "round"; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07); x.stroke(); }
      }
      if (t < 12 && (P.length || B.length)) requestAnimationFrame(pas); else c.remove();
    };
    requestAnimationFrame(pas);
  }
  const occupe = () => { const H = document.documentElement.classList; return H.contains("eg-plein") || H.contains("bt-plein-on") || H.contains("pl-cer-on") || Boolean(q("#egTime,.eg-ill.jeu,.ct-plein")); };
  function ouvrirFeu() {
    if (calme || !ban || !accueil() || document.hidden || occupe() || (!essai && lire(CLE_FEU)) || (essai && ouvrirFeu.vu)) return;
    ouvrirFeu.vu = true; if (!essai) garder(CLE_FEU);
    feu([[300, .28, .2, 40], [1300, .74, .16, 44], [2300, .5, .3, 48], [3400, .2, .34, 40], [4300, .82, .32, 44], [5300, .48, .16, 56]], 60);
  }

  /* ---------- Pancarte du 1er janvier ---------- */
  let ban = null, fan = null;
  const jour = () => essai || (Date.now() >= FETE && Date.now() < FIN_FETE);
  function pancarte() {
    if (!jour()) { if (ban) { ban.remove(); fan.remove(); document.querySelectorAll(".na-ch").forEach(e => e.remove()); ban = fan = null; } return; }
    const hero = q(".hero"), ancre = q(".hero .pensee"); if (ban || !hero || !ancre) return;
    styler();
    ban = document.createElement("div"); ban.className = "na-ban"; ban.setAttribute("role", "group"); ban.setAttribute("aria-label", "Bonne année 2027 ! Lot 2027 libéré : 365 doses de bonne humeur, une par jour.");
    ban.innerHTML = '<div class="na-vol" aria-hidden="true"><div>' + FUSEE + '<span class="na-av">' + MEEPLE + "</span>" + chapeau("na-cv", "#5FE0E6") + "</div></div>" + bouquet("#FFD84A", 0.4) + bouquet("#FF7AB8", 2.2) + bouquet("#5FE0E6", 3.9)
      + mot("BONNE ANNÉE") + '<div class="na-an" aria-hidden="true">' + [..."2027"].map(flacon).join("") + '</div><p class="na-txt" aria-hidden="true">Lot 2027 libéré : 365 doses de bonne humeur, une par jour.</p><p class="na-sig" aria-hidden="true">Péremption : 31/12/2027, zéro reliquat</p><button type="button" class="na-voir" hidden>Une mèche brûle plus bas</button>';
    ancre.parentNode.insertBefore(ban, ancre);
    q(".na-voir", ban).addEventListener("click", () => { const a = q(".jc-une"); if (a) a.scrollIntoView({ block: "start", behavior: calme ? "auto" : "smooth" }); });
    const regler = () => { if (!ban) return; const w = ban.clientWidth; ban.style.setProperty("--w", w + 20 + "px"); ban.style.setProperty("--d", Math.max(8, (w + 240) / 62).toFixed(1) + "s"); };
    regler(); addEventListener("resize", regler);
    fan = document.createElement("div"); fan.className = "na-fan"; fan.setAttribute("aria-hidden", "true");
    let f = ""; for (let i = 0; i < 40; i++) { const y = 5 + 7 * Math.sin((i % 8 + .5) / 8 * Math.PI); f += '<path d="M' + (i * 30 + 3) + " " + y + "h24l-12 " + 17 + 'z" fill="' + COUL[i % COUL.length] + '" stroke="' + ENCRE + '" stroke-width="1.500" stroke-linejoin="round"/>'; }
    let fil = "M0 4"; for (let i = 0; i < 5; i++) fil += "q120 16 240 0"; fan.innerHTML = '<svg viewBox="0 0 1200 32" preserveAspectRatio="xMidYMin slice">' + f + '<path d="' + fil + '" fill="none" stroke="' + ENCRE + '" stroke-width="1.800"/></svg>';
    hero.appendChild(fan);
    if (io) io.observe(ban);
    try {
      const A = window.PharmacoAcces, qui = A && A.identite && A.identite();
      if (qui && qui.avatar && A.dessin) A.dessin(qui.avatar, qui.brigade).then(s => { const v = ban && q(".na-av", ban); if (v && typeof s === "string" && s.indexOf("<svg") >= 0) v.innerHTML = s; }).catch(() => { /* meeple doré */ });
    } catch (e) { /* meeple doré */ }
  }
  const chapeauter = () => { if (ban) document.querySelectorAll(".pm .pm-d").forEach((d, i) => { if (!q(".na-ch", d)) d.insertAdjacentHTML("beforeend", chapeau("na-ch", COUL[(i + 1) % COUL.length])); }); };

  /* ---------- Vie de la bombe ---------- */
  let bombe = null, fin = OUVRE, tic = 0, fini = false, lu = "", attend = false;
  const quand = () => { const P = o => new Intl.DateTimeFormat("fr-FR", Object.assign({ timeZone: "Europe/Paris" }, o)), d = new Date(OUVRE), h = Number(P({ hour: "2-digit", hourCycle: "h23" }).format(d).replace(/\D/g, "")), n = t => P({ day: "numeric" }).format(t), m = P({ month: "long" }).format(d); return h ? "le " + n(d) + " " + m + " à " + h + " h" : "dans la nuit du " + n(new Date(OUVRE - 36e5)) + " au " + n(d) + " " + m; };
  function poserBombe() {
    const a = q(".hero .jc-une"); if (!a) return;
    const ouverte = a.dataset.etat === "ouverte";
    if (bombe) {
      if (a.nextElementSibling !== bombe) a.insertAdjacentElement("afterend", bombe);
      if (ouverte && !fini && !attend) { if (calme) return oter(); fin = Math.min(fin, Date.now() + REJEU * 1000); battre(); } // le serveur a ouvert avant l'horloge de l'appareil
      if (ouverte && fini) setTimeout(oter, 6000);
      return;
    }
    if (ouverte && (calme || lire(CLE_BOUM) || Date.now() > OUVRE + RATTRAPAGE)) return;
    if (!ouverte && fini) return;
    styler();
    bombe = document.createElement("div"); bombe.className = "na-b"; bombe.setAttribute("role", "group"); bombe.setAttribute("aria-label", "Minuteur : ouverture de la salle d'arcade");
    bombe.innerHTML = '<div class="na-tm" role="timer">' + BOMBE + '</div><div class="na-bt"><small>Minuteur du nouvel an</small><b>Mèche allumée, ne pas désamorcer</b><span>La salle d\'arcade ouvre ' + quand() + ". Effet attendu : cotillons.</span></div>";
    a.insertAdjacentElement("afterend", bombe);
    if (io) io.observe(bombe);
    fin = boum ? Date.now() + 12000 : OUVRE;
    if (ouverte) { // rattrapage : les dernières secondes partent quand la bombe est sous les yeux
      attend = true; dessiner(REJEU);
      if (!("IntersectionObserver" in window)) return oter();
      const v = new IntersectionObserver(E => { if (E.some(e => e.isIntersecting) && !document.hidden) { v.disconnect(); attend = false; fin = Date.now() + REJEU * 1000; battre(); } }, { threshold: .7 }); v.observe(bombe);
    } else battre();
  }
  const oter = () => { clearTimeout(tic); if (bombe) bombe.remove(); bombe = null; };
  function dessiner(r) {
    [Math.floor(r / 86400), Math.floor(r / 3600) % 24, Math.floor(r / 60) % 60, r % 60].forEach((v, i) => { const g = bombe.querySelectorAll(".na-n")[i]; if (g.dataset.v !== String(v)) { g.dataset.v = v; g.innerHTML = chiffres(v); } });
    bombe.classList.toggle("tic", r % 2 === 1 && !calme); bombe.classList.toggle("vif", r <= 10);
    const m = bombe.querySelectorAll(".na-me"), l = m[0].getTotalLength(), k = Math.max(0.04, Math.min(1, r * 1000 / (OUVRE - FETE))), p = m[0].getPointAtLength(l * k);
    m.forEach(e => e.setAttribute("stroke-dasharray", (l * k).toFixed(1) + " 999")); q(".na-fla", bombe).setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")");
    const j = Math.floor(r / 86400), h = Math.floor(r / 3600) % 24, dit = "Ouverture de la salle d'arcade dans " + (j ? j + (j > 1 ? " jours " : " jour ") : "") + (j || h ? h + " h " : "") + (r < 60 ? "moins d'une minute" : Math.floor(r / 60) % 60 + " min");
    if (dit !== lu) { lu = dit; q(".na-tm", bombe).setAttribute("aria-label", dit); }
  }
  function battre() {
    clearTimeout(tic); if (!bombe || fini || attend) return;
    const r = Math.ceil((fin - Date.now()) / 1000);
    if (r <= 0) return exploser();
    if (!bombe.classList.contains("na-veille") && !document.hidden) dessiner(r);
    tic = setTimeout(battre, Math.max(60, (fin - Date.now()) % 1000 + 5));
  }
  function exploser() {
    fini = true; const b = q(".na-bs", bombe).getBoundingClientRect(), vue = b.width > 0 && b.bottom > 0 && b.top < innerHeight && !document.hidden && !occupe();
    if (vue && !boum) garder(CLE_BOUM); // pas vue : rejouée à la prochaine visite
    bombe.classList.remove("vif", "tic"); bombe.classList.add("fini");
    q(".na-tm", bombe).setAttribute("aria-label", "Salle d'arcade libérée");
    q(".na-bt", bombe).innerHTML = "<small>Résultat du contrôle</small><b>Boum : lot libéré !</b><span>Aucun blessé, beaucoup de cotillons. La salle d'arcade est ouverte.</span>";
    if (vue && !calme) { bombe.classList.add("saute"); bombe.insertAdjacentHTML("beforeend", '<i class="na-onde"></i>'); feu([[0, (b.left + b.width / 2) / innerWidth, Math.max(.05, (b.top + b.height / 2) / innerHeight), 60], [900, .25, .2, 36], [1700, .75, .24, 36]], 0, [b.left + b.width / 2, b.top + b.height / 2]); try { if (window.PharmacoVibre) window.PharmacoVibre("boum"); } catch (e) { /* rien */ } }
    const a = q(".hero .jc-une"); if (a && a.dataset.etat === "ouverte") setTimeout(oter, 6000);
  }

  /* ---------- Conduite ---------- */
  function suivre() {
    pancarte(); chapeauter(); poserBombe();
    if (ban) q(".na-voir", ban).hidden = !(bombe && !fini && accueil());
  }
  function partir() {
    const hero = q(".hero"), p = q(".hero .pensee"); if (!hero || !p) return;
    // Essai avant le 1er janvier : l'affiche n'existe pas encore, on la pose (arcade-teaser.js l'habille).
    if (essai && !/[?&]arcade=non\b/.test(location.search) && Date.now() < FETE && !q(".jc-une")) { const e = document.createElement("div"); e.className = "jc-une"; e.dataset.etat = "annonce"; const voir = () => { e.hidden = !accueil(); }; voir(); addEventListener("hashchange", voir); p.insertAdjacentElement("afterend", e); }
    let d = 0; new MutationObserver(M => { if (!d && M.some(m => !m.target.closest(".na-ban,.na-b,.rp"))) d = setTimeout(() => { d = 0; suivre(); }, 60); }).observe(hero, { childList: true, subtree: true });
    const tour = () => { suivre(); ouvrirFeu(); };
    tour(); setInterval(tour, 30000); addEventListener("hashchange", () => setTimeout(tour, 50)); document.addEventListener("visibilitychange", () => { if (!document.hidden) { tour(); battre(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", partir); else partir();
})();
