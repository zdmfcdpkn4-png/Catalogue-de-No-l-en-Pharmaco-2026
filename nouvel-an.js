/* Nouvel an du site (demande du pharmacien, 30 décembre). Simple affichage : aucun appel serveur.
   - Musique de la pancarte (demande du pharmacien, 31 décembre ; audio/nouvel-an-fete.mp3, extrait de 29,9 s fourni par lui) : en boucle,
     volume 0,3, activée d'office ; elle part au premier geste que le navigateur accepte, à l'accueil seulement, tant que la pancarte est là ;
     bouton haut-parleur dans la pancarte (.na-son), choix gardé sous pm-nouvelan-son ; Web Audio, fichier chargé au premier geste ; elle se
     tait onglet masqué, hors de l'accueil, pendant un jeu, une question, un air du blind test, une cérémonie, la musique du vote ou le
     générique de l'enquête ; témoin window.PharmacoNouvelAnSon.
   - Bruitages (même demande), synthétisés dans le navigateur, sans fichier, sous le même bouton et après le même premier geste : sifflement
     et détonation des fusées du spectacle en plein écran et de l'explosion (pas du ciel de la pancarte, qui tire sans arrêt), bouchon des
     canons à cotillons, tic-tac de la bombe sur ses dix dernières secondes, éclat de verre et bouchon à l'explosion (bruit).
   - Du 1er au 4 janvier 2027 au soir, heure de Paris : une pancarte de nuit sous le titre de l'accueil (.na-ban), dans l'esprit de la
     banderole de Noël : « Bonne année » en ampoules, « 2027 » en quatre flacons qui pétillent et dont les capsules sautent, un message
     du jour, le meeple du joueur identifié (PharmacoAcces, lecture seule ; sinon un meeple doré) à cheval sur une fusée-seringue ;
     des fanions en haut de page (.na-fan), des chapeaux pointus sur les pièces du menu (.na-ch), et une fois par jour et par appareil
     un spectacle en plein écran (.na-feu, sans prise sur les touchers, retiré à la fin) : feux d'artifice, feux de Bengale, cotillons,
     serpentins. Le même moteur anime en continu le ciel de la pancarte (.na-ciel), entre deux serpentins et deux feux de Bengale.
   - Du 1er janvier à l'ouverture de la salle d'arcade : un minuteur bombe (.na-b) accroché sous l'affiche d'annonce que
     jeux-carrousel.js pose et qu'arcade-teaser.js habille (div.jc-une[data-etat="annonce"]). Il remplace à l'affichage le décompte de
     cette affiche (.at-r) ; la mèche se consume avec le temps qui reste. Ballon de verre plein de cotillons sur un socle de flacon serti
     (31 décembre) : il tombe et rebondit à l'arrivée, respire, suit sa mèche des yeux, siffle dans une langue de belle-mère ; il gonfle et
     tremble sur les dix dernières secondes, puis éclate en morceaux de verre et en cotillons. Qui n'était pas là voit, à sa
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
  const FETE = Date.UTC(2026, 11, 31, 23), FIN_FETE = Date.UTC(2027, 0, 4, 23), // du 1er au 4 janvier au soir (demande du pharmacien, 31 décembre)
     RATTRAPAGE = 48 * 36e5, REJEU = 5;
  const voulu = new URLSearchParams(location.search).get("nouvelan");
  if (voulu === "non") return;
  const essai = voulu === "essai" || voulu === "essai-boum", boum = voulu === "essai-boum";
  const calme = !!(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches);
  const q = (s, r) => (r || document).querySelector(s), deux = n => String(n).padStart(2, "0");
  const lire = k => { try { return localStorage.getItem(k); } catch (e) { return "1"; } }, garder = k => { try { localStorage.setItem(k, "1"); } catch (e) { /* sans mémoire */ } };
  const CLE_FEU = "pm-nouvelan-feu", CLE_BOUM = "pm-nouvelan-boum";
  const cleFeu = () => CLE_FEU + "-" + (Math.floor((Date.now() - FETE) / 864e5) + 1); // une fois par jour de fête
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
    + '<rect x="9.500" y="53" width="45" height="38" rx="4" fill="#FFFBF2" stroke="' + ENCRE + '" stroke-width="1.600"/><text x="32" y="87" text-anchor="middle" font-family="Lilita One,sans-serif" font-size="33" fill="' + ENCRE + '">' + n + "</text>"
    + '<rect x="9.500" y="53" width="45" height="6" rx="3" fill="' + ["#FF7AB8", "#5FE0E6", "#FF8A3D", "#B48CFF"][k] + '"/>'
    + '<path d="M22 14v8C22 27 6 28 6 40v52a9 9 0 0 0 9 9h34a9 9 0 0 0 9-9V40c0-12-16-13-16-18v-8Z" fill="url(#naVe)"/><path d="M11.500 50V41q0-7 9-11" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" opacity=".85"/><path d="M13 97h38" stroke="#FFF1C9" stroke-width="1.800" stroke-linecap="round" opacity=".7"/>'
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
    + '<radialGradient id="naBo" cx=".36" cy=".26" r=".9"><stop offset="0" stop-color="#C9B5FF"/><stop offset=".4" stop-color="#7C57DE"/><stop offset="1" stop-color="#2A0F78"/></radialGradient>'
    + '<linearGradient id="naLi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9468F5"/><stop offset=".55" stop-color="#6D3BD6"/><stop offset="1" stop-color="#47209F"/></linearGradient>'
    + '<linearGradient id="naSo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B97A12"/><stop offset=".28" stop-color="#FFF0A8"/><stop offset=".6" stop-color="#F2B838"/><stop offset="1" stop-color="#9A5F08"/></linearGradient>'
    + '<linearGradient id="naVe" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#26076D" stop-opacity="0"/><stop offset="1" stop-color="#26076D" stop-opacity=".5"/></linearGradient>'
    + '<radialGradient id="naFl"><stop offset="0" stop-color="#FFF6C2"/><stop offset=".4" stop-color="#FFB03D" stop-opacity=".75"/><stop offset="1" stop-color="#FF5A2A" stop-opacity="0"/></radialGradient></defs></svg>';

  /* ---------- Bombe ---------- */
  const SEG = { a: "M2 1h6l-1 1.600H3z", b: "M8.400 1.400l.6.6v6.200l-1.400-.8V3z", c: "M8.400 16.600l.6-.6V9.800l-1.400.8V15z", d: "M2 17h6l-1-1.600H3z", e: "M1.600 16.600L1 16V9.800l1.400.8V15z", f: "M1.600 1.400L1 2v6.200l1.400-.8V3z", g: "M1.600 9l1.200-.9h4.400l1.200.9-1.200.9H2.800z" };
  const CAR = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
  const chiffres = v => [...deux(v)].map((c, i) => '<g transform="translate(' + i * 15 + ' 0) scale(1.400)">' + Object.keys(SEG).map(k => '<path d="' + SEG[k] + '"' + (CAR[c].includes(k) ? ' class="on"' : "") + "/>").join("") + "</g>").join("");
  // La mèche part du goulot : elle brûle par le bout libre, la flamme recule vers la bombe.
  const MECHE = "M180 66C186 40 214 36 220 52 226 68 250 62 246 40 243 24 222 14 200 16 176 18 160 10 146 12";
  // Ballon de verre plein de cotillons, posé sur un socle de flacon serti : ni pieds ni corps noir, pour ne ressembler à aucune bombe de jeu connue.
  // .na-ent arrivée (tombe et rebondit), .na-co respiration, .na-vag et .na-cf liquide et cotillons, .na-pu regard, .na-lb langue de belle-mère.
  const SOUS = [[86, 158, 0], [104, 186, 1], [186, 190, 2], [196, 160, 0], [92, 122, 2], [188, 120, 1], [140, 122, 0], [112, 204, 2], [170, 204, 0], [74, 140, 1], [206, 138, 2], [128, 190, 1]];
  const BOMBE = '<svg class="na-bs" viewBox="0 0 280 238" aria-hidden="true"><clipPath id="naCl"><circle cx="140" cy="138" r="80"/></clipPath><ellipse class="na-om" cx="140" cy="231" rx="86" ry="6.500" fill="' + ENCRE + '" opacity=".28"/>'
    + '<path d="M88 207h104l9 20q1 5-5 5H84q-6 0-5-5Z" fill="url(#naSo)" stroke="' + ENCRE + '" stroke-width="3.500" stroke-linejoin="round"/><path d="' + Array.from({ length: 11 }, (_, i) => "M" + (92 + i * 9.6) + " 212l" + ((i - 5) * .75).toFixed(1) + " 15").join("") + '" stroke="#8A5A08" stroke-width="1.800" opacity=".55"/><path d="M90 211h100" stroke="#FFF6D6" stroke-width="2.500" stroke-linecap="round" opacity=".85"/>'
    + '<g class="na-ent"><g transform="translate(0 -5)"><g class="na-co">'
    + '<path d="' + MECHE + '" fill="none" stroke="#B08A3A" stroke-width="3" stroke-dasharray="2 5" opacity=".6"/><path class="na-me" d="' + MECHE + '" fill="none" stroke="' + ENCRE + '" stroke-width="9.500" stroke-linecap="round"/><path class="na-me" d="' + MECHE + '" fill="none" stroke="#FFF1C9" stroke-width="5.500" stroke-linecap="round"/><path class="na-tr" d="' + MECHE + '" fill="none" stroke="#E5487F" stroke-width="5.500"/>'
    + '<g transform="rotate(26 140 138)"><rect x="121" y="45" width="38" height="20" rx="4" fill="url(#naAl)" stroke="' + ENCRE + '" stroke-width="3.200"/><path d="M127 47v16M133 47v16M147 47v16M153 47v16" stroke="#8E8AA6" stroke-width="1.500"/><rect x="117" y="37" width="46" height="11" rx="4.500" fill="#5FE0E6" stroke="' + ENCRE + '" stroke-width="3.200"/><path d="M123 41h20" stroke="#fff" stroke-width="2.400" stroke-linecap="round" opacity=".9"/></g>'
    + '<circle cx="140" cy="138" r="82" fill="url(#naBo)"/>'
    + '<g clip-path="url(#naCl)"><path class="na-vag b" d="M-60 88q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0V230H-60Z" fill="#B48CFF" opacity=".5"/><path class="na-vag" d="M-60 94q20 9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0V230H-60Z" fill="url(#naLi)"/>'
    + [0, 1, 2].map(k => '<g class="na-cf" style="--k:' + k + '">' + SOUS.filter(a => a[2] === k).map(([x, y], i) => i % 2 ? '<circle cx="' + x + '" cy="' + y + '" r="4" fill="' + COUL[(k * 2 + i) % 6] + '"/>' : '<rect x="' + (x - 5) + '" y="' + (y - 3.5) + '" width="10" height="7" rx="1.500" transform="rotate(' + (x * 7) % 90 + " " + x + " " + y + ')" fill="' + COUL[(k * 2 + i) % 6] + '"/>').join("") + "</g>").join("")
    + [[96, 0], [152, 1.3], [184, 2.2], [120, 3]].map(([x, d]) => '<circle class="na-bb" cx="' + x + '" cy="208" r="3" fill="none" stroke="#FFF1FA" stroke-width="1.600" style="--r:' + d + 's"/>').join("")
    + '<path d="M60 138a80 80 0 0 0 160 0 92 74 0 0 1-160 0Z" fill="#12033A" opacity=".22"/></g>'
    + '<circle cx="140" cy="138" r="82" fill="none" stroke="' + ENCRE + '" stroke-width="4.500"/><circle cx="140" cy="138" r="77.500" fill="none" stroke="#fff" stroke-width="2" opacity=".28"/>'
    + '<path d="M73 116C80 92 97 76 118 69" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".78"/><circle cx="70" cy="131" r="4" fill="#fff" opacity=".75"/><path d="M186 82q18 14 24 34" fill="none" stroke="#FFE98A" stroke-width="4" stroke-linecap="round" opacity=".65"/>'
    + '<g transform="translate(58 14) rotate(-27 40 50) scale(1.500)"><g class="na-hat">' + CHAPEAU("#FF7AB8") + '<path d="M20 4L6 36q4 3 8 4Z" fill="#fff" opacity=".28"/></g></g>'
    + '<g class="na-ye"><ellipse cx="121" cy="100" rx="12" ry="14" fill="#fff" stroke="' + ENCRE + '" stroke-width="2.800"/><ellipse cx="161" cy="100" rx="12" ry="14" fill="#fff" stroke="' + ENCRE + '" stroke-width="2.800"/><g class="na-pu"><circle cx="122" cy="101" r="6.200" fill="' + ENCRE + '"/><circle cx="162" cy="101" r="6.200" fill="' + ENCRE + '"/><circle cx="124.500" cy="98" r="2.200" fill="#fff"/><circle cx="164.500" cy="98" r="2.200" fill="#fff"/></g></g>'
    + '<path class="na-so" d="M108 83q10-7 21-2" fill="none" stroke="' + ENCRE + '" stroke-width="5" stroke-linecap="round"/><path class="na-so d" d="M153 81q11-5 21 2" fill="none" stroke="' + ENCRE + '" stroke-width="5" stroke-linecap="round"/>'
    + '<g class="na-lb"><path d="M160 200h62q12 0 12 8t-9 7-6-9" fill="none" stroke="' + ENCRE + '" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/><path d="M160 200h62q12 0 12 8t-9 7-6-9" fill="none" stroke="#5FE0E6" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M166 200h58" stroke="#FFF1C9" stroke-width="7" stroke-dasharray="6 9"/></g>'
    + '<path class="na-rire" d="M122 192q18 9 36 0-3 17-18 17t-18-17Z" fill="#8E1550" stroke="' + ENCRE + '" stroke-width="3" stroke-linejoin="round"/><path class="na-rire" d="M128 205q12-7 24 0-5 4-12 4t-12-4Z" fill="#FF7AB8"/><ellipse class="na-peur" cx="140" cy="199" rx="8" ry="9" fill="#8E1550" stroke="' + ENCRE + '" stroke-width="3"/>'
    + '<path class="na-su" d="M202 88q6 9 0 13-7-3 0-13Z" fill="#BFEFFF" stroke="' + ENCRE + '" stroke-width="1.800"/><path class="na-su b" d="M84 92q6 9 0 13-7-3 0-13Z" fill="#BFEFFF" stroke="' + ENCRE + '" stroke-width="1.800"/>'
    + '<rect x="50" y="127" width="184" height="62" rx="11" fill="' + ENCRE + '" opacity=".35"/><rect x="48" y="122" width="184" height="62" rx="11" fill="url(#naOr)" stroke="' + ENCRE + '" stroke-width="3.500"/><path d="M58 126h164" stroke="#FFFBE8" stroke-width="2.600" stroke-linecap="round" opacity=".9"/>'
    + '<rect class="na-ecr" x="56" y="130" width="168" height="48" rx="6" fill="#1B0B4B" stroke="' + ENCRE + '" stroke-width="2"/><path d="M57 178h166" stroke="#FFF1C9" stroke-width="1.500" stroke-linecap="round" opacity=".6"/>'
    + [0, 1, 2, 3].map(i => '<g class="na-n" transform="translate(' + (62.5 + i * 42) + ' 134)"></g><text x="' + (77 + i * 42) + '" y="173.500" text-anchor="middle">' + ["jours", "h", "min", "s"][i] + "</text>" + (i ? '<g class="na-pt"><circle cx="' + (56.6 + i * 42) + '" cy="142" r="1.900"/><circle cx="' + (56.6 + i * 42) + '" cy="151" r="1.900"/></g>' : "")).join("")
    + '<path d="M62 131h44l-22 46H62a5 5 0 0 1-5-5v-36a5 5 0 0 1 5-5Z" fill="#fff" opacity=".07"/>' + [[52.3, 126.5], [227.7, 126.5], [52.3, 179.7], [227.7, 179.7]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="2.100" fill="#FFF6D6" stroke="#7A5207" stroke-width="1"/>').join("")
    + '<g class="na-fla"><circle class="na-hal" r="24" fill="url(#naFl)"/><g class="na-eti">' + Array.from({ length: 10 }, (_, i) => '<path transform="rotate(' + (i * 36 + 10) + ')" d="M0-6L1.600-' + (i % 2 ? 15 : 22) + 'L-1.600-' + (i % 2 ? 15 : 22) + 'Z" fill="' + (i % 2 ? "#FFD84A" : "#FF6A2A") + '"/>').join("") + '</g>' + [[-22, 0], [-10, .35], [6, .7], [18, 1.05], [-3, 1.3]].map(([x, d], i) => '<circle class="na-br" r="' + (i % 2 ? 1.7 : 2.3) + '" fill="' + (i % 2 ? "#FFF1C9" : "#FF8A3D") + '" style="--x:' + x + "px;--r:" + d + 's"/>').join("") + '<circle r="6" fill="#FFFBE8" stroke="#FFB03D" stroke-width="2.500"/></g></g></g></g></svg>';

  const CSS = `@font-face{font-family:"Lilita One";src:url(fonts/lilita-one-latin-400-normal.woff2);font-display:swap}
.na-defs{position:absolute}
.na-fan{position:absolute;top:0;left:0;right:0;height:32px;overflow:hidden;pointer-events:none;z-index:2}.na-fan svg{display:block;width:100%;height:32px}
.na-ban{position:relative;box-sizing:border-box;overflow:hidden;max-width:600px;margin:14px 0 18px;padding:67px 14px 14px;border:3px solid #26076D;border-radius:22px;background:radial-gradient(90% 70% at 50% 62%,#5A2BB0 0,transparent 70%),linear-gradient(#12063A,#2A1070 70%,#3D1A8E);box-shadow:5px 5px 0 #26076D,inset 0 0 0 2px rgba(255,216,74,.6);color:#FFF6DD;text-align:center;isolation:isolate;animation:naEntre .7s cubic-bezier(.2,.9,.3,1.2) both}
.na-ban::before{content:"";position:absolute;inset:0;z-index:-2;pointer-events:none;opacity:.8;background-image:radial-gradient(1.4px 1.4px at 10% 20%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 28% 58%,#FFE9A8 99%,transparent),radial-gradient(1.6px 1.6px at 52% 9%,#fff 99%,transparent),radial-gradient(1.2px 1.2px at 74% 46%,#fff 99%,transparent),radial-gradient(1.5px 1.5px at 90% 24%,#FFE9A8 99%,transparent),radial-gradient(1.3px 1.3px at 5% 74%,#fff 99%,transparent)}
.na-bq{position:absolute;z-index:-1;width:112px;height:112px;opacity:0;animation:naBouq 5.4s ease-out var(--r) infinite}
.na-bq:nth-of-type(1){left:-22px;top:112px}.na-bq:nth-of-type(2){right:-20px;top:104px}.na-bq:nth-of-type(3){left:calc(50% - 56px);top:104px}
.na-mot,.na-an{will-change:transform}
.na-ciel{position:absolute;inset:0;z-index:-1;width:100%;height:100%;pointer-events:none}
.na-bg{position:absolute;bottom:12px;width:24px;height:60px;overflow:visible;pointer-events:none}.na-bg:nth-of-type(1){left:22px}.na-bg:nth-of-type(2){right:22px}
.na-ru{position:absolute;z-index:-1;top:-6px;width:26px;height:123px;overflow:visible;transform-origin:50% 0;animation:naRu 3.4s ease-in-out infinite alternate;pointer-events:none}.na-ru:nth-of-type(3){left:8px}.na-ru:nth-of-type(4){right:8px;animation-delay:-1.700s}
/* Appareil lent : ne restent animés que le ciel, la fusée et les capsules */
.na-lent :is(.na-l,.na-bu,.na-ru,.na-gb,.na-ec path){animation:none}
.na-gb{animation:naEti .3s steps(1) infinite}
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
.na-b::before,.na-b::after{content:"";position:absolute;top:-22px;width:8px;height:25px;border:2.5px solid #26076D;border-radius:6px;background:linear-gradient(90deg,#B97A12,#FFF0A8 45%,#E3A92B)}.na-b::before{left:17%}.na-b::after{right:17%}
.na-bs{display:block;width:100%;height:auto;overflow:visible}
.na-bs text{font:700 10.500px/1 var(--display,sans-serif);fill:#D9CCFF}
.na-n path{fill:#ffffff12}.na-n path.on{fill:#FFF3B0;stroke:#FFB03D;stroke-opacity:.6;stroke-width:1;paint-order:stroke;stroke-linejoin:round}.na-pt{fill:#FFE98A}.na-b.tic .na-pt{opacity:.25}
.na-bs *{transform-box:fill-box}.na-bs [transform],.na-bs .na-fla *{transform-box:view-box}
.na-ent,.na-co{transform-origin:50% 100%}.na-b.la .na-ent{animation:naPose 1.1s both}.na-b.la .na-om{transform-origin:50% 50%;animation:naOmb 1.1s both}
.na-co{animation:naResp 3.4s ease-in-out infinite}
.na-vag{animation:naVag 3.6s linear infinite}.na-vag.b{animation-duration:5.4s;animation-direction:reverse}
.na-cf{transform-origin:50% 50%;animation:naDer calc(5s + var(--k)*1.7s) ease-in-out calc(var(--k)*-1.300s) infinite alternate}
.na-bb{opacity:0;animation:naBb 4s ease-in var(--r) infinite}
.na-hat{transform-origin:50% 100%;animation:naHat 1.7s ease-in-out infinite alternate}
.na-ye{transform-origin:50% 60%;animation:naCil 4.6s infinite}.na-pu{animation:naReg 9s ease-in-out infinite}
.na-so{transform-origin:50% 100%;animation:naSou 9s ease-in-out infinite;transition:transform .3s}
.na-lb{transform-origin:0 0;opacity:0;animation:naLan 9s infinite}
.na-peur,.na-su{opacity:0}
.na-eti{animation:naEti .3s steps(1) infinite}.na-hal{animation:naHal .7s ease-in-out infinite alternate}
.na-br{opacity:0;animation:naBr 1.6s cubic-bezier(.3,0,.8,.6) var(--r) infinite}
.na-bt small{display:block;font:700 .7rem/1.2 var(--mono,monospace);letter-spacing:.06em;text-transform:uppercase}
.na-bt b{display:block;margin:4px 0 6px;font:400 1.6rem/1.04 "Lilita One",var(--display,sans-serif);text-wrap:balance}
.na-bt span{display:block;text-wrap:balance;font:600 .92rem/1.35 var(--display,system-ui)}
.na-b.vif .na-co{animation:naTr .22s linear infinite}.na-b.vif .na-ent{animation:none;transform:scale(var(--g,1));transition:transform .5s cubic-bezier(.3,1.8,.5,1)}
.na-b.vif .na-ecr{fill:#B3122A}.na-b.vif .na-lb{animation:none}.na-b.vif .na-rire{opacity:0}.na-b.vif .na-peur{opacity:1}.na-b.vif .na-pu{animation:none;transform:translate(3px,-5px)}
.na-b.vif .na-so{animation:none;transform:translateY(-4px) rotate(-16deg)}.na-b.vif .na-so.d{transform:translateY(-4px) rotate(16deg)}.na-b.vif .na-su{animation:naSu .9s ease-in infinite}.na-b.vif .na-su.b{animation-delay:.45s}
.na-b.vif .na-vag,.na-b.vif .na-cf{animation-duration:1s}
.na-b.gonfle .na-ent{transform:scale(1.24);transition:transform .7s cubic-bezier(.5,0,.9,.4)}
.na-pan{position:absolute;inset:0;overflow:visible;pointer-events:none;z-index:2}.na-pan>*{position:absolute;left:var(--ox);top:var(--oy)}
.na-ecl{width:30px;height:36px;margin:-18px -15px;background:linear-gradient(135deg,#EFE7FF,#8A5BF0 55%,#43209C);clip-path:var(--p);animation:naJet var(--t) cubic-bezier(.12,.7,.45,1) both}
.na-pan svg{width:60px;height:72px;margin:-36px -30px;overflow:visible;animation:naJet 1.5s cubic-bezier(.12,.7,.45,1) both}
.na-ecla{width:300px;height:300px;margin:-150px;border-radius:50%;background:radial-gradient(circle,#fff 0 16%,#FFF1A8 32%,#FFB03D88 50%,#FF7AB800 70%);animation:naEcla .6s ease-out both}
.na-b.fini{display:grid;grid-template-columns:minmax(0,1fr);place-content:center;transition:min-height .7s cubic-bezier(.4,0,.2,1);padding:14px 16px;text-align:center}.na-b.fini .na-tm{display:none}.na-b.fini .na-bt b{font-size:2rem}
.na-b.fini.saute{animation:naSaute .55s ease-out both}
.na-onde{position:absolute;left:50%;top:50%;z-index:-1;width:150px;height:150px;margin:-75px;border-radius:50%;border:12px solid #FF8A3D;opacity:0;animation:naOnde .8s ease-out both;pointer-events:none}
.na-veille,.na-veille *{animation-play-state:paused!important}
.na-son{position:absolute;right:34px;top:10px;z-index:6;display:grid;place-items:center;width:36px;height:36px;padding:0;border:2px solid rgba(236,213,103,.8);border-radius:50%;background:linear-gradient(#34187E,#1B0B4B);color:#FFF6DD;cursor:pointer;box-shadow:0 3px 0 #0E0530,inset 0 1px 0 rgba(255,255,255,.25)}
.na-son::after{content:"";position:absolute;inset:-6px}
.na-son:active{transform:translateY(2px);box-shadow:0 1px 0 #0E0530}
.na-son svg{width:20px;height:20px}
.na-son .on{display:none}
.na-son[aria-pressed="true"]{background:linear-gradient(#FFE98A,#F6C83C);color:#26076D;border-color:#FFF6DD}
.na-son[aria-pressed="true"] .on{display:inline}.na-son[aria-pressed="true"] .off{display:none}
/* Menu au premier écran : l'annonce, puis la citation et les rappels passent dessous */
.hero-in>div:has(>.na-ban,>.na-b){display:flex;flex-direction:column}
.hero-in>div:has(>.na-ban,>.na-b)>:is(.jc-une,.na-b){order:1}.hero-in>div:has(>.na-ban,>.na-b)>:is(.pensee,.rp,.vk-une){order:2}
@media(max-width:560px){.na-ru{width:15px;height:71px}.na-bg{width:20px;height:50px}.na-bg:nth-of-type(1){left:16px}.na-bg:nth-of-type(2){right:16px}.na-ban{padding:63px 10px 12px;border-radius:18px}.na-txt{font-size:.92rem}.na-vol{width:176px;height:48px}.na-av{left:103px;width:27px;height:27px}.na-av+.na-cv{left:106px;top:-11px;width:15px;height:18px}}
@media(max-width:560px),(min-width:861px) and (max-width:1010px){.na-b{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center;padding:10px 12px 14px;background:radial-gradient(circle at 50% 40%,#FFF6D6 0 26%,#FFF6D600 62%),repeating-conic-gradient(from 4deg at 50% 40%,#FFE27A 0 12deg,#FFCF5C 12deg 24deg)}.na-bs{width:min(100%,270px)}}
/* Ordinateur, tant que la pancarte est là : la poche surprise monte à côté de la pancarte, sinon elle couvre le menu */
@media(min-width:1011px){.hero-in:has(>div>.na-ban)>.bagzone{align-self:start}}
@keyframes naEntre{from{opacity:0;transform:translateY(-10px) scale(.97)}}
@keyframes naRu{from{transform:rotate(-5deg) scaleY(.94)}to{transform:rotate(6deg) scaleY(1.050)}}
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
@keyframes naTr{25%{transform:translate(-2px,0) rotate(-1.300deg)}75%{transform:translate(2px,0) rotate(1.300deg)}}
@keyframes naPose{0%{transform:translateY(-120px) rotate(-9deg);opacity:0}12%{opacity:1}38%{transform:none}48%{transform:scale(1.100,.86)}64%{transform:translateY(-22px) scale(.97,1.040) rotate(3deg)}80%{transform:scale(1.040,.95)}91%{transform:translateY(-4px)}100%{transform:none}}
@keyframes naOmb{0%{transform:scale(.4);opacity:.1}38%,48%{transform:scale(1.080);opacity:.34}64%{transform:scale(.84);opacity:.2}100%{transform:none}}
@keyframes naResp{0%,100%{transform:none}50%{transform:scale(1.018,.982)}}
@keyframes naVag{to{transform:translateX(80px)}}
@keyframes naDer{from{transform:translate(-5px,5px) rotate(-5deg)}to{transform:translate(6px,-7px) rotate(7deg)}}
@keyframes naBb{0%{opacity:0;transform:none}12%{opacity:.9}70%{opacity:.8;transform:translate(4px,-84px)}85%,100%{opacity:0;transform:translate(0,-104px)}}
@keyframes naHat{from{transform:rotate(-3.500deg)}to{transform:rotate(4deg)}}
@keyframes naReg{0%,16%{transform:none}20%,42%{transform:translate(4px,-6px)}46%,54%{transform:translate(-4px,3px)}58%,100%{transform:none}}
@keyframes naSou{0%,16%,46%,100%{transform:none}21%,42%{transform:translateY(-5px)}}
@keyframes naLan{0%,62%{opacity:0;transform:scaleX(.05)}63%{opacity:1;transform:scaleX(.1)}67%{transform:scaleX(1.080)}69%,75%{transform:scaleX(1)}80%{opacity:1;transform:scaleX(.1)}81%,100%{opacity:0;transform:scaleX(.05)}}
@keyframes naHal{from{transform:scale(.82);opacity:.75}to{transform:scale(1.120)}}
@keyframes naBr{0%{opacity:1;transform:none}25%{transform:translate(calc(var(--x)*.6),-9px)}100%{opacity:0;transform:translate(var(--x),40px)}}
@keyframes naSu{0%{opacity:0;transform:none}20%{opacity:1}100%{opacity:0;transform:translateY(26px)}}
@keyframes naJet{0%{opacity:1;transform:rotate(0)}60%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--a))}}
@keyframes naEcla{0%{opacity:0;transform:scale(.2)}20%{opacity:1}100%{opacity:0;transform:scale(1.700)}}
@keyframes naSaute{0%{transform:scale(.96)}35%{transform:scale(1.035) rotate(.6deg)}65%{transform:scale(.99) rotate(-.4deg)}}
@keyframes naOnde{0%{opacity:1;transform:scale(.2)}100%{opacity:0;transform:scale(3.4)}}
@media(prefers-reduced-motion:reduce){.na-ban,.na-ban *,.na-b,.na-b *{animation:none!important}.na-bq{opacity:.75}.na-bu{opacity:.8}.na-bu:nth-child(1){translate:0 -34px}.na-bu:nth-child(2){translate:0 -44px}.na-vol{left:50%;transform:translateX(-58%)}}
@media print{.na-ban,.na-fan,.na-ch,.na-feu,.na-b{display:none!important}}`;

  let stylee = false;
  const styler = () => { if (stylee) return; stylee = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); document.body.insertAdjacentHTML("beforeend", DEF); };
  const io = "IntersectionObserver" in window ? new IntersectionObserver(E => E.forEach(e => { e.target.classList.toggle("na-veille", !e.isIntersecting); if (e.isIntersecting && e.target === bombe) { bombe.classList.add("la"); battre(); } }), { rootMargin: "60px 0px" }) : null;

  /* ---------- Moteur de fête : fusées, bouquets, feux de Bengale, cotillons, serpentins (canevas) ---------- */
  const al = (a, b) => a + Math.random() * (b - a), une = L => L[Math.floor(Math.random() * L.length)];
  const VIF = ["#FFD84A", "#FF7AB8", "#5FE0E6", "#B48CFF", "#FF8A3D", "#7CF29A"];
  function moteur(x, W, H, son) {
    const P = [], E = [], MAX = 900;
    const met = p => { if (P.length < MAX) P.push(p); };
    const cotillon = (px, py, vx, vy, r) => met({ k: 1, x: px, y: py, vx, vy, r: r || 0, v: 1, d: 0.15, a: al(0, 6), w: al(-7, 7), c: une(COUL), l: al(5, 9) });
    const serpentin = (px, py, vx, vy, r) => met({ k: 2, x: px, y: py, vx, vy, r: r || 0, v: 1.3, d: 0.17, a: al(0, 6), w: al(2.5, 4.5), c: une(VIF), l: Math.round(al(11, 17)), e: al(7, 11) });
    // Bouquets : boule, couronne, saule qui retombe, crépitant, double couleur.
    function bouquet(px, py, R, n, genre) {
      if (son) bruit("boum");
      const g = genre || une(["boule", "boule", "couronne", "saule", "crepite", "double"]), c = une(VIF), c2 = une(VIF);
      met({ k: 5, x: px, y: py, vx: 0, vy: 0, v: 1, d: 3.6, r: 0, c, l: R * 0.9 });
      for (let i = 0; i < n; i++) {
        const t = i / n * 6.283 + al(-0.05, 0.05), v = R * 2.1 * (g === "couronne" ? 0.9 : g === "double" ? (i % 2 ? 0.95 : 0.5) : al(0.35, 1));
        met({ k: 0, x: px, y: py, vx: Math.cos(t) * v, vy: Math.sin(t) * v * (g === "couronne" ? 0.55 : 1), r: 0, v: 1, d: g === "saule" ? 0.38 : al(0.6, 0.85), c: g === "saule" ? "#FFD27A" : g === "double" ? (i % 2 ? c : c2) : i % 5 ? c : "#FFF6D6", g: g === "saule" ? 1.5 : 1, t: g === "saule" ? 0.13 : 0.07, z: g === "crepite" });
      }
    }
    const fusee = (px, py, haut, R, n, genre) => { if (son) bruit("siffle"); met({ k: 3, x: px, y: py, vx: al(-14, 14), vy: -Math.sqrt(2 * 260 * Math.max(20, py - haut)), r: 0, v: 1, d: 0, c: "#FFE9A8", R, n, genre }); };
    // Feu de Bengale : lueur de couleur, gerbe d'étincelles et fumée tant qu'il brûle.
    const bengale = (px, py, c, ech, duree, retard) => E.push({ x: px, y: py, c, e: ech, t: duree, r: retard || 0, q: 0, f: 0 });
    // Lueurs peintes une fois par couleur, puis recopiées : bien moins cher qu'un dégradé à chaque image.
    const LUEUR = {}, lueur = c => { if (LUEUR[c]) return LUEUR[c]; const k = document.createElement("canvas"), y = k.getContext("2d"); k.width = k.height = 64; const h = y.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, c); h.addColorStop(1, c + "00"); y.fillStyle = h; y.fillRect(0, 0, 64, 64); return (LUEUR[c] = k); };
    const halo = (px, py, R, c, o) => { x.globalAlpha = o; x.drawImage(lueur(c), px - R, py - R, 2 * R, 2 * R); };
    function pas(d) {
      x.clearRect(0, 0, W, H); x.lineCap = "round"; x.lineJoin = "round";
      for (let i = E.length - 1; i >= 0; i--) {
        const e = E[i]; if (e.r > 0) { e.r -= d; continue; }
        e.t -= d; if (e.t <= 0) { E.splice(i, 1); continue; }
        const f = Math.min(1, e.t), u = e.e;
        halo(e.x, e.y - 10 * u, 62 * u * al(0.92, 1.05), e.c, 0.6 * f); halo(e.x, e.y - 6 * u, 17 * u, "#FFFFFF", 0.95 * f);
        for (e.q += d * 70 * f; e.q > 1; e.q--) { const g = -1.571 + al(-0.42, 0.42), v = al(60, 190) * u; met({ k: 0, x: e.x, y: e.y - 4 * u, vx: Math.cos(g) * v, vy: Math.sin(g) * v, r: 0, v: al(0.6, 1), d: al(1, 1.6), c: Math.random() < 0.4 ? "#FFF6D6" : e.c, g: 2.2, t: 0.05 }); }
        for (e.f += d * 3; e.f > 1; e.f--) met({ k: 4, x: e.x + al(-4, 4), y: e.y - 26 * u, vx: al(-9, 9), vy: al(-34, -20) * u, r: 0, v: 1, d: 0.42, c: e.c, l: 9 * u });
      }
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; if (p.r > 0) { p.r -= d; continue; }
        p.v -= p.d * d;
        if (p.k === 3) {
          p.vy += 260 * d; p.x += p.vx * d; p.y += p.vy * d;
          x.globalAlpha = 0.9; x.strokeStyle = p.c; x.lineWidth = 2.2; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09); x.stroke();
          if (Math.random() < 0.5) met({ k: 0, x: p.x, y: p.y, vx: al(-12, 12), vy: al(10, 40), r: 0, v: 0.6, d: 1.5, c: "#FFB03D", g: 1, t: 0.03 });
          if (p.vy > -26) { P.splice(i, 1); bouquet(p.x, p.y, p.R, p.n, p.genre); }
          continue;
        }
        if (p.v <= 0 || p.y > H + 130) { P.splice(i, 1); if (p.z && p.y < H) for (let n = 0; n < 2; n++) met({ k: 0, x: p.x, y: p.y, vx: al(-40, 40), vy: al(-40, 40), r: 0, v: 0.5, d: 1.7, c: "#FFFFFF", g: 1, t: 0.04 }); continue; }
        if (p.k === 5) { halo(p.x, p.y, p.l, p.c, p.v * 0.5); continue; }
        const f = Math.exp(-(p.k === 0 ? 1.9 : p.k === 4 ? 0.4 : 1.1) * d); p.vx *= f; p.vy = p.vy * f + (p.k === 0 ? 62 * p.g : p.k === 4 ? 0 : p.k === 2 ? 130 : 165) * d; p.x += p.vx * d; p.y += p.vy * d;
        if (p.k === 4) { p.l += 13 * d; halo(p.x, p.y, p.l, p.c, p.v * 0.17); continue; }
        x.globalAlpha = Math.min(1, p.v * 2); x.fillStyle = x.strokeStyle = p.c;
        if (p.k === 0) { x.lineWidth = 2.5; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * p.t, p.y - p.vy * p.t); x.stroke(); continue; }
        p.a += p.w * d;
        if (p.k === 1) { const c = Math.cos(p.a), n = Math.sin(p.a), q2 = Math.cos(p.a * 1.7), w = p.l / 2, h = p.l / 3 * q2; x.beginPath(); x.moveTo(p.x - w * c + h * n, p.y - w * n - h * c); x.lineTo(p.x + w * c + h * n, p.y + w * n - h * c); x.lineTo(p.x + w * c - h * n, p.y + w * n + h * c); x.lineTo(p.x - w * c - h * n, p.y - w * n + h * c); x.fill(); continue; }
        // serpentin : ruban en tire-bouchon, envers plus sombre
        for (const [e, c, o] of [[5.2, ENCRE, 0.35], [3.8, p.c, 1], [1.2, "#FFFFFF", 0.55]]) { x.globalAlpha = Math.min(1, p.v * 2) * o; x.strokeStyle = c; x.lineWidth = e; x.beginPath(); for (let n = 0; n <= p.l * 2; n++) { const t = p.a + n * 0.62, X = p.x + Math.sin(t) * p.e * (0.5 + n / p.l * 0.35), Y = p.y - n * 4.6 - Math.cos(t) * 4; n ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); }
      }
      x.globalAlpha = 1;
      return P.length + E.length;
    }
    return { cotillon, serpentin, bouquet, fusee, bengale, pas };
  }
  const toile = (W, H, max) => { const c = document.createElement("canvas"), x = c.getContext("2d"), D = Math.min(max, devicePixelRatio || 1); if (!x) return null; c.width = Math.round(W * D); c.height = Math.round(H * D); x.scale(D, D); c.setAttribute("aria-hidden", "true"); return [c, x]; };
  // Spectacle en plein écran. programme : [[instant en ms, m => …], …] dans l'ordre ; le calque s'efface quand tout est retombé.
  function spectacle(programme) {
    if (calme || q(".na-feu")) return;
    const W = innerWidth, H = innerHeight, T = toile(W, H, 1.5); if (!T) return;
    const [c, x] = T, m = moteur(x, W, H, true), file = programme(W, H); c.className = "na-feu"; document.body.appendChild(c);
    let t = 0, avant = performance.now();
    const tour = n => { const d = Math.max(0, Math.min(0.05, (n - avant) / 1000)); avant = n; t += d; while (file.length && file[0][0] <= t * 1000) file.shift()[1](m); if ((m.pas(d) || file.length) && t < 16) requestAnimationFrame(tour); else c.remove(); };
    requestAnimationFrame(tour);
  }
  // Le grand spectacle : feux de Bengale aux deux coins, fusées, canons à serpentins, pluie de cotillons, bouquet final.
  const grand = (W, H) => {
    const R = Math.min(W, 640) * 0.24, L = [[0, m => { m.bengale(W * 0.09, H - 6, "#FF4A5E", 1.7, 9.5); m.bengale(W * 0.91, H - 6, "#4BE08A", 1.7, 9.5); for (let i = 0; i < 46; i++) m.cotillon(al(0, W), al(-40, -10), al(-25, 25), al(70, 130), al(0, 7)); for (let i = 0; i < 9; i++) m.serpentin(al(0, W), al(-30, -10), al(-20, 20), al(60, 110), al(0, 6)); }]];
    [[400, .3, .22], [1300, .72, .16], [2300, .5, .28], [3300, .2, .32], [4200, .82, .26], [5200, .42, .15], [6000, .64, .3]].forEach(([t, px, py], i) => L.push([t, m => m.fusee(W * px, H, H * py, R, 60, ["boule", "couronne", "saule", "double", "crepite", "saule", "couronne"][i])]));
    [[1800, 0], [4700, 1]].forEach(([t, k]) => L.push([t, m => { bruit("pop"); for (let i = 0; i < 6; i++) { const s = k ? -1 : 1; m.serpentin(k ? W + 6 : -6, H * 0.72, s * al(120, 520), al(-560, -330)); for (let n = 0; n < 4; n++) m.cotillon(k ? W : 0, H * 0.72, s * al(100, 560), al(-620, -260)); } }]));
    [[7400, .24, .24], [7900, .76, .2], [8500, .5, .14]].forEach(([t, px, py], i) => L.push([t, m => m.fusee(W * px, H, H * py, R * 1.2, 72, i === 2 ? "saule" : "double")]));
    return L.sort((a, b) => a[0] - b[0]);
  };
  const occupe = () => { const H = document.documentElement.classList; return H.contains("eg-plein") || H.contains("bt-plein-on") || H.contains("pl-cer-on") || Boolean(q("#egTime,.eg-ill.jeu,.ct-plein")); };
  function ouvrirFeu() {
    if (calme || !ban || !accueil() || document.hidden || occupe() || (!essai && lire(cleFeu())) || (essai && ouvrirFeu.vu)) return;
    ouvrirFeu.vu = true; if (!essai) garder(cleFeu());
    spectacle(grand);
  }

  // Ciel de la pancarte : fusées, cotillons, serpentins et feux de Bengale en continu, vingt-cinq images par seconde au plus, à l'arrêt hors de l'écran.
  // Appareil lent (moins de 34 images par seconde mesurées sur deux secondes) : ciel réduit de moitié et ampoules, bulles, serpentins fixes (.na-lent).
  function ciel() {
    if (calme || !ban) return;
    let W = 0, H = 0, m = null, c = null, avant = performance.now() + 800, // après l'entrée de la pancarte
       suite = 0.3, lent = false, vus = 0, t0 = 0, pluie = 0, ruban = 1.5, k = 0;
    const tour = n => {
      if (!ban) return; requestAnimationFrame(tour);
      vus++; if (q(".na-feu")) t0 = 0; else if (!t0 || n - t0 > 2000) { if (t0 && n - t0 < 2600 && vus / (n - t0) * 1000 < 34 && m && !lent) { lent = true; ban.classList.add("na-lent"); } t0 = n; vus = 0; }
      if (n - avant < (lent ? 62 : 38)) return; const d = Math.min(0.08, (n - avant) / 1000); avant = n;
      if (document.hidden || ban.classList.contains("na-veille") || ban.closest(".pm-veille") || occupe()) return;
      if (ban.clientWidth !== W || ban.clientHeight !== H) { // première image, rotation, bouton apparu : toile refaite à la taille
        W = ban.clientWidth; H = ban.clientHeight; const T = W && H && toile(W, H, 1.25); if (!T) return; if (c) c.remove();
        c = T[0]; c.className = "na-ciel"; ban.prepend(c); const R = c.getBoundingClientRect(); m = moteur(T[1], W, H);
        ban.querySelectorAll(".na-bg").forEach((b, i) => m.bengale(b.getBoundingClientRect().left - R.left + b.getBoundingClientRect().width / 2, b.getBoundingClientRect().top - R.top + b.getBoundingClientRect().height * 0.37, i ? "#4BE08A" : "#FF4A5E", W < 480 ? 0.7 : 1, 1e9));
      }
      if ((suite -= d) <= 0) { suite = al(0.9, 1.7) * (lent ? 1.8 : 1); const px = [0.14, 0.84, 0.5, 0.26, 0.72][k++ % 5] + al(-0.06, 0.06); m.fusee(W * px, H * 0.8, H * al(0.12, 0.42), Math.min(W, 520) * al(0.13, 0.19), lent ? 18 : 28); }
      if ((pluie -= d) <= 0) { pluie = lent ? 0.7 : 0.35; m.cotillon(al(0, W), -8, al(-14, 14), al(30, 60)); }
      if ((ruban -= d) <= 0) { ruban = al(2.6, 4.2) * (lent ? 2 : 1); m.serpentin(al(0.05, 0.95) * W, -6, al(-12, 12), al(30, 55)); }
      m.pas(d);
    };
    requestAnimationFrame(tour);
  }
  // Feu de Bengale : tube de papier planté dans son socle ; l'étoile dessinée suffit en mouvement réduit, le ciel y ajoute lueur, gerbe et fumée.
  const TUBE = c => '<svg class="na-bg" viewBox="0 0 24 60" aria-hidden="true"><g transform="translate(12 22)"><g class="na-gb">' + Array.from({ length: 11 }, (_, i) => '<path transform="rotate(' + (i * 17 - 85) + ')" d="M0-5V' + (i % 2 ? -24 : -17) + '" stroke="' + (i % 3 ? c : "#FFF6D6") + '" stroke-width="2" stroke-linecap="round"/>').join("") + '</g></g><rect x="6.500" y="22" width="11" height="31" rx="1.500" fill="#3B2A6E" stroke="' + ENCRE + '" stroke-width="1.800"/><rect x="6.500" y="31" width="11" height="13" fill="' + c + '"/><path d="M6.500 31h11M6.500 44h11" stroke="#FFE98A" stroke-width="1.800"/><path d="M9 25v26" stroke="#fff" stroke-width="1.600" opacity=".4"/><ellipse cx="12" cy="22" rx="5.500" ry="2.600" fill="#FFFBE8" stroke="' + c + '" stroke-width="1.600"/><path d="M2 51h20l2 8H0Z" fill="url(#naOr)" stroke="' + ENCRE + '" stroke-width="1.800" stroke-linejoin="round"/></svg>';
  // Serpentin suspendu : ruban en tire-bouchon, un brin dessus, un brin dessous.
  const RUBAN = (c, s) => { let a = "", b = ""; for (let i = 0; i < 8; i++) { const y = i * 17; a += "M4 " + (y + 2) + "Q15 " + (y + 14) + " 26 " + (y + 9); b += "M26 " + (y + 9) + "Q15 " + (y + 7) + " 4 " + (y + 19); } return '<svg class="na-ru" viewBox="0 0 30 142" aria-hidden="true"><path d="' + b + '" fill="none" stroke="' + s + '" stroke-width="5" stroke-linecap="round"/><path d="' + a + '" fill="none" stroke="' + c + '" stroke-width="6.500" stroke-linecap="round"/><path d="' + a + '" fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round" opacity=".5"/></svg>'; };

  /* ---------- Pancarte, du 1er au 4 janvier ---------- */
  let ban = null, fan = null;
  // Musique : Web Audio seul (boucle sans blanc), contexte éveillé dans le geste même, fichier chargé à ce moment seulement.
  const CLE_SON = "pm-nouvelan-son", ZIK = "audio/nouvel-an-fete.mp3", VOL = 0.3;
  let ac = null, gain = null, tampon = null, src = null, charge = false, veut = true;
  try { veut = localStorage.getItem(CLE_SON) !== "0"; } catch (e) { /* sans mémoire : activée */ }
  const taire = () => { if (src) { try { src.stop(); } catch (e) { /* rien */ } src = null; } window.PharmacoNouvelAnSon = false; };
  function accorder() {
    const doit = veut && ban && tampon && ac && ac.state === "running" && accueil() && !document.hidden && !occupe() && !window.PharmacoVoteSon && !window.PharmacoJeuxSon && !window.PharmacoBlindSon && !q(".enq-gen");
    if (doit && !src) { src = ac.createBufferSource(); src.buffer = tampon; src.loop = true; src.connect(gain); src.start(); window.PharmacoNouvelAnSon = true; try { dispatchEvent(new Event("pm-nouvelan-son")); } catch (e) { /* rien */ } }
    else if (!doit && src) { taire(); try { dispatchEvent(new Event("pm-nouvelan-son")); } catch (e) { /* rien */ } }
    const bt = ban && q(".na-son", ban); if (bt) bt.setAttribute("aria-pressed", String(Boolean(veut && ac && ac.state === "running")));
  }
  // Bruitages : petits sons de synthèse, chacun avec son enveloppe. Rien sans geste préalable (contexte endormi), ni son coupé, ni onglet masqué.
  function bruit(n, f) {
    if (!veut || !ac || ac.state !== "running" || document.hidden) return;
    try {
      const t = ac.currentTime, C = window.PharmacoNouvelAnBruits = window.PharmacoNouvelAnBruits || {}; C[n] = (C[n] || 0) + 1;
      const note = (type, f0, f1, v, d, dt) => { const o = ac.createOscillator(), g = ac.createGain(), a = t + (dt || 0); o.type = type; o.frequency.setValueAtTime(f0, a); o.frequency.exponentialRampToValueAtTime(f1, a + d); g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(0.0001, a + d); o.connect(g); g.connect(ac.destination); o.start(a); o.stop(a + d + 0.02); };
      const souffle = (v, d, fr, dt) => { const N = Math.ceil(ac.sampleRate * d), b = ac.createBuffer(1, N, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < N; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / N, 2); const s0 = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); fl.type = "bandpass"; fl.frequency.value = fr; fl.Q.value = 0.7; g.gain.value = v; s0.buffer = b; s0.connect(fl); fl.connect(g); g.connect(ac.destination); s0.start(t + (dt || 0)); };
      if (n === "siffle") note("sine", 650, 2100, 0.03, 0.7);
      else if (n === "boum") { note("sine", 150, 45, 0.16, 0.35); souffle(0.14, 0.9, 2400); }
      else if (n === "pop") { note("triangle", 520, 170, 0.12, 0.12); souffle(0.1, 0.16, 1500); }
      else if (n === "tic") note("square", f || 1300, f || 1300, 0.035, 0.05);
      else if (n === "eclat") { note("triangle", 600, 150, 0.18, 0.14); note("sine", 170, 45, 0.2, 0.45); souffle(0.2, 0.6, 1300); for (let i = 0; i < 9; i++) note("sine", al(2600, 5200), al(2200, 4200), 0.045, al(0.12, 0.3), 0.08 + i * al(0.04, 0.08)); }
    } catch (e) { /* pas de son */ }
  }
  function eveiller() {
    if (!veut || !(ban || bombe)) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      if (!ac) { ac = new C(); gain = ac.createGain(); gain.gain.value = VOL; gain.connect(ac.destination); }
      if (ac.state !== "running") { const r = ac.resume(); if (r && r.then) r.then(accorder, () => { /* refusé */ }); }
      const m = ac.createBufferSource(); m.buffer = ac.createBuffer(1, 1, 22050); m.connect(ac.destination); m.start(); // tampon muet : Safari n'éveille le son que dans le geste
      if (ban && !charge) { charge = true; fetch(ZIK).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, ko) => { const p = ac.decodeAudioData(b, ok, ko); if (p && p.catch) p.catch(ko); })).then(b => { tampon = b; accorder(); }).catch(() => { charge = false; }); }
    } catch (e) { /* pas de son */ }
    accorder();
  }
  ["click", "touchend", "keydown"].forEach(n => document.addEventListener(n, e => { if ((ban || bombe) && veut && !(e.target && e.target.closest && e.target.closest(".na-son"))) eveiller(); }, true));
  setInterval(accorder, 700);
  const jour = () => essai || (Date.now() >= FETE && Date.now() < FIN_FETE);
  function pancarte() {
    if (!jour()) { if (ban) { taire(); ban.remove(); fan.remove(); document.querySelectorAll(".na-ch").forEach(e => e.remove()); ban = fan = null; } return; }
    const hero = q(".hero"), ancre = q(".hero .pensee"); if (ban || !hero || !ancre) return;
    styler();
    ban = document.createElement("div"); ban.className = "na-ban"; ban.setAttribute("role", "group"); ban.setAttribute("aria-label", "Bonne année 2027 ! Lot 2027 libéré : 365 doses de bonne humeur, une par jour.");
    ban.innerHTML = '<div class="na-vol" aria-hidden="true"><div>' + FUSEE + '<span class="na-av">' + MEEPLE + "</span>" + chapeau("na-cv", "#5FE0E6") + "</div></div>" + TUBE("#FF4A5E") + TUBE("#4BE08A") + RUBAN("#FF7AB8", "#A8327A") + RUBAN("#5FE0E6", "#1F8A98") + (calme ? '<div class="na-bqs">' + bouquet("#FFD84A", 0.4) + bouquet("#FF7AB8", 2.2) + bouquet("#5FE0E6", 3.9) + "</div>" : "")
      + mot("BONNE ANNÉE") + '<div class="na-an" aria-hidden="true">' + [..."2027"].map(flacon).join("") + '</div><p class="na-txt" aria-hidden="true">Lot 2027 libéré : 365 doses de bonne humeur, une par jour.</p><p class="na-sig" aria-hidden="true">Péremption : 31/12/2027, zéro reliquat</p><button type="button" class="na-voir" hidden>Une mèche brûle plus bas</button><button type="button" class="na-son" aria-pressed="false" aria-label="Musique du nouvel an"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 9.500h3.800L12.500 5v14l-5.200-4.500H3.500Z" fill="currentColor" stroke="currentColor" stroke-width="1.200" stroke-linejoin="round"/><g class="on" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15.500 9.200a4 4 0 0 1 0 5.600"/><path d="M18 6.500a8 8 0 0 1 0 11"/></g><path class="off" d="M15.500 9.500l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>';
    ancre.parentNode.insertBefore(ban, ancre);
    q(".na-voir", ban).addEventListener("click", () => { const a = q(".jc-une"); if (a) a.scrollIntoView({ block: "start", behavior: calme ? "auto" : "smooth" }); });
    const regler = () => { if (!ban) return; const w = ban.clientWidth; ban.style.setProperty("--w", w + 20 + "px"); ban.style.setProperty("--d", Math.max(8, (w + 240) / 62).toFixed(1) + "s"); };
    regler(); addEventListener("resize", regler);
    fan = document.createElement("div"); fan.className = "na-fan"; fan.setAttribute("aria-hidden", "true");
    let f = ""; for (let i = 0; i < 40; i++) { const y = 5 + 7 * Math.sin((i % 8 + .5) / 8 * Math.PI); f += '<path d="M' + (i * 30 + 3) + " " + y + "h24l-12 " + 17 + 'z" fill="' + COUL[i % COUL.length] + '" stroke="' + ENCRE + '" stroke-width="1.500" stroke-linejoin="round"/>'; }
    let fil = "M0 4"; for (let i = 0; i < 5; i++) fil += "q120 16 240 0"; fan.innerHTML = '<svg viewBox="0 0 1200 32" preserveAspectRatio="xMidYMin slice">' + f + '<path d="' + fil + '" fill="none" stroke="' + ENCRE + '" stroke-width="1.800"/></svg>';
    hero.appendChild(fan);
    if (io) io.observe(ban);
    q(".na-son", ban).addEventListener("click", () => { veut = !veut; try { localStorage.setItem(CLE_SON, veut ? "1" : "0"); } catch (e) { /* sans mémoire */ } if (veut) eveiller(); accorder(); });
    accorder();
    ciel();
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
      if (ouverte && !fini && !attend) { if (calme || (!boum && lire(CLE_BOUM))) return oter(); fin = Math.min(fin, Date.now() + REJEU * 1000); battre(); } // le serveur a ouvert avant l'horloge de l'appareil
      if (ouverte && fini) setTimeout(oter, 6000);
      return;
    }
    if (ouverte && (calme || lire(CLE_BOUM) || Date.now() > OUVRE + RATTRAPAGE)) return;
    if (!ouverte && (fini || (!boum && Date.now() >= OUVRE))) return; // heure passée, affiche pas encore « ouverte » : on attend le rattrapage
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
    if (r > 0 && r <= 10 && r !== dessiner.r && !calme) { dessiner.r = r; bruit("tic", r % 2 ? 1500 : 1150); }
    const m = bombe.querySelectorAll(".na-me"), l = m[0].getTotalLength(), k = Math.max(0.04, Math.min(1, r * 1000 / (OUVRE - FETE))), p = m[0].getPointAtLength(l * k);
    m.forEach(e => e.setAttribute("stroke-dasharray", (l * k).toFixed(1) + " 999")); q(".na-tr", bombe).setAttribute("stroke-dasharray", "4 6 ".repeat(Math.floor(l * k / 10)) + "0 999");
    bombe.style.setProperty("--g", (1 + Math.max(0, 10 - r) * 0.011).toFixed(3)); q(".na-fla", bombe).setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")");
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
  // À zéro : elle gonfle, puis éclate (éclats de verre, chapeau et capsule qui volent, cotillons).
  function exploser() {
    fini = true; const b = q(".na-bs", bombe).getBoundingClientRect(), vue = b.width > 0 && b.bottom > 0 && b.top < innerHeight && !document.hidden && !occupe();
    if (vue && !boum) garder(CLE_BOUM); // pas vue : rejouée à la prochaine visite
    if (!vue || calme) return eclater(false);
    dessiner(0); bombe.classList.add("gonfle"); setTimeout(() => eclater(true), 720);
  }
  function eclater(fort) {
    if (!bombe) return;
    const b = q(".na-bs", bombe).getBoundingClientRect(), R = bombe.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height * 0.57;
    bombe.classList.remove("vif", "tic", "gonfle"); bombe.classList.add("fini");
    q(".na-tm", bombe).setAttribute("aria-label", "Salle d'arcade libérée");
    q(".na-bt", bombe).innerHTML = "<small>Résultat du contrôle</small><b>Boum : lot libéré !</b><span>Aucun blessé, beaucoup de cotillons. La salle d'arcade est ouverte.</span>";
    if (fort) {
      bruit("eclat");
      bombe.classList.add("saute"); bombe.style.minHeight = Math.round(R.height) + "px"; // la carte garde sa hauteur le temps de l'explosion, puis se referme
      const N = 14, vol = (g, d) => "--x:" + Math.round(Math.cos(g) * d) + "px;--y:" + Math.round(Math.sin(g) * d + 40) + "px;--a:" + Math.round(al(-420, 420)) + "deg";
      const formes = ["polygon(50% 0,100% 80%,10% 100%)", "polygon(0 20%,90% 0,60% 100%)", "polygon(20% 0,100% 35%,70% 100%,0 70%)"];
      bombe.insertAdjacentHTML("beforeend", '<i class="na-onde"></i><div class="na-pan" aria-hidden="true" style="--ox:' + Math.round(x - R.left) + "px;--oy:" + Math.round(y - R.top) + 'px"><i class="na-ecla"></i>' + Array.from({ length: N }, (_, i) => '<i class="na-ecl" style="--p:' + formes[i % 3] + ";--t:" + al(0.8, 1.3).toFixed(2) + "s;" + vol(i / N * 6.283 + al(-.2, .2), al(110, 220)) + '"></i>').join("") + chapeau("na-cvo", "#FF7AB8").replace("<svg", '<svg style="' + vol(-2, 230) + '"') + "</div>");
      spectacle((W, H) => [[0, m => { m.bouquet(x, y, Math.min(W, 640) * 0.24, 54, "boule"); for (let i = 0; i < 80; i++) { const g = al(-Math.PI, 0), v = al(180, 620); m.cotillon(x, y, Math.cos(g) * v, Math.sin(g) * v); } for (let i = 0; i < 9; i++) { const g = al(-2.6, -0.5), v = al(260, 560); m.serpentin(x, y, Math.cos(g) * v, Math.sin(g) * v); } }], [900, m => m.fusee(W * .25, H, H * .2, 90, 40, "couronne")], [1700, m => m.fusee(W * .75, H, H * .24, 90, 40, "saule")]]);
      setTimeout(() => { const v = bombe && q(".na-pan", bombe); if (v) v.remove(); if (bombe) bombe.style.minHeight = "0px"; }, 1900);
      try { if (window.PharmacoVibre) window.PharmacoVibre("boum"); } catch (e) { /* rien */ }
    }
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
