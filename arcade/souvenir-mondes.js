/* Les mondes de la borne souvenir (demande du pharmacien, 29 décembre) : le niveau 1 est le jeu du concours, intact ; du niveau 2 au niveau 10, le même jeu
   change de décor. jeux.js n'est pas modifié : le temps d'une partie, son contexte de dessin est habillé. Tant que le jeu peint son fond, ses couleurs passent
   par la gamme du monde (clair, moyen et sombre gardent leur ordre) et un paysage est posé derrière l'action ; dès que le jeu passe à ses personnages, à ses
   objets et à ses compteurs, tout redevient d'origine. Le cœur du jeu (règles, tailles, trajectoires) n'est jamais touché ici.
   PharmacoMondes.MONDES : [{ nom, mur, sol, … }], neuf mondes, du niveau 2 au niveau 10.
   PharmacoMondes.jouer(jeu, monde, zone, calme, lancer, plus) : lancer() démarre le jeu dans zone et rend sa fonction d'arrêt ; rend une fonction d'arrêt qui
   ôte l'habillage. monde : 0 à 8. PharmacoMondes.vignette(monde) : une petite image du paysage (adresse data:), pour les boutons.
   plus, facultatif (souvenir-jeux.js, tennis et minigolf) : { geste(nom, arguments), sol(ctx), mots, teintes, oter() } : chaque geste de dessin lui est montré, sol
   peint au sol sous l'action, mots et teintes remplacent des étiquettes et des couleurs, oter est appelé à la fin de la partie.
   PharmacoMondes.vu : ce que l'habillage a trouvé dans la partie en cours (pour le banc). */
(() => {
  const W = 360, HS = 300, TAU = 6.2832;
  // mur : gamme des murs, du ciel et des ombres ; sol : gamme des sols, des pelouses et des bois ; eau : le bassin de la natation ; trois teintes, du sombre au clair.
  const MONDES = [
    { nom: "Première neige", mur: ["#12265c", "#6f9fd6", "#f2f9ff"], sol: ["#35608f", "#a4cbea", "#ffffff"], eau: ["#1c4f86", "#7fc0ea", "#ecf9ff"], vole: "flocon" },
    { nom: "Plage au couchant", mur: ["#53204f", "#f08a5a", "#ffe8c2"], sol: ["#8a5230", "#ecc07c", "#fff0c8"], eau: ["#43306f", "#dd6f8c", "#ffdcb4"], vole: "reflet" },
    { nom: "Sous-bois", mur: ["#0f3324", "#62a466", "#e6f4cd"], sol: ["#33401a", "#94a24a", "#e6e2a2"], eau: ["#0f4a3a", "#3fa882", "#d6f5cf"], vole: "feuille" },
    { nom: "Fonds marins", mur: ["#052c48", "#2593ad", "#c2f2ee"], sol: ["#0e4c55", "#4bb39c", "#f3e6b6"], eau: ["#06304d", "#2aa3bd", "#c9f6f0"], vole: "bulle" },
    { nom: "Désert", mur: ["#4c2331", "#dd8a4c", "#fde2ae"], sol: ["#6e3d1e", "#d79a50", "#f8dc9f"], eau: ["#0f5560", "#36b5a8", "#e6f7d2"], vole: "sable" },
    { nom: "Ville de nuit", mur: ["#160c44", "#7d46c6", "#efb2ec"], sol: ["#171f58", "#4468cc", "#96e2f6"], eau: ["#1a1060", "#6a4fe0", "#bfe9ff"], vole: "pluie" },
    { nom: "Volcan", mur: ["#280a0e", "#b04a32", "#f7bd92"], sol: ["#2c1714", "#84503f", "#e3ae94"], eau: ["#6b130b", "#f0581e", "#ffd76a"], vole: "braise" },
    { nom: "Espace", mur: ["#07081f", "#454aa4", "#b9beef"], sol: ["#14183a", "#6266a6", "#cdd0ea"], eau: ["#0a0c34", "#4a52c8", "#cdd2ff"], vole: "etoile" },
    { nom: "Nuit du réveillon", mur: ["#200d38", "#a07c34", "#ffeaa8"], sol: ["#42101f", "#b83e3c", "#f7cca0"], eau: ["#5f3a10", "#dba83c", "#fff1be"], vole: "or" },
  ];
  // --- Couleurs : la gamme d'un monde ---
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), lisse = (x, a, b) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const gamme = (M, eau) => {
    const mur = (eau ? M.eau : M.mur).map(hex), sol = M.sol.map(hex), T = new Map(), K = 0.84;
    const versRgb = (r, g, b) => {
      const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255, s = lisse(Math.max((r + g) / 2 - b, 0.9 * (g - b)), 6, 34), i = l < 0.5 ? 0 : 1, u = l * 2 - i;
      return [r, g, b].map((v, k) => { const a = mur[i][k] + (mur[i + 1][k] - mur[i][k]) * u, d = sol[i][k] + (sol[i + 1][k] - sol[i][k]) * u; return Math.round(v + (a + (d - a) * s - v) * K); });
    };
    const versCss = c => {
      if (typeof c !== "string") return c;
      let t = T.get(c); if (t !== undefined) return t;
      let r, m; if (/^#[0-9a-f]{6}$/i.test(c)) r = hex(c); else if (/^#[0-9a-f]{3}$/i.test(c)) r = hex("#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]);
      else if ((m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.eE+-]+))?\s*\)$/.exec(c))) r = [+m[1], +m[2], +m[3]]; else return c;
      const q = versRgb(...r); t = m && m[4] !== undefined ? "rgba(" + q + "," + m[4] + ")" : "rgb(" + q + ")"; if (T.size > 3000) T.clear(); T.set(c, t); return t;
    };
    return { versRgb, versCss };
  };
  // --- Les paysages : 360 x 300, l'horizon vers le bas ; peints une fois par partie ---
  const alea = g => () => (g = (g * 16807) % 2147483647) / 2147483647;
  const ciel = (g, ...t) => { const d = g.createLinearGradient(0, 0, 0, HS); t.forEach((c, i) => d.addColorStop(i / (t.length - 1), c)); g.fillStyle = d; g.fillRect(0, 0, W, HS); };
  const disque = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const lueur = (g, x, y, r, c, a) => { const q = hex(c), d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, "rgba(" + q + "," + a + ")"); d.addColorStop(1, "rgba(" + q + ",0)"); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); g.closePath(); g.fill(); };
  const relief = (g, c, y, a, k, ph) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, HS); for (let x = 0; x <= W; x += 4) g.lineTo(x, y + a * Math.sin(x * k + ph) + a * 0.45 * Math.sin(x * k * 2.3 + ph * 2)); g.lineTo(W, HS); g.fill(); };
  const sapin = (g, x, y, h, c, neige) => { g.fillStyle = "#3b2412"; g.fillRect(x - h * 0.04, y - h * 0.14, h * 0.08, h * 0.14); for (let i = 0; i < 3; i++) { const b = y - h * (0.1 + i * 0.27), l = h * (0.3 - i * 0.07), t = b - h * 0.42; poly(g, c, x - l, b, x, t, x + l, b); if (neige) poly(g, neige, x, t, x - l * 0.55, t + (b - t) * 0.6, x - l * 0.15, t + (b - t) * 0.48, x + l * 0.2, t + (b - t) * 0.66, x + l * 0.55, t + (b - t) * 0.6); } };
  const arbre = (g, x, y, h, tronc, c1, c2) => { poly(g, tronc, x - h * 0.05, y, x - h * 0.025, y - h * 0.6, x + h * 0.025, y - h * 0.6, x + h * 0.05, y); for (const [a, b, r] of [[-0.17, 0.56, 0.17], [0.17, 0.58, 0.16], [0, 0.72, 0.21], [-0.09, 0.86, 0.13], [0.1, 0.84, 0.12]]) disque(g, x + a * h, y - b * h, r * h, c1); for (const [a, b, r] of [[-0.08, 0.78, 0.11], [0.12, 0.66, 0.08], [-0.2, 0.6, 0.07]]) disque(g, x + a * h, y - b * h, r * h, c2); };
  const palmier = (g, x, y, h, k) => { g.strokeStyle = "#5a2b25"; g.lineCap = "round"; g.lineWidth = h * 0.055; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + k * h * 0.02, y - h * 0.5, x + k * h * 0.22, y - h * 0.92); g.stroke(); const tx = x + k * h * 0.22, ty = y - h * 0.92; for (const a of [-2.9, -2.35, -1.75, -1.2, -0.65, -0.1, 0.35, 2.8]) { const ex = tx + Math.cos(a) * h * 0.42, ey = ty + Math.sin(a) * h * 0.26 + h * 0.1; g.fillStyle = a > -2 && a < -0.4 ? "#2f7d5a" : "#22664c"; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo((tx + ex) / 2, Math.min(ty, ey) - h * 0.16, ex, ey); g.quadraticCurveTo((tx + ex) / 2, Math.min(ty, ey) - h * 0.03, tx, ty); g.fill(); } for (const d of [-3, 2]) disque(g, tx + d, ty + 4, h * 0.032, "#6b3a22"); };
  const PEINDRE = [
    (g, r) => { // Première neige : cimes, forêt, chalet, bonhomme de neige
      ciel(g, "#3f74bd", "#8dbbe8", "#dceefc"); lueur(g, 282, 66, 74, "#fffbe6", 0.95); disque(g, 282, 66, 19, "#fffdf0");
      for (const [x, y, l, c] of [[40, 82, 92, "#7fa6d6"], [172, 66, 108, "#739ccf"], [318, 88, 96, "#7fa6d6"]]) { poly(g, c, x - l, 232, x, y, x + l, 232); poly(g, "#5d86bd", x, y, x + l, 232, x + l * 0.2, 232, x + 10, y + 70); poly(g, "#ffffff", x, y, x - l * 0.34, y + 56, x - l * 0.16, y + 46, x - 2, y + 62, x + l * 0.14, y + 44, x + l * 0.34, y + 56); }
      relief(g, "#c4def4", 214, 9, 0.021, 1); for (let i = 0; i < 17; i++) sapin(g, 8 + i * 22 + r() * 9, 230 + r() * 8, 34 + r() * 22, "#2f6a7c", "#eef8ff"); relief(g, "#eaf5ff", 232, 7, 0.017, 2.6);
      g.fillStyle = "#8a4b33"; g.fillRect(74, 214, 50, 32); poly(g, "#ffffff", 64, 217, 99, 188, 134, 217, 128, 222, 99, 199, 70, 222); for (const x of [82, 104]) { g.fillStyle = "#ffe08a"; g.fillRect(x, 224, 12, 12); }
      for (const [y, q] of [[258, 17], [236, 12], [220, 8.5]]) { disque(g, 268, y, q, "#ffffff"); disque(g, 268 + q * 0.3, y + q * 0.2, q * 0.66, "#e4f1fd"); } poly(g, "#ec7739", 268, 219, 283, 222, 268, 223); disque(g, 265, 217, 1.4, "#12265c"); disque(g, 271, 217, 1.4, "#12265c"); g.fillStyle = "#12265c"; g.fillRect(258, 211, 20, 3); g.fillRect(261, 200, 14, 11); g.fillStyle = "#d8402b"; g.fillRect(258, 228, 20, 4);
      relief(g, "#ffffff", 266, 5, 0.024, 0.4);
    },
    (g, r) => { // Plage au couchant : soleil sur l'eau, île, palmiers, parasol
      ciel(g, "#7c3f86", "#ee7a63", "#ffc37d", "#ffe3a6"); lueur(g, 180, 186, 130, "#fff0b0", 0.9); disque(g, 180, 184, 42, "#fff3c4");
      g.fillStyle = "rgba(255,240,200,.5)"; for (const [x, y, l] of [[40, 70, 78], [250, 52, 92], [92, 112, 54], [276, 122, 66]]) { g.beginPath(); g.roundRect(x, y, l, 6, 3); g.roundRect(x + 14, y - 6, l * 0.55, 6, 3); g.fill(); }
      g.fillStyle = "#b9596f"; g.fillRect(0, 186, W, 60); const d = g.createLinearGradient(0, 186, 0, 246); d.addColorStop(0, "#e07a68"); d.addColorStop(1, "#6a4a92"); g.fillStyle = d; g.fillRect(0, 186, W, 60);
      g.fillStyle = "rgba(255,241,190,.75)"; for (let i = 0; i < 13; i++) { const y = 189 + i * 4.3, l = 60 - i * 1.5 + r() * 30; g.fillRect(180 - l / 2 + (r() - 0.5) * 16, y, l, 1.8); }
      poly(g, "#75406f", 286, 188, 304, 172, 330, 166, 352, 176, 360, 188); poly(g, "#fff6df", 62, 214, 74, 178, 90, 211); poly(g, "#6b3a4c", 56, 215, 96, 215, 88, 223, 64, 223);
      relief(g, "#f3c98a", 244, 4, 0.02, 1.2); relief(g, "#ffe0a3", 256, 4, 0.016, 3); palmier(g, 26, 268, 150, 1); palmier(g, 338, 272, 178, -1); palmier(g, 60, 276, 96, -1);
      g.strokeStyle = "#7a4632"; g.lineWidth = 3; g.beginPath(); g.moveTo(236, 282); g.lineTo(246, 226); g.stroke(); ["#d8402b", "#fffbf2", "#d8402b", "#fffbf2"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(246, 224); g.arc(246, 234, 30, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); g.closePath(); g.fill(); });
    },
    (g, r) => { // Sous-bois : trois plans d'arbres, rais de lumière, champignons
      ciel(g, "#bfe3a4", "#e8f6c6", "#cfe7a6"); lueur(g, 120, 40, 170, "#fffde0", 0.9);
      for (let i = 0; i < 11; i++) arbre(g, i * 36 + r() * 16, 224 + r() * 6, 128 + r() * 40, "#a3c088", "#a9cf8c", "#bfdf9f"); relief(g, "#9cc77c", 220, 6, 0.02, 0.5);
      for (let i = 0; i < 8; i++) arbre(g, 8 + i * 50 + r() * 14, 246 + r() * 6, 176 + r() * 40, "#7a7a4a", "#6ba663", "#8cc079"); relief(g, "#6da35c", 244, 6, 0.025, 2);
      g.save(); g.globalAlpha = 0.24; for (const x of [40, 128, 210, 300]) poly(g, "#fffde0", x, 0, x + 26, 0, x - 34, HS, x - 92, HS); g.restore();
      for (const [x, h] of [[-4, 300], [364, 310]]) arbre(g, x, 290, h, "#5b4028", "#3c7a4a", "#4f9159"); relief(g, "#3f7c45", 268, 6, 0.03, 1);
      for (const [x, y, k] of [[86, 280, 1], [102, 285, 0.7], [262, 279, 1.1], [286, 286, 0.75]]) { g.fillStyle = "#fff6e2"; g.fillRect(x - 4 * k, y - 12 * k, 8 * k, 13 * k); g.fillStyle = "#d8402b"; g.beginPath(); g.arc(x, y - 11 * k, 13 * k, Math.PI, 0); g.fill(); for (const [a, b] of [[-6, -16], [1, -20], [7, -15]]) disque(g, x + a * k, y + b * k, 2 * k, "#fffbf2"); }
      g.strokeStyle = "#2f6a3a"; g.lineWidth = 2; g.lineCap = "round"; for (let i = 0; i < 44; i++) { const x = r() * W, y = 292 + r() * 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 10, y - 12 - r() * 10); g.stroke(); }
    },
    (g, r) => { // Fonds marins : rais de lumière, poissons, coraux, algues
      ciel(g, "#9be6e4", "#3fb1c4", "#17789a", "#0d5c80"); g.save(); g.globalAlpha = 0.2; for (const x of [30, 104, 176, 258, 330]) poly(g, "#ffffff", x, 0, x + 26, 0, x + 4, HS, x - 74, HS); g.restore();
      relief(g, "#2190a6", 214, 15, 0.022, 0.6); relief(g, "#177a94", 238, 12, 0.03, 2.2);
      const poisson = (x, y, k, c, s) => { g.save(); g.translate(x, y); g.scale(s * k, k); poly(g, c, -10, 0, -21, -8, -21, 8); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 14, 8.5, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(-3, -8, 3.4, 16); g.fillRect(4, -7, 2.6, 14); disque(g, 9, -2, 1.7, "#052c48"); g.restore(); };
      for (const [x, y, k, c, s] of [[70, 74, 1.1, "#ff9d5c", 1], [116, 96, 0.8, "#ff9d5c", 1], [44, 108, 0.7, "#ffd76a", 1], [276, 60, 1.2, "#ffd76a", -1], [312, 124, 0.9, "#f58fb0", -1], [230, 150, 0.75, "#ff9d5c", -1], [150, 40, 0.6, "#f58fb0", 1]]) poisson(x, y, k, c, s);
      for (const [x, y, k] of [[190, 90, 1], [338, 40, 0.7]]) { g.fillStyle = "rgba(255,214,240,.75)"; g.beginPath(); g.arc(x, y, 17 * k, Math.PI, 0); g.fill(); g.strokeStyle = "rgba(255,214,240,.65)"; g.lineWidth = 2.4 * k; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * 7 * k, y); g.bezierCurveTo(x + (i * 7 + 6) * k, y + 12 * k, x + (i * 7 - 6) * k, y + 22 * k, x + i * 7 * k, y + 34 * k); g.stroke(); } }
      const corail = (x, y, h, c) => { g.strokeStyle = c; g.lineCap = "round"; const br = (x, y, l, a, w) => { if (l < 6) return; const u = x + Math.cos(a) * l, v = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); br(u, v, l * 0.68, a - 0.5, w * 0.76); br(u, v, l * 0.68, a + 0.5, w * 0.76); }; br(x, y, h * 0.42, -Math.PI / 2, h * 0.12); };
      corail(40, 284, 84, "#ff7f7a"); corail(306, 288, 96, "#f5a3d0"); corail(232, 290, 56, "#ffb35c"); corail(112, 290, 50, "#c79bf2");
      g.lineCap = "round"; for (const [x, h, c] of [[8, 130, "#2f9d6a"], [22, 96, "#3fb77c"], [340, 140, "#2f9d6a"], [354, 100, "#3fb77c"], [170, 60, "#3fb77c"], [182, 78, "#2f9d6a"]]) { g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.moveTo(x, 296); g.bezierCurveTo(x + 14, 296 - h * 0.35, x - 14, 296 - h * 0.65, x + 5, 296 - h); g.stroke(); }
      relief(g, "#e9d69a", 280, 4, 0.03, 1);
    },
    (g, r) => { // Désert : grand soleil, pyramides, dunes, cactus
      ciel(g, "#f07f4e", "#f9b765", "#ffe2a2"); lueur(g, 250, 74, 96, "#fff6cf", 0.95); disque(g, 250, 74, 27, "#fff8dc");
      for (const [x, y, l] of [[108, 118, 92], [196, 150, 62], [40, 158, 52]]) { poly(g, "#e2a35c", x - l, 226, x, y, x + l, 226); poly(g, "#b9743f", x, y, x + l, 226, x + l * 0.22, 226); }
      poly(g, "#c9774a", 282, 226, 290, 168, 300, 160, 336, 160, 344, 172, 360, 176, 360, 226); poly(g, "#a95c3b", 300, 160, 336, 160, 344, 172, 300, 172);
      relief(g, "#eeb267", 222, 10, 0.018, 0.4); relief(g, "#f6c67d", 240, 9, 0.022, 2.4); relief(g, "#fbd793", 264, 8, 0.017, 4.2);
      const cactus = (x, y, h) => { g.strokeStyle = "#3b8a5e"; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = h * 0.18; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke(); g.lineWidth = h * 0.13; g.beginPath(); g.moveTo(x, y - h * 0.42); g.lineTo(x - h * 0.28, y - h * 0.42); g.lineTo(x - h * 0.28, y - h * 0.72); g.moveTo(x, y - h * 0.32); g.lineTo(x + h * 0.28, y - h * 0.32); g.lineTo(x + h * 0.28, y - h * 0.6); g.stroke(); g.strokeStyle = "#59ab79"; g.lineWidth = h * 0.035; g.beginPath(); g.moveTo(x - h * 0.03, y - 4); g.lineTo(x - h * 0.03, y - h); g.stroke(); disque(g, x, y - h * 1.09, h * 0.07, "#f58fb0"); };
      cactus(34, 284, 98); cactus(326, 288, 118); cactus(236, 262, 46); cactus(142, 256, 34); for (const [x, y, k] of [[88, 286, 1], [200, 290, 1.3], [280, 284, 0.8]]) { g.fillStyle = "#b9743f"; g.beginPath(); g.ellipse(x, y, 12 * k, 7 * k, 0, 0, TAU); g.fill(); }
    },
    (g, r) => { // Ville de nuit : lune, gratte-ciel, fenêtres, pont éclairé
      ciel(g, "#1a0f52", "#4a2796", "#a64fb8", "#f290b8"); for (let i = 0; i < 60; i++) disque(g, r() * W, r() * 130, 0.5 + r(), "rgba(255,251,242,.8)"); lueur(g, 76, 60, 70, "#fff2d8", 0.6); disque(g, 76, 60, 21, "#fff4dc"); disque(g, 69, 55, 4, "rgba(200,170,190,.45)"); disque(g, 83, 67, 5, "rgba(200,170,190,.4)");
      for (const [c, y0, h0, dh, pas, f] of [["#7340b0", 262, 74, 66, 27, 0.2], ["#46248e", 276, 84, 96, 38, 0.42], ["#25125f", 292, 56, 96, 52, 0.55]]) for (let x = -8, i = 0; x < W; i++) { const l = pas * (0.8 + r() * 0.5), h = h0 + r() * dh; g.fillStyle = c; g.fillRect(x, y0 - h, l - 2, HS - y0 + h); if (i % 3 === 1) g.fillRect(x + l / 2 - 1.2, y0 - h - 16, 2.4, 16); else if (i % 3 === 2) poly(g, c, x, y0 - h + 0.5, x + l / 2, y0 - h - 12, x + l - 2, y0 - h + 0.5);
        for (let v = y0 - h + 7; v < y0 - 6; v += 9) for (let u = x + 5; u < x + l - 8; u += 8) if (r() < f) { g.fillStyle = ["#ffe08a", "#8ee6f5", "#ff9fd0", "#ffe08a"][Math.floor(r() * 4)]; g.fillRect(u, v, 4, 5); } x += l; }
      for (const [x, y, l, h, c] of [[122, 176, 13, 44, "#ff6fb4"], [262, 158, 13, 52, "#5fe3f0"], [316, 196, 34, 13, "#ffd45c"]]) { lueur(g, x + l / 2, y + h / 2, 36, c, 0.5); g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); g.roundRect(x, y, l, h, 4); g.stroke(); g.fillStyle = c; if (h > l) for (let i = 0; i < 4; i++) g.fillRect(x + 4, y + 6 + i * 10, l - 8, 5); else g.fillRect(x + 6, y + 5, l - 12, 3); }
      const e = g.createLinearGradient(0, 278, 0, HS); e.addColorStop(0, "#1b1254"); e.addColorStop(1, "#33288c"); g.fillStyle = e; g.fillRect(0, 280, W, 20); for (let i = 0; i < 40; i++) { g.fillStyle = ["rgba(255,224,138,.5)", "rgba(142,230,245,.5)", "rgba(255,159,208,.5)"][i % 3]; g.fillRect(r() * W, 283 + r() * 15, 8 + r() * 16, 1.4); }
    },
    (g, r) => { // Volcan : cratère, coulées, fleuve de lave, orgues de basalte
      ciel(g, "#3c0f1c", "#8c2a25", "#e06a35", "#ffb35c"); for (const [x, y, q] of [[180, 50, 40], [214, 34, 32], [146, 30, 30], [246, 20, 26], [120, 14, 24]]) disque(g, x, y, q, "rgba(70,34,48,.62)"); lueur(g, 180, 92, 96, "#ffd76a", 0.8);
      poly(g, "#4a1e26", 20, 256, 146, 92, 214, 92, 340, 256); poly(g, "#35131c", 214, 92, 340, 256, 226, 256, 198, 120); poly(g, "#ffb347", 146, 92, 160, 101, 180, 95, 200, 102, 214, 92, 200, 86, 160, 86);
      const coulee = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; for (const p of [[166, 96, 156, 130, 168, 160, 146, 204, 152, 256], [194, 98, 204, 138, 194, 168, 222, 206, 216, 256], [168, 160, 184, 190, 178, 256]]) { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); } }; coulee(9, "#ff6a2c"); coulee(3.6, "#ffe07a");
      for (const [s, t] of [[0, 1], [W, -1]]) for (let i = 0; i < 6; i++) { const h = 150 - i * 24 + r() * 22, x = s + t * (i * 15); g.fillStyle = i % 2 ? "#2b1019" : "#3a1822"; g.fillRect(Math.min(x, x + t * 15), HS - h, 15, h); g.fillStyle = "#5a2a30"; g.fillRect(Math.min(x, x + t * 15), HS - h, 15, 4); }
      g.fillStyle = "#ff7a30"; g.beginPath(); g.moveTo(0, HS); g.lineTo(0, 268); for (let x = 0; x <= W; x += 8) g.lineTo(x, 262 + 3 * Math.sin(x * 0.06)); g.lineTo(W, HS); g.fill(); g.fillStyle = "#ffd05c"; for (let i = 0; i < 22; i++) { g.beginPath(); g.ellipse(r() * W, 270 + r() * 26, 9 + r() * 16, 1.8 + r() * 1.6, 0, 0, TAU); g.fill(); } g.fillStyle = "#3a1822"; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(r() * W, 272 + r() * 24, 10 + r() * 10, 3.4, 0, 0, TAU); g.fill(); }
    },
    (g, r) => { // Espace : nébuleuse, planète à anneaux, fusée, sol lunaire
      ciel(g, "#060720", "#191a58", "#3a2f86"); lueur(g, 96, 130, 150, "#b45ad0", 0.4); lueur(g, 280, 190, 140, "#3f8fe0", 0.36); for (let i = 0; i < 130; i++) disque(g, r() * W, r() * 250, 0.4 + r() * 1.2, ["#ffffff", "#cfe0ff", "#ffe9b0"][i % 3]);
      g.save(); g.translate(262, 82); g.rotate(-0.36); g.strokeStyle = "#ffd9a0"; g.lineWidth = 7; g.beginPath(); g.ellipse(0, 0, 66, 17, 0, Math.PI, TAU); g.stroke(); disque(g, 0, 0, 37, "#f0925c"); g.beginPath(); g.arc(0, 0, 37, 0, TAU); g.clip(); g.fillStyle = "#ffc08a"; g.fillRect(-40, -16, 80, 8); g.fillRect(-40, 6, 80, 5); g.fillStyle = "rgba(60,20,70,.3)"; g.beginPath(); g.arc(20, 14, 42, 0, TAU); g.arc(-12, -10, 42, 0, TAU, true); g.fill(); g.restore(); g.save(); g.translate(262, 82); g.rotate(-0.36); g.strokeStyle = "#fff0cf"; g.lineWidth = 7; g.beginPath(); g.ellipse(0, 0, 66, 17, 0, 0, Math.PI); g.stroke(); g.restore();
      disque(g, 54, 70, 17, "#7ad0d8"); disque(g, 49, 65, 6, "#4aa58f"); disque(g, 61, 77, 5, "#4aa58f");
      g.save(); g.translate(128, 150); g.rotate(0.6); poly(g, "#ffb347", -7, 26, 0, 54, 7, 26); poly(g, "#fff0b0", -4, 26, 0, 41, 4, 26); poly(g, "#d8402b", -9, 8, -19, 28, -8, 25); poly(g, "#d8402b", 9, 8, 19, 28, 8, 25); g.fillStyle = "#fffbf2"; g.beginPath(); g.moveTo(0, -34); g.quadraticCurveTo(16, -10, 9, 26); g.lineTo(-9, 26); g.quadraticCurveTo(-16, -10, 0, -34); g.fill(); disque(g, 0, -5, 6, "#12265c"); disque(g, 0, -5, 4, "#8fc7e8"); g.restore();
      relief(g, "#7277b6", 238, 8, 0.02, 0.7); relief(g, "#a3a8d8", 254, 5, 0.026, 2); for (const [x, y, k] of [[56, 272, 1.2], [148, 284, 0.9], [240, 270, 1], [318, 286, 1.3], [104, 292, 0.6], [198, 266, 0.6]]) { g.fillStyle = "#8186c2"; g.beginPath(); g.ellipse(x, y, 21 * k, 6.5 * k, 0, 0, TAU); g.fill(); g.fillStyle = "#c6caee"; g.beginPath(); g.ellipse(x, y + 1.6 * k, 19 * k, 4.6 * k, 0, 0, TAU); g.fill(); g.fillStyle = "#6a6fae"; g.beginPath(); g.ellipse(x, y + 0.4 * k, 18 * k, 4.4 * k, 0, 0, TAU); g.fill(); }
    },
    (g, r) => { // Nuit du réveillon : feux d'artifice figés, village, grand sapin illuminé
      ciel(g, "#170a30", "#3b1a56", "#8a4a3c", "#e0a04c"); for (let i = 0; i < 70; i++) disque(g, r() * W, r() * 170, 0.5 + r(), "rgba(255,240,190,.85)");
      for (const [x, y, q, c] of [[74, 72, 48, "#ffd45c"], [286, 58, 56, "#ff8f6a"], [168, 44, 34, "#8ee6c8"], [336, 134, 34, "#ffd45c"], [28, 150, 30, "#f58fd0"]]) { lueur(g, x, y, q * 1.2, c, 0.4); g.strokeStyle = c; g.lineCap = "round"; for (let i = 0; i < 18; i++) { const a = i * TAU / 18; for (const [u, v, w] of [[0.28, 0.6, 1.5], [0.7, 0.94, 2.4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x + Math.cos(a) * q * u, y + Math.sin(a) * q * u); g.lineTo(x + Math.cos(a) * q * v, y + Math.sin(a) * q * v + v * 3); g.stroke(); } disque(g, x + Math.cos(a) * q, y + Math.sin(a) * q + 4, 1.9, "#fff6d0"); } }
      for (const [x, l, h, c] of [[-6, 62, 62, "#4a1c44"], [58, 48, 46, "#5c2448"], [212, 58, 54, "#4a1c44"], [272, 46, 72, "#5c2448"], [318, 60, 50, "#4a1c44"]]) { const y = 268 - h; g.fillStyle = c; g.fillRect(x, y, l, h + 30); poly(g, "#fff4e2", x - 6, y + 2, x + l / 2, y - 26, x + l + 6, y + 2, x + l + 2, y + 6, x + l / 2, y - 17, x - 2, y + 6); for (const [a, b] of [[0.2, 14], [0.6, 14], [0.2, 34], [0.6, 34]]) if (b < h - 8) { g.fillStyle = "#ffd76a"; g.fillRect(x + l * a, y + b, 10, 11); } }
      lueur(g, 152, 200, 100, "#ffe08a", 0.4); sapin(g, 152, 284, 156, "#1f6a4c"); const L = ["#ffd45c", "#ff7a5c", "#8ee6f5", "#f7a8e0"]; for (let i = 0; i < 30; i++) { const v = r(), l = 40 * v; disque(g, 152 + (r() * 2 - 1) * l, 154 + v * 106, 2.5, L[i % 4]); }
      g.fillStyle = "#ffe07a"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 5.500 : 13; g.lineTo(152 + Math.cos(a) * q, 126 + Math.sin(a) * q); } g.fill(); relief(g, "#fff1dc", 272, 4, 0.024, 0.8);
    },
  ];
  // --- Vu de dessus (courts, green, pistes) : le semis du monde, posé au sol ---
  const MOTIF = [
    (g, c) => { g.strokeStyle = "#ffffff"; g.lineWidth = 1.8; g.lineCap = "round"; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -10); g.moveTo(0, -6); g.lineTo(3, -9); g.moveTo(0, -6); g.lineTo(-3, -9); g.stroke(); g.restore(); } },
    (g, c) => { if (c % 2) { g.fillStyle = "#ec7739"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? 4.2 : 10; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } else { g.fillStyle = "#fff3e0"; g.beginPath(); g.moveTo(0, 8); g.arc(0, 0, 9.5, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill(); g.strokeStyle = "#d98a6a"; g.lineWidth = 1.1; for (const a of [-0.6, -0.2, 0.2, 0.6]) { g.beginPath(); g.moveTo(0, 7); g.lineTo(Math.sin(a) * 9, -Math.cos(a) * 9); g.stroke(); } } },
    (g, c) => { g.fillStyle = ["#d98a3a", "#5f9a4a", "#c9563a"][c % 3]; g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(9, -2, 0, 9); g.quadraticCurveTo(-9, -2, 0, -11); g.fill(); g.strokeStyle = "rgba(40,50,20,.5)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 12); g.stroke(); },
    (g, c) => { if (c % 2) { g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 1.5; for (const [x, y, q] of [[0, 0, 7], [8, -8, 3.5], [-7, 8, 2.6]]) { g.beginPath(); g.arc(x, y, q, 0, TAU); g.stroke(); } } else { g.fillStyle = "#ff8f7a"; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(Math.cos(i * TAU / 5) * 5, Math.sin(i * TAU / 5) * 5, 5.2, 3, i * TAU / 5, 0, TAU); g.fill(); } disque(g, 0, 0, 2.6, "#ffe08a"); } },
    (g, c) => { if (c % 2) { disque(g, 0, 0, 9, "#3b8a5e"); g.strokeStyle = "#8fd0a0"; g.lineWidth = 1.2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-8 * Math.cos(i * 0.785), -8 * Math.sin(i * 0.785)); g.lineTo(8 * Math.cos(i * 0.785), 8 * Math.sin(i * 0.785)); g.stroke(); } disque(g, 0, 0, 2.6, "#f58fb0"); } else { g.strokeStyle = "rgba(120,60,30,.55)"; g.lineWidth = 1.8; g.lineCap = "round"; for (const y of [-5, 0, 5]) { g.beginPath(); g.moveTo(-12, y); g.quadraticCurveTo(-6, y - 4, 0, y); g.quadraticCurveTo(6, y + 4, 12, y); g.stroke(); } } },
    (g, c) => { const k = ["#ff6fb4", "#5fe3f0", "#ffd45c"][c % 3]; g.strokeStyle = k; g.lineWidth = 2; g.beginPath(); if (c % 3 === 0) g.roundRect(-9, -9, 18, 18, 4); else if (c % 3 === 1) g.arc(0, 0, 9, 0, TAU); else { g.moveTo(0, -10); g.lineTo(10, 8); g.lineTo(-10, 8); g.closePath(); } g.stroke(); g.globalAlpha *= 0.35; g.lineWidth = 5; g.stroke(); },
    (g, c) => { g.lineCap = g.lineJoin = "round"; for (const [k, w] of [["#ff6a2c", 4], ["#ffe07a", 1.5]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(-13, -6); g.lineTo(-5, -1); g.lineTo(-1, -8); g.moveTo(-5, -1); g.lineTo(3, 5); g.lineTo(12, 3); g.moveTo(3, 5); g.lineTo(1, 13); g.stroke(); } },
    (g, c) => { if (c % 2) { g.fillStyle = "#ffe9b0"; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? 2.4 : 9; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } else { disque(g, 0, 0, 10, "rgba(20,20,70,.45)"); disque(g, 1.4, 1.4, 8, "rgba(190,195,240,.55)"); } },
    (g, c) => { g.fillStyle = ["#ffd45c", "#ff8f6a", "#8ee6c8"][c % 3]; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 4 : 10; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); },
  ];
  // --- Ce qui vole ou tombe derrière l'action : petites images, une vingtaine, jamais de clignotement ---
  const VOLE = { flocon: [1, 24, -6, 1.5, "#ffffff"], reflet: [0, -5, 5, 1.6, "#fff3c4"], feuille: [2, 20, 9, 5, "#d98a3a"], bulle: [1, -24, 4, 3.4, "#ffffff"], sable: [0, 5, 52, 1.3, "#fff0c8"], pluie: [0, 170, -18, 1, "#9fd8ff"], braise: [1, -28, 7, 1.7, "#ffb347"], etoile: [0, 7, -16, 1.4, "#ffffff"], or: [2, 22, 6, 2, "#ffd45c"] };
  const toile = (l, h, k) => { const c = document.createElement("canvas"); c.dataset.monde = 1; c.width = Math.round(l * k); c.height = Math.round(h * k); const g = c.getContext("2d"); g.scale(k, k); return [c, g]; };
  function preparer(m, cote) {
    const [scene, g] = toile(W, HS, 2.5); PEINDRE[m](g, alea(77 + m * 13)); g.globalAlpha = 0.8; LUMIERE[m](g, W, HS, alea(57 + m)); g.globalAlpha = 1;
    const [semis, q] = toile(W, 480, 2), r = alea(5 + m), P = []; for (let i = 0; P.length < 34 && i < 900; i++) { const x = 8 + r() * (W - 16), y = 46 + r() * 428; if (P.every(p => Math.hypot(p[0] - x, p[1] - y) > 50)) P.push([x, y]); }
    P.forEach(([x, y], i) => { q.save(); q.translate(x, y); q.rotate(r() * TAU); q.scale(0.9 + r() * 0.5, 0.9 + r() * 0.5); MOTIF[m](q, i); q.restore(); });
    const v = VOLE[MONDES[m].vole], [grain, e] = toile(16, 16, 3); e.translate(8, 8);
    if (MONDES[m].vole === "bulle") { e.strokeStyle = v[4]; e.lineWidth = 1.3; e.beginPath(); e.arc(0, 0, 5, 0, TAU); e.stroke(); disque(e, -2, -2, 1.2, v[4]); } else if (MONDES[m].vole === "feuille") { e.scale(0.6, 0.6); MOTIF[2](e, 0); } else if (MONDES[m].vole === "pluie") { e.fillStyle = v[4]; e.fillRect(-0.5, -6, 1, 12); } else if (MONDES[m].vole === "or") { e.scale(0.5, 0.5); MOTIF[8](e, 0); } else { lueur(e, 0, 0, 7, v[4], 0.5); disque(e, 0, 0, 3, v[4]); }
    const r2 = alea(31 + m), grains = Array.from({ length: 20 }, () => [r2() * 420, r2() * 520, 0.6 + r2() * 0.8, r2() * TAU]);
    // Matière, lumière, accessoires : peints à la première demande, à la taille de la zone, puis gardés le temps de la partie.
    const memo = {}, garde = (cle, f) => memo[cle] || (memo[cle] = f());
    const sol = (l, h, y0, yh, a) => garde("s" + [l, h, y0, yh, a], () => { const [c, g] = toile(l, h, 1.25); g.globalAlpha = a; const k = yh === undefined ? () => 1 : y => Math.max(0.35, Math.min(1, (y0 + y - yh) / (y0 + h - yh))); MATIERE[m](g, l, h, alea(91 + m * 7 + l), k); if (m === 3) RESILLE(g, l, h, alea(13)); LUMIERE[m](g, l, h, alea(57 + m)); return c; });
    const objet = i => garde("o" + i, () => { const [c, g] = toile(64, 72, 2.5); g.translate(32, 66); ACCESSOIRES[m][i % 3](g); return c; });
    return { scene, semis, grain, grains, v, m, sol, objet };
  }
  // --- Le terrain lui-même change d'un niveau à l'autre (demande du pharmacien, 31 décembre : « diversifier encore plus les niveaux ») ---
  // Trois calques, peints une fois par partie, posés avant les personnages : la matière du sol (neige, sable ridé, mousse, sable des fonds et ses reflets,
  // terre craquelée, bitume mouillé, basalte et ses fissures, régolithe, confettis), la lumière du lieu (froide, dorée, tachetée, rais, chaleur, néons,
  // braises, nuit, guirlandes) et des accessoires sur les bords. Ils ne font que marquer, assombrir ou éclaircir : les couleurs du jeu restent les siennes,
  // ses lignes et ses objets passent par-dessus. Rien ne clignote ; ce qui bouge dérive lentement, et rien ne bouge en mouvement réduit.
  const rgba = (c, a) => "rgba(" + hex(c) + "," + a + ")";
  const etoile4 = (g, x, y, q, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - q); g.quadraticCurveTo(x, y, x + q, y); g.quadraticCurveTo(x, y, x, y + q); g.quadraticCurveTo(x, y, x - q, y); g.quadraticCurveTo(x, y, x, y - q); g.fill(); };
  // MATIERE[m](g, l, h, r, k) : la matière sur une toile l x h ; k(y) : l'échelle des motifs à la hauteur y (perspective), 1 de face.
  const MATIERE = [
    (g, l, h, r, k) => { // neige tassée : congères, ombres bleues, paillettes, traces de pas
      for (let i = 0; i < l * h / 900; i++) { const x = r() * l, y = r() * h, q = k(y); g.fillStyle = "rgba(255,255,255,.34)"; g.beginPath(); g.ellipse(x, y, 26 * q, 7 * q, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(48,88,160,.13)"; g.beginPath(); g.ellipse(x + 4 * q, y + 5 * q, 22 * q, 3.5 * q, 0, 0, Math.PI); g.fill(); }
      for (let i = 0; i < l * h / 260; i++) { const x = r() * l, y = r() * h; etoile4(g, x, y, (1.2 + r() * 1.8) * k(y), "rgba(255,255,255,.75)"); }
      for (let i = 0; i < l * h / 9000; i++) { let x = r() * l, y = r() * h; const a = r() * TAU; for (let j = 0; j < 5; j++) { const q = k(y); g.fillStyle = "rgba(48,88,160,.16)"; g.beginPath(); g.ellipse(x + (j % 2 ? 4 : -4) * q * Math.sin(a), y, 2.6 * q, 4 * q, a, 0, TAU); g.fill(); x += Math.cos(a) * 12 * q; y += Math.sin(a) * 12 * q; } }
    },
    (g, l, h, r, k) => { // sable du bord de mer : rides, coquillages, galets
      g.lineCap = "round"; for (let y = 4; y < h; y += 9 * k(y)) { const q = k(y), ph = r() * TAU; for (const [c, d] of [["rgba(120,64,20,.16)", 0], ["rgba(255,255,255,.26)", 2 * q]]) { g.strokeStyle = c; g.lineWidth = 1.6 * q; g.beginPath(); for (let x = 0; x <= l; x += 6) { const v = y + d + 2.4 * q * Math.sin(x * 0.045 / q + ph); x ? g.lineTo(x, v) : g.moveTo(x, v); } g.stroke(); } }
      for (let i = 0; i < l * h / 5200; i++) { const x = r() * l, y = r() * h, q = k(y) * (0.8 + r() * 0.5); g.save(); g.translate(x, y); g.rotate(r() * TAU); g.scale(q, q); g.fillStyle = "rgba(255,246,228,.85)"; g.beginPath(); g.moveTo(0, 4); g.arc(0, 0, 5, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.fill(); g.strokeStyle = "rgba(217,122,90,.6)"; g.lineWidth = 0.9; for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(0, 3.5); g.lineTo(Math.sin(a) * 4.6, -Math.cos(a) * 4.6); g.stroke(); } g.restore(); }
      for (let i = 0; i < l * h / 1400; i++) { const x = r() * l, y = r() * h, q = k(y); g.fillStyle = r() < 0.5 ? "rgba(110,70,50,.22)" : "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(x, y, 1.8 * q, 1.2 * q, 0, 0, TAU); g.fill(); }
    },
    (g, l, h, r, k) => { // mousse et herbe : touffes, trèfles, feuilles tombées
      for (let i = 0; i < l * h / 1500; i++) { const x = r() * l, y = r() * h, q = k(y); g.fillStyle = "rgba(20,60,20,.1)"; g.beginPath(); g.ellipse(x, y, (14 + r() * 16) * q, (5 + r() * 5) * q, 0, 0, TAU); g.fill(); }
      g.lineCap = "round"; for (let i = 0; i < l * h / 160; i++) { const x = r() * l, y = r() * h, q = k(y) * (0.7 + r() * 0.6), c = r() < 0.6 ? "rgba(24,70,24,.26)" : "rgba(235,255,200,.32)"; g.strokeStyle = c; g.lineWidth = 1.1 * q; g.beginPath(); g.moveTo(x - 2.4 * q, y - 5 * q); g.lineTo(x, y); g.lineTo(x + 2.2 * q, y - 5.5 * q); g.moveTo(x, y); g.lineTo(x + 0.3 * q, y - 6.5 * q); g.stroke(); }
      for (let i = 0; i < l * h / 4200; i++) { const x = r() * l, y = r() * h, q = k(y); g.save(); g.translate(x, y); g.rotate(r() * TAU); g.scale(q, q); g.fillStyle = ["rgba(217,138,58,.7)", "rgba(201,86,58,.62)", "rgba(230,190,70,.66)"][i % 3]; g.beginPath(); g.moveTo(0, -6); g.quadraticCurveTo(5, -1, 0, 5); g.quadraticCurveTo(-5, -1, 0, -6); g.fill(); g.restore(); }
    },
    (g, l, h, r, k) => { // fond de sable sous la mer : rides larges, petits galets ; les reflets de la surface viennent par-dessus (RESILLE)
      g.lineCap = "round"; for (let y = 6; y < h; y += 14 * k(y)) { const q = k(y), ph = r() * TAU; g.strokeStyle = "rgba(10,60,80,.15)"; g.lineWidth = 2.4 * q; g.beginPath(); for (let x = 0; x <= l; x += 6) { const v = y + 3.5 * q * Math.sin(x * 0.03 / q + ph); x ? g.lineTo(x, v) : g.moveTo(x, v); } g.stroke(); }
      for (let i = 0; i < l * h / 2200; i++) { const x = r() * l, y = r() * h, q = k(y); g.fillStyle = r() < 0.5 ? "rgba(255,170,150,.5)" : "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(x, y, 2.2 * q, 1.5 * q, r(), 0, TAU); g.fill(); }
    },
    (g, l, h, r, k) => { // terre craquelée : des plaques, leurs fentes sombres et leurs bords éclairés
      const n = Math.max(3, Math.round(l / 42)), m = Math.max(3, Math.round(h / 34)), P = []; for (let j = 0; j <= m + 1; j++) { P[j] = []; for (let i = 0; i <= n + 1; i++) P[j][i] = [(i - 0.5 + (r() - 0.5) * 0.7) * l / n, (j - 0.5 + (r() - 0.5) * 0.7) * h / m]; }
      g.lineJoin = "round"; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const c = [P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]], q = k(c[0][1]); g.beginPath(); c.forEach(([x, y], z) => z ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = (i + j) % 2 ? "rgba(255,240,210,.1)" : "rgba(120,60,20,.07)"; g.fill(); g.strokeStyle = "rgba(90,40,12,.34)"; g.lineWidth = 2 * q; g.stroke(); g.save(); g.translate(1.4 * q, 1.4 * q); g.strokeStyle = "rgba(255,236,200,.24)"; g.lineWidth = 1 * q; g.stroke(); g.restore(); }
      for (let i = 0; i < l * h / 1800; i++) { const x = r() * l, y = r() * h, q = k(y); g.fillStyle = "rgba(110,60,30,.25)"; g.beginPath(); g.ellipse(x, y, 2 * q, 1.4 * q, 0, 0, TAU); g.fill(); }
    },
    (g, l, h, r, k) => { // bitume mouillé : grain, flaques où se reflètent les néons
      for (let i = 0; i < l * h / 40; i++) { const x = r() * l, y = r() * h; g.fillStyle = r() < 0.5 ? "rgba(10,6,40,.12)" : "rgba(220,220,255,.1)"; g.fillRect(x, y, 1.2, 1.2); }
      for (let i = 0; i < l * h / 9000 + 1; i++) { const x = r() * l, y = r() * h, q = k(y), a = (24 + r() * 30) * q, b = (6 + r() * 5) * q, c = ["#ff6fb4", "#5fe3f0", "#ffd45c"][i % 3]; g.save(); g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fillStyle = "rgba(20,12,70,.22)"; g.fill(); g.clip(); const d = g.createLinearGradient(x - a, 0, x + a, 0); d.addColorStop(0, rgba(c, 0)); d.addColorStop(0.5, rgba(c, 0.42)); d.addColorStop(1, rgba(c, 0)); g.fillStyle = d; g.fillRect(x - a * 0.45, y - b, a * 0.9, 2 * b); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x - a * 0.6, y - 0.6 * q, a * 0.5, 1.2 * q); g.restore(); }
    },
    (g, l, h, r, k) => { // basalte en dalles, fissures de braise
      const s = 26; g.lineJoin = "round"; for (let y = 0, j = 0; y < h + s; y += s * 0.86 * k(y), j++) { const q = k(y); for (let x = (j % 2) * s * 0.5 * q; x < l + s; x += s * q) { g.beginPath(); for (let a = 0; a < 6; a++) g.lineTo(x + Math.cos(a * Math.PI / 3 + Math.PI / 6) * s * 0.52 * q, y + Math.sin(a * Math.PI / 3 + Math.PI / 6) * s * 0.46 * q); g.closePath(); g.fillStyle = r() < 0.5 ? "rgba(20,6,10,.12)" : "rgba(255,200,170,.05)"; g.fill(); g.strokeStyle = "rgba(25,6,10,.3)"; g.lineWidth = 1.4 * q; g.stroke(); } }
      g.lineCap = "round"; for (let i = 0; i < l * h / 7000 + 1; i++) { let x = r() * l, y = r() * h; const q = k(y), p = [[x, y]]; for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 30 * q; y += (8 + r() * 10) * q; p.push([x, y]); } for (const [c, w] of [["rgba(255,110,40,.3)", 5], ["rgba(255,170,70,.75)", 1.8], ["rgba(255,236,160,.8)", 0.7]]) { g.strokeStyle = c; g.lineWidth = w * q; g.beginPath(); p.forEach(([u, v], z) => z ? g.lineTo(u, v) : g.moveTo(u, v)); g.stroke(); } }
    },
    (g, l, h, r, k) => { // régolithe : poussière, cratères éclairés d'un côté
      for (let i = 0; i < l * h / 50; i++) { g.fillStyle = r() < 0.5 ? "rgba(20,20,60,.1)" : "rgba(255,255,255,.12)"; g.fillRect(r() * l, r() * h, 1.3, 1.3); }
      for (let i = 0; i < l * h / 2600; i++) { const x = r() * l, y = r() * h, q = k(y) * (0.5 + r() * 1.3), a = 9 * q, b = 4 * q; g.fillStyle = "rgba(20,22,70,.2)"; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.ellipse(x + 0.8 * q, y + 0.9 * q, a, b, 0, 0.1 * Math.PI, 0.9 * Math.PI); g.ellipse(x, y, a * 0.82, b * 0.7, 0, 0.9 * Math.PI, 0.1 * Math.PI, true); g.fill(); }
    },
    (g, l, h, r, k) => { // le lendemain de fête : confettis, serpentins, paillettes d'or
      for (let i = 0; i < l * h / 560; i++) { const x = r() * l, y = r() * h, q = k(y); g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = ["rgba(255,212,92,.8)", "rgba(255,143,106,.7)", "rgba(142,230,200,.7)", "rgba(247,168,224,.7)", "rgba(255,251,242,.75)"][i % 5]; g.fillRect(-2.2 * q, -1.1 * q, 4.4 * q, 2.2 * q); g.restore(); }
      g.lineCap = "round"; for (let i = 0; i < l * h / 6000 + 1; i++) { const x = r() * l, y = r() * h, q = k(y); g.strokeStyle = ["rgba(216,64,43,.55)", "rgba(255,212,92,.6)", "rgba(80,170,120,.55)"][i % 3]; g.lineWidth = 1.6 * q; g.beginPath(); for (let j = 0; j < 22; j++) { const u = x + j * 2.4 * q, v = y + 5 * q * Math.sin(j * 0.9); j ? g.lineTo(u, v) : g.moveTo(u, v); } g.stroke(); }
      for (let i = 0; i < l * h / 700; i++) { const x = r() * l, y = r() * h; etoile4(g, x, y, (1.5 + r() * 2) * k(y), "rgba(255,226,140,.8)"); }
    },
  ];
  // Les reflets de la surface sur le fond marin : une résille claire (fonds marins seulement).
  const RESILLE = (g, l, h, r) => { g.strokeStyle = "rgba(255,255,255,.22)"; g.lineJoin = "round"; for (let j = 0; j < h / 26 + 1; j++) for (let i = 0; i < l / 30 + 1; i++) { const x = i * 30 + (j % 2) * 15 + (r() - 0.5) * 8, y = j * 26 + (r() - 0.5) * 8, q = 11 + r() * 4; g.lineWidth = 1 + r() * 1.4; g.beginPath(); for (let a = 0; a <= 6; a++) { const u = a * TAU / 6 + r() * 0.3; g.lineTo(x + Math.cos(u) * q, y + Math.sin(u) * q * 0.8); } g.stroke(); } };
  // LUMIERE[m](g, l, h, r) : la lumière du lieu sur l x h (paysage et matière du sol) ; plus soutenue sur les bords, le centre reste lisible.
  const voile = (g, l, h, c, a) => { const d = g.createRadialGradient(l / 2, h / 2, Math.min(l, h) * 0.32, l / 2, h / 2, Math.hypot(l, h) * 0.62); d.addColorStop(0, rgba(c, 0)); d.addColorStop(1, rgba(c, a)); g.fillStyle = d; g.fillRect(0, 0, l, h); };
  const rais = (g, l, h, xs, c, a, pente) => { g.save(); g.globalCompositeOperation = "lighter"; for (const x of xs) { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, rgba(c, a)); d.addColorStop(1, rgba(c, 0)); g.fillStyle = d; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 34, 0); g.lineTo(x + 34 + pente * h, h); g.lineTo(x - 30 + pente * h, h); g.closePath(); g.fill(); } g.restore(); };
  const LUMIERE = [
    (g, l, h) => { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, "rgba(235,246,255,.22)"); d.addColorStop(0.5, "rgba(235,246,255,0)"); g.fillStyle = d; g.fillRect(0, 0, l, h); rais(g, l, h, [l * 0.62, l * 0.82], "#f4fbff", 0.1, -0.35); voile(g, l, h, "#284a8c", 0.26); },
    (g, l, h) => { const d = g.createLinearGradient(0, h, l, 0); d.addColorStop(0, "rgba(255,150,80,.2)"); d.addColorStop(0.6, "rgba(255,200,120,.04)"); d.addColorStop(1, "rgba(120,50,110,.16)"); g.fillStyle = d; g.fillRect(0, 0, l, h); voile(g, l, h, "#6a2a5a", 0.24); },
    (g, l, h, r) => { g.save(); g.globalCompositeOperation = "lighter"; for (let i = 0; i < l * h / 6000; i++) { const x = r() * l, y = r() * h, q = 10 + r() * 22, d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, "rgba(255,250,200,.13)"); d.addColorStop(1, "rgba(255,250,200,0)"); g.fillStyle = d; g.beginPath(); g.ellipse(x, y, q, q * 0.6, 0, 0, TAU); g.fill(); } g.restore(); rais(g, l, h, [l * 0.12, l * 0.42], "#fffbe0", 0.08, -0.25); voile(g, l, h, "#163a1c", 0.3); },
    (g, l, h) => { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, "rgba(200,255,250,.12)"); d.addColorStop(1, "rgba(6,48,77,.24)"); g.fillStyle = d; g.fillRect(0, 0, l, h); rais(g, l, h, [l * 0.08, l * 0.36, l * 0.66, l * 0.9], "#e8fffb", 0.09, -0.22); voile(g, l, h, "#05304a", 0.3); },
    (g, l, h) => { const d = g.createRadialGradient(l * 0.75, 0, 0, l * 0.75, 0, h * 0.9); d.addColorStop(0, "rgba(255,246,200,.26)"); d.addColorStop(1, "rgba(255,246,200,0)"); g.fillStyle = d; g.fillRect(0, 0, l, h); const e = g.createLinearGradient(0, 0, 0, h); e.addColorStop(0.6, "rgba(230,140,60,0)"); e.addColorStop(1, "rgba(230,140,60,.16)"); g.fillStyle = e; g.fillRect(0, 0, l, h); voile(g, l, h, "#7a3a18", 0.22); },
    (g, l, h) => { voile(g, l, h, "#0c0630", 0.42); for (const [x, c] of [[0, "#ff6fb4"], [l, "#5fe3f0"]]) { const d = g.createRadialGradient(x, h * 0.55, 0, x, h * 0.55, l * 0.55); d.addColorStop(0, rgba(c, 0.2)); d.addColorStop(1, rgba(c, 0)); g.fillStyle = d; g.fillRect(0, 0, l, h); } },
    (g, l, h) => { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, "rgba(40,8,12,.22)"); d.addColorStop(0.55, "rgba(40,8,12,0)"); d.addColorStop(1, "rgba(255,96,30,.24)"); g.fillStyle = d; g.fillRect(0, 0, l, h); voile(g, l, h, "#2a0808", 0.32); },
    (g, l, h) => { voile(g, l, h, "#05061c", 0.46); const d = g.createRadialGradient(l * 0.2, h * 0.15, 0, l * 0.2, h * 0.15, l * 0.7); d.addColorStop(0, "rgba(160,120,255,.14)"); d.addColorStop(1, "rgba(160,120,255,0)"); g.fillStyle = d; g.fillRect(0, 0, l, h); },
    (g, l, h, r) => { voile(g, l, h, "#2a0d30", 0.3); g.save(); g.globalCompositeOperation = "lighter"; for (let i = 0; i < 16; i++) { const x = r() * l, y = r() * h * 0.28, q = 8 + r() * 14, c = ["#ffd45c", "#ff8f6a", "#8ee6c8", "#f7a8e0"][i % 4], d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, rgba(c, 0.26)); d.addColorStop(0.7, rgba(c, 0.12)); d.addColorStop(1, rgba(c, 0)); g.fillStyle = d; g.fillRect(x - q, y - q, 2 * q, 2 * q); } g.restore(); const e = g.createLinearGradient(0, 0, 0, h); e.addColorStop(0, "rgba(255,200,120,.12)"); e.addColorStop(0.5, "rgba(255,200,120,0)"); g.fillStyle = e; g.fillRect(0, 0, l, h); },
  ];
  // Les accessoires de bord : trois par lieu, dessinés pied au sol en (0, 0), hauteur 40 environ, contour marine.
  const contour = (g, w) => { g.strokeStyle = "#26076D"; g.lineWidth = w || 2; g.lineJoin = g.lineCap = "round"; };
  const forme = (g, c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); g.stroke(); };
  const ACCESSOIRES = [
    [g => { contour(g); for (const [y, q] of [[-9, 10], [-24, 7.5], [-35, 5.5]]) forme(g, "#ffffff", () => g.arc(0, y, q, 0, TAU)); g.fillStyle = "#ec7739"; g.beginPath(); g.moveTo(0, -35); g.lineTo(9, -33.5); g.lineTo(0, -32); g.fill(); g.fillStyle = "#d8402b"; g.fillRect(-7, -30, 14, 3.5); g.fillStyle = "#26076D"; g.fillRect(-6, -45, 12, 3); g.fillRect(-4, -53, 8, 8); g.beginPath(); g.arc(-2, -37, 1, 0, TAU); g.arc(2.4, -37, 1, 0, TAU); g.fill(); },
     g => { contour(g); g.fillStyle = "#6b3a22"; g.fillRect(-2.5, -8, 5, 8); for (const [y, q] of [[-8, 15], [-20, 11], [-31, 7]]) { forme(g, "#2f6a7c", () => { g.moveTo(-q, y); g.lineTo(0, y - 16); g.lineTo(q, y); g.closePath(); }); g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(-q * 0.6, y - 6); g.lineTo(0, y - 16); g.lineTo(q * 0.6, y - 6); g.quadraticCurveTo(0, y - 9, -q * 0.6, y - 6); g.fill(); } },
     g => { contour(g, 1.6); forme(g, "#f4faff", () => { g.moveTo(-22, 0); g.quadraticCurveTo(-18, -14, -4, -12); g.quadraticCurveTo(8, -20, 20, -8); g.quadraticCurveTo(26, -3, 24, 0); g.closePath(); }); g.fillStyle = "rgba(90,140,200,.3)"; g.beginPath(); g.ellipse(4, -3, 14, 3, 0, 0, Math.PI); g.fill(); }],
    [g => { contour(g); g.beginPath(); g.moveTo(0, 0); g.lineTo(-3, -44); g.stroke(); ["#d8402b", "#fffbf2", "#d8402b", "#fffbf2"].forEach((c, i) => forme(g, c, () => { g.moveTo(-3, -44); g.lineTo(-25 + i * 11, -36); g.quadraticCurveTo(-19.5 + i * 11, -41, -14 + i * 11, -36); g.closePath(); })); },
     g => { contour(g); forme(g, "#ffd45c", () => { g.moveTo(-9, 0); g.lineTo(-11, -16); g.lineTo(11, -16); g.lineTo(9, 0); g.closePath(); }); g.beginPath(); g.arc(0, -16, 10, Math.PI, 0); g.stroke(); forme(g, "#ec7739", () => { g.moveTo(14, -2); g.lineTo(18, -22); g.lineTo(22, -22); g.lineTo(18, -2); g.closePath(); }); },
     g => { contour(g, 1.6); g.translate(0, -9); g.rotate(0.2); forme(g, "#ff8f6a", () => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 4.5 : 11; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }); g.fillStyle = "#ffe0c0"; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; g.beginPath(); g.arc(Math.cos(a) * 5, Math.sin(a) * 5, 1, 0, TAU); g.fill(); } }],
    [g => { contour(g); forme(g, "#fff6e2", () => g.roundRect(-4, -14, 8, 14, 3)); forme(g, "#d8402b", () => { g.moveTo(-14, -12); g.quadraticCurveTo(0, -30, 14, -12); g.closePath(); }); g.fillStyle = "#fffbf2"; for (const [x, y] of [[-6, -17], [3, -20], [8, -15]]) { g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill(); } },
     g => { contour(g, 1.6); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { g.save(); g.rotate(a); forme(g, "#3f8a4a", () => { g.moveTo(0, 0); g.quadraticCurveTo(-7, -20, 0, -38); g.quadraticCurveTo(7, -20, 0, 0); }); g.restore(); } },
     g => { contour(g); forme(g, "#7a5030", () => { g.moveTo(-14, 0); g.lineTo(-11, -16); g.lineTo(11, -16); g.lineTo(14, 0); g.closePath(); }); forme(g, "#d9b48a", () => g.ellipse(0, -16, 11, 4, 0, 0, TAU)); g.strokeStyle = "rgba(122,80,48,.7)"; g.lineWidth = 1; g.beginPath(); g.ellipse(0, -16, 6, 2, 0, 0, TAU); g.stroke(); forme(g, "#5f9a4a", () => g.ellipse(9, -18, 4, 2, 0.4, 0, TAU)); }],
    [g => { contour(g, 1.6); const br = (x, y, l, a) => { if (l < 5) return; const u = x + Math.cos(a) * l, v = y + Math.sin(a) * l; g.strokeStyle = "#26076D"; g.lineWidth = l * 0.5 + 2; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); g.strokeStyle = "#ff7f7a"; g.lineWidth = l * 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); br(u, v, l * 0.68, a - 0.5); br(u, v, l * 0.68, a + 0.45); }; br(0, 0, 16, -Math.PI / 2); },
     g => { contour(g, 1.6); forme(g, "#f5a3d0", () => { g.moveTo(-12, 0); g.quadraticCurveTo(-14, -18, 0, -20); g.quadraticCurveTo(14, -18, 12, 0); g.closePath(); }); g.strokeStyle = "rgba(38,7,109,.5)"; g.lineWidth = 1; for (const x of [-6, 0, 6]) { g.beginPath(); g.moveTo(x * 0.4, -19); g.lineTo(x, 0); g.stroke(); } },
     g => { g.lineCap = "round"; for (const [x, h, c] of [[-6, 40, "#2f9d6a"], [2, 30, "#3fb77c"], [9, 44, "#2f9d6a"]]) { g.strokeStyle = "#26076D"; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 8, -h / 2, x - 2, -h); g.stroke(); g.strokeStyle = c; g.lineWidth = 3.6; g.stroke(); } }],
    [g => { contour(g); g.lineWidth = 2; const b = (f) => { g.beginPath(); f(); g.stroke(); }; g.strokeStyle = "#26076D"; g.lineWidth = 10; b(() => { g.moveTo(0, 0); g.lineTo(0, -40); }); g.lineWidth = 8; b(() => { g.moveTo(0, -18); g.lineTo(-10, -18); g.lineTo(-10, -30); }); b(() => { g.moveTo(0, -24); g.lineTo(10, -24); g.lineTo(10, -34); }); g.strokeStyle = "#3b8a5e"; g.lineWidth = 7; b(() => { g.moveTo(0, -1); g.lineTo(0, -39); }); g.lineWidth = 5; b(() => { g.moveTo(0, -18); g.lineTo(-10, -18); g.lineTo(-10, -29); }); b(() => { g.moveTo(0, -24); g.lineTo(10, -24); g.lineTo(10, -33); }); forme(g, "#f58fb0", () => g.arc(0, -42, 3, 0, TAU)); },
     g => { contour(g); forme(g, "#c9774a", () => { g.moveTo(-16, 0); g.lineTo(-12, -12); g.lineTo(-2, -17); g.lineTo(10, -13); g.lineTo(16, 0); g.closePath(); }); g.fillStyle = "rgba(255,230,190,.45)"; g.beginPath(); g.moveTo(-12, -12); g.lineTo(-2, -17); g.lineTo(-1, -8); g.closePath(); g.fill(); },
     g => { contour(g); forme(g, "#d98a50", () => { g.moveTo(-6, 0); g.quadraticCurveTo(-13, -12, -6, -22); g.lineTo(-4, -28); g.lineTo(4, -28); g.lineTo(6, -22); g.quadraticCurveTo(13, -12, 6, 0); g.closePath(); }); g.strokeStyle = "#8a4a22"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-9, -12); g.lineTo(9, -12); g.stroke(); }],
    [g => { contour(g); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -46); g.stroke(); forme(g, "#ffe08a", () => g.arc(0, -48, 5, 0, TAU)); g.save(); g.globalCompositeOperation = "lighter"; const d = g.createRadialGradient(0, -48, 0, 0, -48, 16); d.addColorStop(0, "rgba(255,224,138,.5)"); d.addColorStop(1, "rgba(255,224,138,0)"); g.fillStyle = d; g.fillRect(-16, -64, 32, 32); g.restore(); },
     g => { contour(g); forme(g, "#ec7739", () => { g.moveTo(-9, 0); g.lineTo(-3, -24); g.lineTo(3, -24); g.lineTo(9, 0); g.closePath(); }); g.fillStyle = "#fffbf2"; g.fillRect(-5.5, -15, 11, 4); forme(g, "#26076D", () => g.rect(-11, -2, 22, 3)); },
     g => { contour(g, 1.6); forme(g, "#2a1d6a", () => g.roundRect(-12, -26, 24, 26, 3)); g.fillStyle = "#ff6fb4"; g.font = "800 9px sans-serif"; g.textAlign = "center"; g.fillText("24/24", 0, -10); g.strokeStyle = "#5fe3f0"; g.lineWidth = 1.2; g.strokeRect(-9, -23, 18, 18); }],
    [g => { contour(g); forme(g, "#4a1e26", () => { g.moveTo(-15, 0); g.lineTo(-10, -14); g.lineTo(2, -19); g.lineTo(13, -10); g.lineTo(15, 0); g.closePath(); }); g.strokeStyle = "#ff8a3a"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6, -15); g.lineTo(-2, -7); g.lineTo(4, -12); g.stroke(); g.fillStyle = "rgba(200,190,200,.35)"; for (const [x, y, q] of [[2, -26, 4], [5, -33, 5], [1, -41, 6]]) { g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); } },
     g => { contour(g, 1.6); for (const [x, h, a, c] of [[-6, 22, -0.3, "#ff9a5c"], [3, 30, 0.1, "#ffd07a"], [10, 18, 0.4, "#ff7a40"]]) { g.save(); g.translate(x, 0); g.rotate(a); forme(g, c, () => { g.moveTo(-4, 0); g.lineTo(-4, -h + 5); g.lineTo(0, -h); g.lineTo(4, -h + 5); g.lineTo(4, 0); g.closePath(); }); g.restore(); } },
     g => { contour(g); forme(g, "#35131c", () => g.ellipse(0, -5, 15, 6, 0, 0, TAU)); g.fillStyle = "#ff7a30"; g.beginPath(); g.ellipse(0, -6, 9, 3, 0, 0, TAU); g.fill(); g.fillStyle = "#ffe07a"; g.beginPath(); g.ellipse(-2, -6.5, 3.5, 1.2, 0, 0, TAU); g.fill(); }],
    [g => { contour(g); forme(g, "#a3a8d8", () => { g.moveTo(-14, 0); g.quadraticCurveTo(-14, -12, -2, -14); g.quadraticCurveTo(13, -14, 14, 0); g.closePath(); }); g.fillStyle = "rgba(38,7,109,.25)"; g.beginPath(); g.ellipse(-3, -7, 3.5, 2, 0, 0, TAU); g.ellipse(6, -4, 2.4, 1.4, 0, 0, TAU); g.fill(); },
     g => { contour(g); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -40); g.stroke(); forme(g, "#ec7739", () => { g.moveTo(0, -40); g.lineTo(18, -35); g.lineTo(0, -29); g.closePath(); }); g.fillStyle = "#fffbf2"; g.beginPath(); g.arc(6, -34.5, 2, 0, TAU); g.fill(); },
     g => { contour(g, 1.6); g.translate(0, -24); g.rotate(-0.4); forme(g, "#c9cdee", () => g.roundRect(-6, -6, 12, 12, 2)); for (const s of [-1, 1]) forme(g, "#3f8fe0", () => g.rect(s * 7, -4, s * 14, 8)); g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -13); g.stroke(); forme(g, "#ffd45c", () => g.arc(0, -14, 2, 0, TAU)); }],
    [g => { contour(g); for (const [x, w, h, c, r] of [[-12, 16, 16, "#d8402b", "#ffd45c"], [5, 14, 22, "#3e9b76", "#fffbf2"], [-4, 10, 10, "#b9a6f0", "#d8402b"]]) { forme(g, c, () => g.rect(x - w / 2, -h, w, h)); g.fillStyle = r; g.fillRect(x - 1.5, -h, 3, h); g.fillRect(x - w / 2, -h * 0.6, w, 3); } },
     g => { g.lineCap = "round"; g.strokeStyle = "#26076D"; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -28); g.arc(6, -28, 6, Math.PI, 0); g.stroke(); g.strokeStyle = "#fffbf2"; g.lineWidth = 4; g.stroke(); g.save(); g.clip(); g.restore(); g.strokeStyle = "#d8402b"; g.lineWidth = 4; g.setLineDash([3, 4]); g.stroke(); g.setLineDash([]); },
     g => { contour(g, 1.6); forme(g, "#ffd45c", () => g.arc(0, -12, 11, 0, TAU)); forme(g, "#ec7739", () => g.rect(-3, -26, 6, 4)); g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.ellipse(-4, -16, 3, 2, -0.5, 0, TAU); g.fill(); g.strokeStyle = "rgba(216,64,43,.7)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-10, -10); g.quadraticCurveTo(0, -5, 10, -10); g.stroke(); }],
  ];
  // --- Où poser quoi, jeu par jeu. Un repère : [geste de dessin, test(arguments, couleur posée, épaisseur du trait, rang du geste dans l'image, numéro du calque)].
  // murs : [repère, x, y, largeur, hauteur, opacité, « semis » pour une vue de dessus, avant] ; calque : le même, dans le fond peint à part par le jeu.
  // bord : une couleur du décor que le jeu repeint par-dessus tout, toujours dans la gamme.
  // debut, fin, reprise : quand le jeu commence, cesse et reprend la peinture du fond ; fonds : les calques qui en font partie (les autres restent d'origine).
  const a4 = (x, y, l, h) => (a => a[0] === x && a[1] === y && a[2] === l && (h === undefined || a[3] === h)), plein = a => a[1] === 0 && a[2] === 0 && a[3] === W, N = "#26076D";
  const JEUX = {
    bowling: { murs: [[["fill", (a, c, l, k) => k === 2], 0, 66, W, 508, 0.8]], fin: [["stroke", (a, c, l) => l === 3 && c === "#EC7739"]], air: [66, 574] },
    tennis: { murs: [[["fillText", a => a[0] === "QUARANTAINE"], 0, 0, W, 480, 0.85, "semis"]], sols: [[["fillRect", a4(64, 180, 232, 162)], 34, 100, 292, 322, 0.85]], fin: [["fillText", a => a[0] === "VOUS"]], air: [39, 480] },
    tir: { calque: [[["fillRect", (a, c, l, k) => a4(52, 86, 256, 302)(a) && k > 2], 52, 86, 256, 302, 0.82]], fin: [["drawImage", plein]], air: [86, 388] },
    flipper: { calque: [[["translate", a => a[0] === 180 && a[1] === 238], 0, 49, W, 511, 0.6, "", 1]], fin: [["drawImage", plein]], air: [110, 470] },
    labyrinthe: { calque: [[["fillRect", a => a[2] === 192 && a[3] === 192], 0, 0, W, 480, 0.55, "semis", 1]], sol: [[0, 39, W, 441, 0.42]], fin: [["drawImage", plein]] },
    basket: { calque: [[["fillRect", (a, c, l, k) => a[0] === 0 && a[1] === 0 && a[2] === W && k === 2], 0, 39, W, 261, 0.9]], fin: [["drawImage", plein]], air: [39, 298], sol: [[0, 338, W, 92, 0.55, 180]] },
    penalty: { murs: [[["fillRect", a => a[0] === 0 && a[1] >= 185 && a[1] < 200 && a[2] === W], 0, 39, W, 151, 1, "", 1]], fin: [["roundRect", a => a[0] === -8 && a[1] === -9]], air: [39, 190], sol: [[0, 190, W, 262, 0.5, 40]] },
    volley: { murs: [[["fillRect", a4(14, 130, 332, 196)], 14, 39, 332, 285, 1]], fin: [["fillText", a => a[0] === "VOUS"]], air: [39, 322], sol: [[14, 297, 332, 27, 0.6]] },
    haies: { murs: [[["fillRect", a => a[0] === 0 && a[1] === 262 && a[2] === W], 0, 39, W, 223, 1]], fin: [["stroke", (a, c, l) => l === 3 && c === N]], air: [39, 262], sol: [[0, 262, W, 38, 0.6, 150]] },
    etageres: { murs: [[["fillRect", (a, c, l, k) => a[0] === 0 && a[1] === 39 && a[2] === W], 0, 39, W, 366, 0.62]], fin: [["fillText", a => a[0] === "LOT URGENT"]], air: [39, 405], sol: [[0, 378, W, 27, 0.55]] },
    pastilles: { murs: [[["drawImage", (a, c, l, k) => k === 1], 0, 39, W, 322, 0.8, "semis"]], sols: [[["drawImage", (a, c, l, k) => k === 1], 0, 39, W, 322, 0.5]], fin: [["drawImage", (a, c, l, k) => k === 1]] },
    twirling: { murs: [[["fillRect", a4(46, 72, 268, 326)], 0, 39, W, 361, 1]], fin: [["roundRect", a => a[0] === 10 && a[1] === 447]], air: [39, 398], sol: [[0, 352, W, 46, 0.6, 250]], bords: [[26, 396, 26, 0, 0], [334, 396, 26, 1, 2]] },
    tour: { murs: [[["fillRect", (a, c, l, k) => k === 1], 0, 39, W, 441, 0.9]], fin: [["translate", () => true], ["roundRect", a => a[2] === 150 && a[3] === 7]], air: [39, 440], sol: [[0, 400, W, 40, 0.6, 300]], bords: [[22, 438, 30, 0, 1], [338, 438, 30, 1, 0]] },
    seringue: { murs: [[["drawImage", (a, c, l, k) => a[1] === 0 && a[2] === 39 && a[3] === W], 0, 39, W, 353, 0.6]], fin: [["fillRect", a => a[0] === 0 && a[1] === 392 && a[2] === W]], air: [39, 392], sol: [[0, 318, W, 74, 0.5, 230]] },
    minigolf: { bord: "#1F5E48", murs: [[["strokeRect", () => true], 0, 0, W, 480, 0.5, "semis"]], sols: [[["strokeRect", () => true], 0, 39, W, 441, 0.55]], fin: [["strokeRect", () => true]] },
    badminton: { murs: [[["fillRect", a4(0, 150, W, 176)], 0, 39, W, 283, 1]], fin: [["fillText", a => a[0] === "VOUS" || a[0] === "AUTOMATE"]], air: [39, 322], sol: [[0, 297, W, 26, 0.6]] },
    halterophilie: { fonds: (c, n) => n === 0, murs: [[["drawImage", plein], 0, 39, W, 250, 0.9]], fin: [["drawImage", plein]], air: [39, 250] },
    handball: { fonds: (c, n) => n % 4 === 0, murs: [[["fillRect", a4(0, 89, W, 3.5)], 0, 39, W, 50, 1, "", 1, { cy: 0.8 }]], calqueSols: [[["fill", (a, c, l, k) => k === 1], 0, 131, W, 409, 0.8, -1160]], fin: [["fillRect", a4(0, 89, W, 3.5)]], bords: [[14, 176, 34, 0, 0], [348, 178, 36, 1, 1], [30, 168, 24, 0, 2]] },
    velo: { debut: ["drawImage", (a, c, l, k, n) => n === 0], murs: [[["drawImage", (a, c, l, k, n) => n === 0], 0, 96, W, 250, 1]], fin: [["stroke", (a, c, l) => l === 2 && c === "rgba(255,251,242,.3)"]], air: [96, 330] },
    biathlon: { fonds: c => c.width === 720 || c.width === 1440, debut: ["drawImage", (a, c, l, k, n) => n >= 0], murs: [[["drawImage", (a, c, l, k, n) => n === 0], 0, 96, W, 250, 1]], fin: [["stroke", (a, c, l) => l === 1 && c === "rgba(122,99,201,.22)"], ["drawImage", (a, c, l, k, n) => n > 4 && a[3] === W]], air: [96, 330] },
    // La natation : au niveau 1, la halle du concours ; ensuite, un bassin en plein air dans le lieu du niveau (le mur de la halle laisse place au paysage,
    // en miroir une fois sur deux pour se raccorder), des accessoires sur la plage du fond, la matière du lieu au fond du bassin.
    natation: { eau: 1, calque: [0, 1].map(i => [["fillRect", (a, c, l, k, n, cv) => cv.width === 1440 && a4(0, 52, 720, 12)(a)], i * 360, 0, 360, 52, 1, "", 1, { cy: 0.8, flip: i }]),
      calqueBords: [["fillRect", (a, c, l, k, n, cv) => cv.width === 1440 && a4(0, 61.5, 720, 2.5)(a)], [[182, 62, 22, 0, 0], [362, 62, 20, 1, 1], [542, 62, 22, 0, 2], [14, 62, 18, 1, 1]]],
      sols: [[["fillRect", a => a[0] === 0 && a[2] === W && Math.abs(a[1] - 330.2) < 1], 0, 330, W, 42, 0.95, 261.5]], fin: [["stroke", (a, c, l) => l > 8 && c === N], ["fillRect", a4(0, 372, W, 32)]], reprise: ["fillRect", a4(0, 262, W, 110)] },
  };
  const P2 = typeof CanvasRenderingContext2D === "undefined" ? null : CanvasRenderingContext2D.prototype, GESTES = ["fillRect", "strokeRect", "fill", "stroke", "drawImage", "fillText", "roundRect", "translate"], vu = {};
  // Habille un contexte : calque peint à part (numéro n), ou toile principale (n = -1).
  function vetir(ctx, G, D, J, n, calme, horloge, plus) {
    const principal = n < 0, prop = k => Object.getOwnPropertyDescriptor(P2, k), pose = { fillStyle: "", strokeStyle: "" }, murs = (principal ? J.murs : J.calque) || [], sols = (principal ? J.sols : J.calqueSols) || [], cb = !principal && J.calqueBords; let on = principal ? !J.debut : true, image = -1, faits = [], faitsS = [], rangs = {}, fini = false;
    // Nouvelle image : le jeu recommence par son fond, dès la première couleur posée. Un calque repeint repart de zéro (repartir).
    const repartir = () => { faits = []; faitsS = []; rangs = {}; fini = false; on = !(principal && J.debut); }, neuf = () => { if (principal && image !== horloge.n) { image = horloge.n; repartir(); } };
    for (const k of ["fillStyle", "strokeStyle"]) { const d = prop(k); Object.defineProperty(ctx, k, { configurable: true, get() { return d.get.call(ctx); }, set(v) { neuf(); if (plus && plus.teintes && plus.teintes[v]) v = plus.teintes[v]; pose[k] = v; d.set.call(ctx, on || v === J.bord ? G.versCss(v) : v); } }); }
    for (const k of ["createLinearGradient", "createRadialGradient"]) ctx[k] = function (...a) { neuf(); const d = P2[k].apply(ctx, a), aj = d.addColorStop; d.addColorStop = (u, c) => aj.call(d, u, on ? G.versCss(c) : c); return d; };
    // Le paysage : cadré par le bas, jamais déformé. Rien que des drawImage : le tracé en cours du jeu n'est pas dérangé.
    const etat = f => { ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.shadowColor = "rgba(0,0,0,0)"; f(); ctx.restore(); };
    // o (facultatif) : { clip : rayons d'une fenêtre arrondie, flip : en miroir, zoom, cx et cy : où cadrer dans le paysage, de 0 (gauche, haut) à 1 (droite, bas) }.
    const paysage = ([, x, y, l, h, a, s, , o]) => etat(() => { ctx.globalAlpha = a; const c = s ? D.semis : D.scene, hs = s ? 480 : HS, k = Math.max(l / W, h / hs) * (o && o.zoom || 1), sl = l / k, sh = h / k, e = c.width / W;
      if (o) { if (o.clip) { const z = new Path2D(); z.roundRect(x, y, l, h, o.clip); ctx.clip(z); } if (o.flip) { ctx.translate(2 * x + l, 0); ctx.scale(-1, 1); } P2.drawImage.call(ctx, c, (W - sl) * (o.cx === undefined ? 0.5 : o.cx) * e, (hs - sh) * (o.cy === undefined ? 1 : o.cy) * e, sl * e, sh * e, x, y, l, h); return; }
      P2.drawImage.call(ctx, c, (W - sl) / 2 * e, (s ? y : hs - sh) * e, sl * e, Math.min(sh, hs - (s ? y : 0)) * e, x, y, l, s ? Math.min(sh, hs - y) * k : h); });
    // La matière du sol : [repère, x, y, largeur, hauteur, force, horizon (perspective, facultatif)], posée juste après le geste repéré, sous les lignes du jeu.
    // Un seul drawImage, sans découpe : la toile de matière a la taille exacte de la zone (les reflets des fonds marins y sont peints, fixes).
    const matiere = ([, x, y, l, h, a, yh]) => etat(() => P2.drawImage.call(ctx, D.sol(l, h, y, yh, a), x, y, l, h));
    // Les accessoires de bord, juste avant les personnages : bords [[x, y pied, taille, miroir, numéro]]. La lumière du lieu est peinte une fois pour toutes
    // dans le paysage et dans la matière du sol : aucune image de plus par trame.
    // sol : la matière posée en fin de fond, quand le jeu peint son terrain d'un seul calque : [x, y, largeur, hauteur, force, horizon].
    const ambiance = () => { (J.sol || []).forEach(q => matiere([0, ...q])); if (J.bords) poserBords(J.bords); };
    const poserBords = L => etat(() => { for (const [x, y, q, f, i] of L) { const k = q / 40; ctx.translate(x, y); ctx.scale(f ? -k : k, k); P2.drawImage.call(ctx, D.objet(i || 0), -32, -66, 64, 72); ctx.scale(f ? -1 / k : 1 / k, 1 / k); ctx.translate(-x, -y); } });
    const voler = () => { if (!J.air || calme) return; const [y0, y1] = J.air, h = y1 - y0 + 20, t = performance.now() / 1000, v = D.v; etat(() => { ctx.globalAlpha = 0.6; for (const [x, y, k, p] of D.grains) { const X = ((x + (v[2] * t + 9 * Math.sin(t * 0.7 + p)) * k) % 400 + 400) % 400 - 20, Y = ((y + v[1] * t * k) % h + h) % h + y0 - 10, q = (D.m === 5 ? 16 : 3.2 * v[3]) * k; if (Y > y0 + q && Y < y1 - q) P2.drawImage.call(ctx, D.grain, X - q / 2, Y - q / 2, q, q); } }); };
    for (const k of GESTES) { const brut = P2[k], coul = /^stroke/.test(k) ? "strokeStyle" : "fillStyle";
      ctx[k] = function (...a) {
        neuf(); if (plus) { if (plus.geste) plus.geste(k, a); if (k === "fillText" && plus.mots && plus.mots[a[0]]) a[0] = plus.mots[a[0]]; } if (fini && !J.reprise) return brut.apply(ctx, a);
        const r = rangs[k] = (rangs[k] || 0) + 1, no = k === "drawImage" && a[0] && a[0].noMonde !== undefined ? a[0].noMonde : -1, ok = ([g, t]) => g === k && t(a, pose[coul], ctx.lineWidth, r, no, ctx.canvas);
        if (principal && J.debut && !fini && !on && ok(J.debut)) on = true;
        if (principal && fini && ok(J.reprise)) { on = true; fini = false; ctx[coul] = pose[coul]; }
        const ici = murs.filter((m, i) => !faits[i] && (on || !principal) && ok(m[0]) && (faits[i] = 1)); if (ici.length) vu.mur = (vu.mur || 0) + 1;
        ici.forEach(m => m[7] && paysage(m)); if (k === "drawImage" && on && a[0] instanceof HTMLImageElement && a[3] >= 300) a[0] = teinter(a[0], G); const v = brut.apply(ctx, a); ici.forEach(m => m[7] || paysage(m)); sols.forEach((m, i) => { if (!faitsS[i] && (on || !principal) && ok(m[0])) { faitsS[i] = 1; vu.sol = (vu.sol || 0) + 1; matiere(m); } }); if (cb && !faitsS.b && ok(cb[0])) { faitsS.b = 1; poserBords(cb[1]); }
        if (principal && on && J.fin.some(ok)) { on = false; fini = true; vu.fin = (vu.fin || 0) + 1; ambiance(); voler(); if (plus && plus.sol) plus.sol(ctx); }
        return v;
      };
    }
    if (plus && plus.mots) ctx.measureText = m => P2.measureText.call(ctx, plus.mots[m] || m);
    return { repartir, oter: () => { for (const k of [...GESTES, "measureText", "fillStyle", "strokeStyle", "createLinearGradient", "createRadialGradient"]) delete ctx[k]; } };
  }
  // Une image chargée (le couloir du septum) : repeinte une fois dans la gamme du monde.
  const TEINTES = new WeakMap();
  function teinter(img, G) {
    if (!img.complete || !img.naturalWidth) return img; const deja = TEINTES.get(img); if (deja && deja.G === G) return deja.c;
    let c = img; try { const t = document.createElement("canvas"); t.dataset.monde = 1; t.width = img.naturalWidth; t.height = img.naturalHeight; const g = t.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, t.width, t.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const q = G.versRgb(p[i], p[i + 1], p[i + 2]); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; } g.putImageData(d, 0, 0); c = t; } catch (e) {}
    TEINTES.set(img, { G, c }); return c;
  }
  function jouer(jeu, m, zone, calme, lancer, plus) {
    const J = JEUX[jeu]; if (!J || !P2 || !MONDES[m]) return lancer();
    const G = gamme(MONDES[m], J.eau), D = preparer(m), horloge = { n: 0 }, creer = document.createElement, propre = Object.prototype.hasOwnProperty.call(document, "createElement"); let n = 0, vivant = true; for (const k in vu) delete vu[k];
    // Les fonds que le jeu peint à part : reconnus à leur largeur au premier getContext, numérotés dans l'ordre, habillés s'ils font partie du décor.
    document.createElement = function (nom, o) { const e = creer.call(document, nom, o); if (String(nom).toLowerCase() === "canvas") e.getContext = function (t, q) { const c = HTMLCanvasElement.prototype.getContext.call(e, t, q); if (e.habit) e.habit.repartir(); else if (vivant && c && t === "2d" && !e.dataset.monde && e.noMonde === undefined && e.width >= 340) { e.noMonde = n++; if (!J.fonds || J.fonds(e, e.noMonde)) e.habit = vetir(c, G, D, J, e.noMonde, calme, horloge); } return c; }; return e; };
    // La toile du jeu ne paraît qu'après la fiche de départ : on la guette à chaque image, avant que le jeu y dessine. Partie finie, toile ôtée : on range tout.
    let cv = null, oter = () => {}, arret; const finir = () => { if (!vivant) return; vivant = false; oter(); if (plus && plus.oter) plus.oter(); if (propre) document.createElement = creer; else delete document.createElement; };
    const guetter = () => { if (!cv && (cv = zone.querySelector("canvas.pj-cv"))) oter = vetir(HTMLCanvasElement.prototype.getContext.call(cv, "2d"), G, D, J, -1, calme, horloge, plus).oter; };
    const tour = () => { if (!vivant) return; horloge.n++; guetter(); if (cv && !cv.isConnected) return finir(); requestAnimationFrame(tour); }; requestAnimationFrame(tour);
    try { arret = lancer(); guetter(); } catch (e) { finir(); throw e; }
    return () => { finir(); if (arret) arret(); };
  }
  const VIG = []; const vignette = m => { if (!VIG[m]) { const [c, g] = toile(72, 60, 2); g.scale(0.2, 0.2); PEINDRE[m](g, alea(77 + m * 13)); VIG[m] = c.toDataURL("image/webp", 0.8); } return VIG[m]; };
  window.PharmacoMondes = { MONDES, JEUX, jouer, vignette, vu };
})();
