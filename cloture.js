/* Film de clôture « Le plateau de décembre » (demande du pharmacien, 2 janvier ; proposition A retenue le jour même) : le lanceur.
   - À partir du mardi 5 janvier 2027 à 0 h, heure de Paris, et jusqu'au 31 janvier : une fois par joueur, par groupe et par appareil
     (clé pm-cloture), dès que le joueur est identifié sur l'appareil (les joueurs étant déconnectés à chaque changement de jour, c'est en
     pratique juste après sa connexion) et que le serveur dit les 25 portes closes. L'horloge de l'appareil ne décide que de la demande.
   - Un rideau couvre la page : « Lancer le film » ; sans geste, départ muet au bout de huit secondes. Un navigateur n'accorde le son et
     le vrai plein écran que dans un geste : le bouton donne les deux (plein écran du navigateur sauf iPhone et iPad, où la page suffit).
   - Commandes : pause, son (clé pm-cloture-son), plan choisi sur la barre, « Passer », Échap ; fin : revoir, palmarès, fermer.
   - Le moteur et les images (cloture-film.js, lib/three-cloture.min.js) ne sont chargés qu'à ce moment. Lecture seule de /api/enigme
     avec le code gardé sur l'appareil : le classement du seul groupe affiché, principal ou restreint ; rien n'est écrit sur le serveur.
   - Accord avec palmares.js, non modifié : si le joueur a atteint la cérémonie du film, la « grande finale » de la remise des prix
     (pm-prix, soirée 31) est notée comme vue sur l'appareil et ne se rejoue pas d'office ; son bouton reste, les jeux de la Hype gardent
     leur soirée. Film passé avant : rien ne change. Classe pl-cer-on pendant le film : les autres musiques du site se taisent.
   - Mouvement réduit, ou demande du joueur : plan par plan, à la main, images fixes. Sans WebGL : rien ne se lance, le palmarès suffit.
   - Essais : ?cloture=essai (tout de suite, avec le classement du moment, pour un joueur identifié), ?cloture=non coupe tout. */
(() => {
  "use strict";
  const voulu = new URLSearchParams(location.search).get("cloture"); if (voulu === "non") return;
  if (navigator.webdriver && voulu === null) return; // navigateur piloté : les bancs des autres modules ne voient pas le film ; le sien passe ?cloture=banc
  const essai = voulu === "essai", OUVRE = Date.UTC(2027, 0, 4, 23), FERME = Date.UTC(2027, 0, 31, 23), HT = document.documentElement;
  const BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, "");
  const q = (s, r) => (r || document).querySelector(s), calme = () => Boolean(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches);
  const lire = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, garder = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sans mémoire */ } };
  const A = () => window.PharmacoAcces, qui = () => { try { return A() && A().identite(); } catch (e) { return null; } }, code = () => { try { return (A() && A().code()) || ""; } catch (e) { return ""; } };
  const cle = k => { try { return A() && A().cle ? A().cle(k) : k; } catch (e) { return k; } };
  const IPAD = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const webgl = (() => { let v; return () => { if (v === undefined) try { const c = document.createElement("canvas"), g = c.getContext("webgl2"); v = Boolean(g); const x = g && g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } catch (e) { v = false; } return v; }; })();
  const ouvert = () => essai || (Date.now() >= OUVRE && Date.now() < FERME);
  const occupe = () => ["eg-plein", "bt-plein-on", "pl-cer-on", "pf-on"].some(c => HT.classList.contains(c)) || Boolean(q("#egTime,.eg-ill.jeu,.ct-plein,.bt-plein,.vk-fen:not([hidden])"));
  // Musique : extraits des morceaux du site, mis au même niveau sonore (audio/cloture-<id>.mp3) ; ordre et bornes : `bande` du moteur.
  const VOL = .55;

  const CSS = `
.clo{position:fixed;inset:0;z-index:2147482000;overflow:hidden;background:#0D0232;color:#FFF6DC;font:600 16px/1.4 "Bricolage Grotesque",system-ui,sans-serif;overscroll-behavior:contain;touch-action:manipulation;-webkit-user-select:none;user-select:none}
html.clo-on,html.clo-on body{overflow:hidden!important}
.clo [hidden]{display:none!important}
.clo-z{position:absolute;inset:0;z-index:0;isolation:isolate}
.clo button{font:800 1rem/1.1 "Bricolage Grotesque",system-ui,sans-serif;color:#26076D;cursor:pointer}.clo button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.clo-r{position:absolute;inset:0;z-index:3;display:grid;place-content:center;justify-items:center;text-align:center;padding:24px}
.clo-r>i{position:absolute;top:0;bottom:0;width:51%;background:repeating-linear-gradient(90deg,#4A1FB0 0,#7A3BE8 3.2%,#5A26C8 6%,#35138F 9%);box-shadow:inset 0 -60px 90px rgba(8,0,31,.55),inset 0 60px 70px rgba(8,0,31,.4);transition:transform 1.5s cubic-bezier(.6,0,.3,1)}.clo-r>i:first-child{left:0}.clo-r>i:nth-child(2){right:0}
.clo-r.ouvre>i:first-child{transform:translateX(-102%)}.clo-r.ouvre>i:nth-child(2){transform:translateX(102%)}.clo-r.ouvre .clo-b{opacity:0}.clo-r.ouvre{pointer-events:none}
.clo-b{position:relative;display:grid;justify-items:center;gap:12px;max-width:34rem;padding:clamp(20px,4vw,38px) clamp(18px,4vw,44px);border:4px solid #E3A92B;border-radius:26px;background:radial-gradient(90% 90% at 50% 0,#4A22A8,#1B0758 75%);box-shadow:inset 0 0 0 3px #7A4306,0 0 0 3px #7A4306,0 22px 60px rgba(8,0,31,.7);transition:opacity .4s}
.clo-b img{width:84px;height:84px;margin-top:-4px;border-radius:50%;box-shadow:0 0 0 4px #E3A92B}.clo-b small{font:600 .74rem "IBM Plex Mono",monospace;letter-spacing:.13em;text-transform:uppercase;color:#ECD567}.clo-b h2{margin:0;font:400 clamp(2rem,7vw,3.3rem)/1 "Lilita One","Bricolage Grotesque",sans-serif;color:#FFF6DC;text-wrap:balance}.clo-b p{margin:0;color:#DDD3FA;text-wrap:pretty}
.clo .go1{min-height:56px;padding:0 30px;border:0;border-radius:99px;font-size:1.2rem;background:linear-gradient(#FFF1A8,#F4CB45 55%,#E3A92B);box-shadow:inset 0 2px 0 #fff,0 5px 0 #93600F}.clo .go1:active{transform:translateY(4px);box-shadow:inset 0 2px 0 #fff,0 1px 0 #93600F}.clo .go1[disabled]{filter:saturate(.35) brightness(.85)}
.clo .go2{min-height:44px;padding:0 18px;border:2px solid #8E72E0;border-radius:99px;background:none;color:#FFF6DC}.clo-l{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.clo-c{position:absolute;z-index:2;left:0;right:0;bottom:0;display:flex;align-items:center;gap:8px;padding:8px max(12px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));background:linear-gradient(rgba(13,2,50,0),rgba(13,2,50,.8));transition:opacity .4s}.clo-c.loin{opacity:.28}.clo-c:focus-within,.clo-c:hover{opacity:1}
.clo-c>button{flex:none;display:grid;place-items:center;min-width:44px;height:44px;padding:0;border:2px solid #08001F;border-radius:99px;background:#FFFBF2}.clo-c>button.p{padding:0 18px;background:#ECD567}.clo-c svg{width:22px;height:22px;display:block}
.clo-f{flex:1;display:flex;gap:3px;min-width:0;height:44px}.clo-f button{flex:var(--d) 1 0;min-width:0;height:44px;padding:0;border:0;background:none;display:grid;align-items:center}.clo-f s{display:block;height:7px;border-radius:9px;background:rgba(207,194,245,.35);overflow:hidden}.clo-f b{display:block;height:100%;width:0;background:#FFD84A;border-radius:9px}
.clo-ko{position:absolute;z-index:4;left:16px;right:16px;bottom:76px;margin:auto;max-width:34rem;padding:12px 16px;border-radius:14px;background:#FFFBF2;color:#26076D;text-align:center}
.clo .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.clo-une{display:flex;align-items:center;gap:12px;width:100%;max-width:58ch;margin:18px 0 0;padding:11px 14px;border:4px solid #E3A92B;border-radius:18px;color:#FFFBF2;background:radial-gradient(80% 120% at 20% 50%,#6A3BD6,transparent 70%),#26076D;box-shadow:inset 0 0 0 2px #7A4306,0 0 0 2px #7A4306,6px 6px 0 2px var(--shadow,#26076D);text-align:left;cursor:pointer;font:600 1rem/1.3 var(--display,"Bricolage Grotesque",sans-serif)}
.clo-une img{width:50px;height:50px;flex:none;border-radius:50%}.clo-une span{flex:1;min-width:0}.clo-une b{display:block;font:400 1.36rem/1.05 "Lilita One",var(--display);color:#FFE27A}.clo-une em{flex:none;padding:10px 15px;border-radius:13px;font:800 1rem/1 var(--display);font-style:normal;color:#3B1D00;background:linear-gradient(#FFF1A8,#E3A92B)}.clo-une:focus-visible{outline:3px solid #fff;outline-offset:3px}
@font-face{font-family:"Lilita One";font-weight:400;font-display:swap;src:url(${BASE}fonts/lilita-one-latin-400-normal.woff2) format("woff2")}
@media(max-width:520px){.clo-c>button.p{padding:0 13px}.clo-f{gap:2px}}@media(prefers-reduced-motion:reduce){.clo-r>i,.clo-b{transition:none}}
`;
  const css = () => { if (!q("#clo-css")) { const s = document.createElement("style"); s.id = "clo-css"; s.textContent = CSS; document.head.appendChild(s); } };
  const IC = { pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM14 5h4v14h-4z" fill="currentColor"/></svg>', lire: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>', son: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/><path d="M15 9q3 3 0 6M18 6q6 6 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', muet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/><path d="M16 9.500l5 5M21 9.500l-5 5" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>' };
  const script = (src, pret) => pret() ? Promise.resolve() : new Promise((ok, ko) => { const s = document.createElement("script"); s.src = BASE + src; s.onload = () => (pret() ? ok() : ko()); s.onerror = () => { s.remove(); ko(); }; document.head.appendChild(s); });

  let C = null; // le film en cours
  const arcade = () => Date.now() >= Date.UTC(2027, 0, 5, 23); // ouverture de la salle d'arcade, à garder accordée avec jeux-carrousel.js
  async function donnees() {
    const c = code(), i = qui(); if (!c || !i || !i.pseudo) return null;
    try { const r = await fetch("/api/enigme", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: c, prenom: i.pseudo, detail: true }) }); if (r.status !== 200) return null;
      const j = await r.json(), P = j.portes || []; if (j.relecture || !j.prenom || !Array.isArray(j.classement) || !j.classement.length) return null;
      return essai || (P.length >= 25 && P.every(p => p.etat === "close")) ? j : null; } catch (e) { return null; }
  }
  // Film de clôture de l'enquête : rendu en base64 au joueur après le dénouement (action « film », comme le classeur d'enquête) ; jamais dans le dépôt.
  async function filmEnquete() {
    const c = code(), i = qui(); if (!c || !i || !i.pseudo) return null;
    const r = await fetch("/api/enigme", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: c, prenom: i.pseudo, action: "film", tete: false }) }); if (r.status !== 200) return null;
    const j = await r.json(); if (typeof j.film !== "string") return null; const o = atob(j.film), u = new Uint8Array(o.length); for (let k = 0; k < o.length; k++) u[k] = o.charCodeAt(k); return URL.createObjectURL(new Blob([u], { type: "video/mp4" }));
  }
  const cleVu = D => cle("pm-cloture") + (D && D.groupe ? "-g" : "-p");

  /* ---------- Musique ---------- */
  // Tout passe par Web Audio : les fondus se font aussi sur iPhone, où la page ne peut pas régler le volume d'une balise audio.
  // Entre deux morceaux : trois secondes de fondu à puissance constante, le sortant s'assourdit (filtre), un souffle de cymbale fait le lien.
  // Le son du film de l'enquête, s'il en a un, prend la place de la musique, qui revient sur la chanson.
  function musique(c) {
    const AC = window.AudioContext || window.webkitAudioContext, T = {}, lim = (v, a, b) => Math.max(a, Math.min(b, v)); let on = false, cx = null, M = null, film = null, tim = 0, joue = false, der = -1, vent = null;
    const niveaux = {}; // gains visés, pour le banc
    const bornes = () => { const F = c.F, L = F.bande.map((x, i) => ({ id: x.id, src: BASE + "audio/cloture-" + (x.id === "arcade" ? "jeux" : x.id) + ".mp3", a: x.a, b: x.b, de: x.de, fi: i ? F.fondu : 1.2, fo: i < F.bande.length - 1 ? F.fondu : .05, boucle: x.id !== "final", m: 1 })), p = F.projection; if (p) L.push({ id: "projection", src: p.src, a: p.t0, b: p.t1, de: 0, fi: .25, fo: .5, film: true, m: 1.15 }); return L; };
    let L = null;
    const charger = x => { const t = T[x.id] || (T[x.id] = {}); if (t.p) return; t.p = fetch(x.src).then(r => { if (!r.ok && r.status) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, ko) => { const p = cx.decodeAudioData(b, ok, ko); if (p && p.catch) p.catch(ko); })).then(b => { if (c.ferme) return; if (x.film) { let m = 0; const d = b.getChannelData(0); for (let i = 0; i < d.length; i += 37) m = Math.max(m, Math.abs(d[i])); if (m < .01) { t.vide = true; return; } } t.buf = b; }).catch(() => { t.vide = true; }); }; // film sans son : la musique continue
    const arreter = (t, d = .25) => { const s = t.s; if (!s) return; t.s = null; const n = cx.currentTime; s.e.gain.cancelScheduledValues(n); s.e.gain.setValueAtTime(s.e.gain.value, n); s.e.gain.linearRampToValueAtTime(0, n + d); try { s.n.stop(n + d + .03); } catch (e) { /* déjà fini */ } s.n.onended = () => [s.n, s.e, s.g, s.f].forEach(q => q.disconnect()); };
    const lancer = (x, t, pos, d) => { const n = cx.createBufferSource(), e = cx.createGain(), g = cx.createGain(), f = cx.createBiquadFilter(), D = t.buf.duration; n.buffer = t.buf; n.loop = x.boucle && !x.film; if (!n.loop && pos >= D) return; pos = n.loop ? pos % D : pos; f.type = "lowpass"; f.frequency.value = 18000; g.gain.value = 0; n.connect(f); f.connect(g); g.connect(e); e.connect(M); const q = cx.currentTime; e.gain.setValueAtTime(0, q); e.gain.linearRampToValueAtTime(1, q + d); n.start(0, pos); t.s = { n, e, g, f, q, pos, D }; };
    const souffle = () => { if (!vent) { vent = cx.createBuffer(1, cx.sampleRate * 3, cx.sampleRate); const d = vent.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const n = cx.createBufferSource(), f = cx.createBiquadFilter(), g = cx.createGain(), q = cx.currentTime; n.buffer = vent; f.type = "bandpass"; f.Q.value = .7; f.frequency.setValueAtTime(700, q); f.frequency.exponentialRampToValueAtTime(7500, q + 1.3); g.gain.setValueAtTime(.0001, q); g.gain.exponentialRampToValueAtTime(.055, q + 1.3); g.gain.exponentialRampToValueAtTime(.0001, q + 2.8); n.connect(f); f.connect(g); g.connect(M); n.start(); n.stop(q + 2.9); };
    const taire = () => { if (!cx || !joue) return; joue = false; const n = cx.currentTime; M.gain.cancelScheduledValues(n); M.gain.setValueAtTime(M.gain.value, n); M.gain.linearRampToValueAtTime(0, n + .22); for (const k in T) arreter(T[k], .22); for (const k in niveaux) niveaux[k] = 0; };
    const pas1 = () => { if (!cx || !c.F || c.ferme) return; if (!on || !c.F.lecture || document.hidden) return taire(); if (cx.state !== "running") { cx.resume().catch(() => {}); } L = L || bornes(); const t = c.F.temps, n = cx.currentTime;
      if (!joue) { joue = true; M.gain.cancelScheduledValues(n); M.gain.setValueAtTime(M.gain.value, n); M.gain.linearRampToValueAtTime(VOL, n + .35); }
      const P = L.find(x => x.film), tp = P && T.projection, voix = tp && tp.buf && P ? lim((t - P.a + .7) / .7, 0, 1) * lim((P.b + .2 - t) / .7, 0, 1) : 0;
      for (const x of L) { const y = T[x.id]; if (t > x.a - 16 && t < x.b) charger(x); else if (y && y.buf && (t > x.b + 25 || t < x.a - 60)) { arreter(y); delete T[x.id]; continue; }
        if (t < x.a || t >= x.b) { if (y && y.s) arreter(y); niveaux[x.id] = 0; continue; } const z = T[x.id]; if (!z.buf) continue;
        const pos = x.de + t - x.a; if (z.s) { const D = z.s.D, ici = z.s.pos + n - z.s.q, ec = z.s.n.loop ? Math.abs(((ici - pos) % D + D * 1.5) % D - D / 2) : Math.abs(ici - pos); if (ec > .3) arreter(z, .25); } if (!z.s) lancer(x, z, pos, x.a === 0 && t < 1 ? .05 : .3); if (!z.s) continue;
        const e = lim((t - x.a) / x.fi, 0, 1), s = lim((x.b - t) / x.fo, 0, 1), g = Math.sin(e * Math.PI / 2) * Math.sin(s * Math.PI / 2) * x.m * (x.film ? 1 : Math.cos(voix * Math.PI / 2)); niveaux[x.id] = g; z.s.g.gain.setTargetAtTime(g, n, .05); z.s.f.frequency.setTargetAtTime(x.film ? 18000 : 18000 * Math.pow(.05, 1 - s) * Math.pow(.25, 1 - e), n, .06); }
      const k = L.findIndex((x, i) => i && !x.film && t >= x.a && t < x.a + .4 && !(voix > .5)); if (k > 0 && k !== der) { der = k; souffle(); } else if (k < 0) der = -1; };
    return { get on() { return on; }, get niveaux() { return niveaux; }, get etat() { return cx ? cx.state : ""; },
      // Dans le geste du joueur : le contexte sonore s'éveille, et tout le reste suit sans nouveau geste.
      armer() { if (!AC) return; try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* réglage absent */ } if (!cx) { try { cx = new AC(); } catch (e) { return; } M = cx.createGain(); M.gain.value = 0; M.connect(cx.destination); const b = cx.createBufferSource(); b.buffer = cx.createBuffer(1, 1, 22050); b.connect(cx.destination); b.start(); tim = setInterval(() => { try { pas1(); } catch (e) { /* le son ne doit jamais gêner le film */ } }, 80); } cx.resume().catch(() => {}); on = true; pas1(); },
      regler(v) { if (v) try { this.armer(); } catch (e) { on = false; } else { on = false; taire(); } }, suivre: pas1,
      fin() { clearInterval(tim); on = false; if (cx) { taire(); const x = cx; cx = null; setTimeout(() => x.close().catch(() => {}), 350); } } };
  }

  /* ---------- Le film à l'écran ---------- */
  function ouvrir(D, revoir) {
    if (C) return; css();
    const el = document.createElement("section"), avant = document.activeElement, pas = calme(); el.className = "clo"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Film de clôture de Noël en Pharmaco 2026");
    el.innerHTML = '<div class="clo-z"></div><div class="clo-c" hidden><button type="button" data-k="jouer"></button><button type="button" data-k="son"></button><div class="clo-f" role="group" aria-label="Plans du film"></div>' + (pas ? '<button type="button" class="p" data-k="suite">Suivant</button>' : "") + '<button type="button" class="p" data-k="passer">Passer</button></div>'
      + '<div class="clo-r"><i></i><i></i><div class="clo-b"><img src="' + BASE + 'img/logo-p.webp" alt=""><small>Les 25 portes sont closes</small><h2>Le film de Noël en Pharmaco</h2><p class="clo-m"></p><button type="button" class="go1" data-k="lancer" disabled>Chargement…</button><button type="button" class="go2" data-k="tard">' + (revoir ? "Fermer" : "Plus tard") + '</button></div></div><p class="sr" aria-live="polite"></p>';
    document.body.appendChild(el); HT.classList.add("clo-on", "pl-cer-on"); window.PharmacoJeuxSon = true; try { dispatchEvent(new Event("pm-jeux-son")); } catch (e) { /* rien */ }
    const c = C = { el, F: null, ferme: false, pas }, k = n => q('[data-k="' + n + '"]', el), barre = q(".clo-c", el), rid = q(".clo-r", el), msg = q(".clo-m", el), dit = q(".sr", el), zic = c.zic = musique(c);
    msg.textContent = pas ? "Votre appareil demande moins de mouvement : le film se feuillette plan par plan." : "Quelques minutes pour revivre décembre, avec votre meeple dans la distribution.";
    let rebours = 0, loin = 0, tic = 0, reste = 8;
    c.icones = () => { const j = c.F && c.F.lecture; k("jouer").innerHTML = j ? IC.pause : IC.lire; k("jouer").setAttribute("aria-label", j ? "Pause" : "Lecture"); k("jouer").hidden = pas; k("son").innerHTML = zic.on ? IC.son : IC.muet; k("son").setAttribute("aria-label", zic.on ? "Couper la musique" : "Mettre la musique"); k("son").setAttribute("aria-pressed", String(zic.on)); k("son").hidden = pas; };
    const fermer = () => { if (c.ferme) return; c.ferme = true; C = null; clearInterval(rebours); clearInterval(tic); clearTimeout(loin); zic.fin(); if (c.F) c.F.fin(); if (c.url) URL.revokeObjectURL(c.url); el.remove(); HT.classList.remove("clo-on", "pl-cer-on"); window.PharmacoJeuxSon = false; try { dispatchEvent(new Event("pm-jeux-son")); } catch (e) { /* rien */ } removeEventListener("keydown", touche, true); document.removeEventListener("visibilitychange", cache);
      if (document.fullscreenElement && c.fs) try { document.exitFullscreen().catch(() => {}); } catch (e) { /* rien */ } if (avant && avant.isConnected && avant.focus) try { avant.focus({ preventScroll: true }); } catch (e) { /* rien */ } affiche(); };
    c.fermer = fermer;
    // La cérémonie du film vaut la grande finale du palmarès : notée sur l'appareil, elle ne se rejoue pas d'office.
    const ceremonieVue = () => { if (essai || c.note) return; c.note = true; const p = cle("pm-prix"), v = (lire(p) || "").split(",").filter(Boolean); if (!v.includes("31")) garder(p, v.concat("31").join(",")); garder(cle("pm-ceremonie"), (D.groupe ? "g" : "p") + D.portes.filter(x => x.etat === "close").length + "j" + (D.jour || 0)); };
    const aller = n => { const L = c.F.chapitres; n = Math.max(0, Math.min(L.length - 1, n)); c.n = n; if (pas) { c.F.aller(L[n].t0 + Math.min(L[n].d - .6, L[n].id === "amorce" ? 4.2 : L[n].id === "arcade" ? 9.5 : L[n].id === "ouverture" ? 9 : L[n].id === "merci" ? 2 : L[n].d * .86)); k("suite").textContent = n === L.length - 1 ? "Terminer" : "Suivant"; } else { c.F.aller(L[n].t0 + .01); zic.suivre(); } jauge(); };
    const jauge = () => { const t = c.F.temps; c.F.chapitres.forEach((x, i) => { c.J[i].style.width = Math.max(0, Math.min(1, (t - x.t0) / x.d)) * 100 + "%"; }); };
    const reveil = () => { barre.classList.remove("loin"); clearTimeout(loin); loin = setTimeout(() => barre.classList.add("loin"), 2800); };
    const fin = () => { ceremonieVue(); zic.suivre(); rid.classList.remove("ouvre"); barre.hidden = true; q("small", rid).textContent = "Lot 2026 libéré"; q("h2", rid).textContent = "Fin"; msg.textContent = "Merci d'avoir joué. Le détail des classements reste au palmarès."; const b = k("lancer"); b.textContent = "Revoir le film"; const t = k("tard"); t.textContent = "Fermer"; if (!k("palm")) { const l = document.createElement("div"); l.className = "clo-l"; t.before(l); l.innerHTML = '<button type="button" class="go2" data-k="palm">Voir le palmarès</button>' + (arcade() ? '<button type="button" class="go2" data-k="salle">Entrer dans la salle d\'arcade</button>' : ""); l.append(t); } rid.classList.remove("parti"); rid.hidden = false; b.focus({ preventScroll: true }); };
    const partir = geste => { if (!c.F || c.ferme) return; clearInterval(rebours); if (!revoir) garder(cleVu(D), "1"); rid.classList.add("ouvre"); setTimeout(() => { if (rid.classList.contains("ouvre")) rid.hidden = true; }, pas ? 0 : 1600); barre.hidden = false;
      // Le film part d'abord ; le son et le plein écran, demandés dans le même geste, ne peuvent plus l'empêcher de partir.
      if (pas) aller(0); else { c.F.aller(0); c.F.lire(); }
      if (geste && !pas) { if (lire("pm-cloture-son") !== "0") try { zic.armer(); } catch (e) { c.sonKO = String(e && e.message || e); } if (!IPAD && el.requestFullscreen && !document.fullscreenElement) try { const p = el.requestFullscreen({ navigationUI: "hide" }); c.fs = true; if (p && p.catch) p.catch(() => { c.fs = false; }); } catch (e) { /* refusé : la page suffit */ } }
      c.icones(); reveil(); k(pas ? "suite" : "passer").focus({ preventScroll: true }); };
    const actions = { lancer: () => partir(true), tard: () => { if (!revoir && !c.note) garder(cleVu(D), "1"); fermer(); }, palm: () => { fermer(); location.hash = "#vote"; }, salle: () => { fermer(); location.hash = "#pharmacogames"; }, passer: fermer, jouer: () => { if (c.F.lecture) c.F.pause(); else c.F.lire(); zic.suivre(); c.icones(); }, son: () => { const v = !zic.on; garder("pm-cloture-son", v ? "1" : "0"); zic.regler(v); c.icones(); }, suite: () => (c.n >= c.F.chapitres.length - 1 ? fin() : aller(c.n + 1)) };
    el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b || b.disabled) return; if (b.dataset.n !== undefined) return aller(+b.dataset.n); const f = actions[b.dataset.k]; if (f) f(); });
    ["pointermove", "pointerdown", "focusin"].forEach(n => el.addEventListener(n, reveil, { passive: true }));
    const touche = e => { if (c.ferme) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return rid.hidden || rid.classList.contains("ouvre") ? fermer() : actions.tard(); }
      if (e.key === "Tab") { const B = [...el.querySelectorAll("button")].filter(b => !b.disabled && b.offsetParent !== null), i = B.indexOf(document.activeElement); if (!B.length) return; if (i < 0 || (e.shiftKey ? i === 0 : i === B.length - 1)) { e.preventDefault(); B[e.shiftKey ? B.length - 1 : 0].focus(); } return; }
      if (!c.F || !rid.hidden) return; if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); actions.jouer(); } const ch = c.F.chapitres, n = pas ? c.n : ch.findIndex(x => c.F.temps < x.t0 + x.d); if (e.key === "ArrowRight") { e.preventDefault(); aller(n + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); aller(n - 1); } };
    addEventListener("keydown", touche, true); const cache = () => zic.suivre(); document.addEventListener("visibilitychange", cache);
    k("tard").focus({ preventScroll: true }); c.icones();
    const bobine = filmEnquete().catch(() => null).then(u => u || new Promise(ok => setTimeout(ok, 1500)).then(filmEnquete)).then( // second essai : le film de la révélation compte
      u => { c.url = u; if (c.ferme && u) URL.revokeObjectURL(u); return u; }).catch(() => null);
    (async () => {
      await script("participants.js", () => Boolean(window.PharmacoParticipants)); await script("cloture-film.js", () => Boolean(window.PharmacoClotureFilm)); if (c.ferme) return;
      const W = window.PharmacoParticipants, M = window.PharmacoClotureFilm; try { W.maj(D.brigades); } catch (e) { /* noms provisoires */ }
      const F = await M.monter(q(".clo-z", el), { D: M.preparer(D, W), W, film: bobine, calme: pas, arcade: arcade(), auChapitre: x => { dit.textContent = x.nom; if (x.id === "podium") c.podium = true; if (x.id === "realisation" && c.podium) ceremonieVue(); }, aLaFin: fin }); if (c.ferme) return F.fin();
      c.F = F; const f = q(".clo-f", el); f.innerHTML = F.chapitres.map((x, i) => '<button type="button" data-n="' + i + '" style="--d:' + x.d + '" aria-label="Plan ' + (i + 1) + " : " + x.nom + '"><s><b></b></s></button>').join(""); c.J = [...f.querySelectorAll("b")];
      const min = Math.floor(F.duree / 60), s = Math.round(F.duree % 60); if (!pas) msg.textContent = min + " min " + String(s).padStart(2, "0") + " pour revivre décembre, avec votre meeple dans la distribution.";
      let t0 = -1, fige = 0; tic = setInterval(() => { if (c.ferme || !c.F) return; jauge(); // film lancé mais immobile quatre secondes : on le dit, avec la raison connue
        fige = c.F.lecture && !document.hidden && Math.abs(c.F.temps - t0) < .01 ? fige + 1 : 0; t0 = c.F.temps; const w = c.F.panne || (fige > 16 ? "l'image n'avance plus" : ""); if (w && !q(".clo-ko", el)) { const d = document.createElement("div"); d.className = "clo-ko"; d.setAttribute("role", "alert"); d.textContent = "Le film est bloqué : " + w + ". Fermez-le avec « Passer », puis relancez-le."; el.appendChild(d); } }, 250);
      const b = k("lancer"); b.disabled = false; b.textContent = pas ? "Feuilleter le film" : "Lancer le film"; b.focus({ preventScroll: true });
      if (!pas && !revoir) { const p = document.createElement("p"); p.style.fontSize = ".85rem"; b.after(p); const dire = () => { p.textContent = "Sans geste de votre part, départ sans le son dans " + reste + " s."; }; dire(); rebours = setInterval(() => { if (document.hidden) return; reste--; if (reste <= 0) { p.remove(); partir(false); } else dire(); }, 1000); el.addEventListener("click", () => p.remove(), { once: true }); }
    })().catch(() => { fermer(); }); // moteur absent ou refusé : la page reprend la main
  }

  /* ---------- Quand le lancer ---------- */
  let demande = false, dernier = "";
  async function tenter() {
    if (C || demande || !ouvert() || document.hidden || occupe() || !webgl()) return;
    const i = qui(), c = code(); if (!i || !i.pseudo || !i.avatar || !c) return;
    const sig = i.pseudo + "|" + c; if (dernier === sig) return; // une demande par joueur, par groupe et par chargement de page
    const g = (() => { try { return window.PharmacoGroupe && window.PharmacoGroupe.affiche(); } catch (e) { return ""; } })();
    if (!essai && lire(cle("pm-cloture") + "-p") && (lire(cle("pm-cloture") + "-g") || g !== "restreint")) { dernier = sig; return; }
    demande = true; const D = await donnees(); demande = false; if (!D) { if (Date.now() - OUVRE > 6e5) dernier = sig; return; } dernier = sig;
    if (!essai && lire(cleVu(D))) return; if (C || occupe()) { dernier = ""; return; } ouvrir(D, false);
  }
  // Affiche de l'accueil et du palmarès : revoir le film, ou se connecter pour le voir.
  function affiche() {
    if (!ouvert() || !webgl()) { document.querySelectorAll(".clo-une").forEach(x => x.remove()); return; } css();
    for (const [ou, place] of [["accueil", () => q(".hero .pensee")], ["palmares", () => q("#vote .vt-body")]]) {
      const p = place(); if (!p) continue; let b = q('.clo-une[data-ou="' + ou + '"]'); if (!b) { b = document.createElement("button"); b.type = "button"; b.className = "clo-une"; b.dataset.ou = ou; b.innerHTML = '<img src="' + BASE + 'img/logo-p.webp" alt=""><span><b>Le film de clôture</b><small></small></span><em></em>';
        b.onclick = async () => { const i = qui(); if (!i || !i.avatar) { location.hash = "#pharmacomeeple"; return; } b.disabled = true; const D = await donnees(); b.disabled = false; if (D) ouvrir(D, true); else q("small", b).textContent = "Le classement n'est pas encore libéré, ou le serveur ne répond pas."; }; if (ou === "accueil") p.after(b); else p.before(b); }
      const i = qui(), ok = Boolean(i && i.avatar); q("small", b).textContent = ok ? "Décembre en 3D, et votre place dans le classement." : "Connectez-vous : votre meeple y tient un rôle."; q("em", b).textContent = ok ? "Voir" : "Connexion"; }
  }
  const tour = () => { affiche(); tenter(); };
  const debut = () => { if (!essai && Date.now() >= FERME) return; tour(); ["pharmaco-joueur", "pharmaco-groupe", "hashchange"].forEach(e => addEventListener(e, () => [400, 1600, 4000].forEach(d => setTimeout(tour, d)))); document.addEventListener("visibilitychange", () => { if (!document.hidden) tour(); }); setInterval(tour, 15000); };
  if (document.readyState === "complete") debut(); else addEventListener("load", debut);
  window.PharmacoCloture = { ouvrir, tenter, get film() { return C && C.F; }, get son() { return C && C.zic; } }; // pour le banc et la maquette
})();
