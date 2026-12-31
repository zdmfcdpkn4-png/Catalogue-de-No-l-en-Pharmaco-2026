# Planches sonores de sept bornes, tirées de six enregistrements choisis par le pharmacien (Pixabay, choix confirmé le 31 décembre 2026).
# Licence lue le 31 décembre 2026 sur chaque page : « Free for use under the Pixabay Content License » (https://pixabay.com/service/license-summary/) : usage et adaptation libres,
# pas de rediffusion en l'état. Les fichiers d'origine ne sont donc JAMAIS déposés ici : seuls le sont des extraits découpés, filtrés, transposés ou superposés, que le jeu mêle encore à sa synthèse.
#   tennis.wav   Tennis Ball Hit, DRAGON-STUDIO         https://pixabay.com/sound-effects/films-et-effets-sp%C3%A9ciaux-tennis-ball-hit-386155/
#   glace.wav    Ice Skating on Frozen Lake Loop, Vadim_Makes_Sound (« AI generated »)   https://pixabay.com/sound-effects/film-special-effects-ice-skating-on-frozen-lake-loop-632005/
#   voile.wav    sailing, dammafra                      https://pixabay.com/sound-effects/nature-sailing-435998/
#   course.wav   Running, soumages (« AI generated »)   https://pixabay.com/sound-effects/film-special-effects-running-363346/
#   vagues.wav   Waves, Atlantic Ocean surf (PEI, 2011), TRP via freesound_community   https://pixabay.com/sound-effects/nature-waves-atlantic-ocean-surf-crashes-close-up-beach-pei-2011-52031/
#   sifflet.wav  Referee whistle, framptones            https://pixabay.com/sound-effects/film-special-effects-referee-whistle-coach-whistle-sports-whistle-291816/
# Usage : python3 planches-pixabay.py <dossier des six .wav, stéréo 44,1 kHz> <dossier de sortie> ; écrit les .mp3 et carte.json (découpes à reporter dans arcade/sons.js, champ reel).
import sys, json, wave, subprocess, numpy as np
from fractions import Fraction
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly
R = 44100; SRC, OUT = sys.argv[1], sys.argv[2]; hasard = np.random.default_rng(3)
def lire(f):
    w = wave.open(f'{SRC}/{f}.wav'); return np.frombuffer(w.readframes(-1), np.int16).reshape(-1, w.getnchannels()) / 32768
def coupe(x, f, genre, n=2): return sosfiltfilt(butter(n, f, genre, fs=R, output='sos'), x)
def haut(y, k): q = Fraction(1 / k).limit_denominator(200); return resample_poly(y, q.numerator, q.denominator)  # transposition
def bords(y, a, b):
    y = y.copy(); n, m = max(1, int(a * R)), max(1, int(b * R)); y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; return y
def cale(y, c=.8): return y * c / abs(y).max()
def eff(x, s): n = int(s * R); c = np.cumsum(np.concatenate([np.zeros(n // 2 + 1), x * x, np.zeros(n - n // 2)])); return np.sqrt(np.maximum(1e-12, (c[n:] - c[:-n])[:len(x)] / n))
def fond(x, n):  # deux passages éloignés superposés, puis la houle trop forte retenue : l'oreille ne repère plus la boucle
    e = eff(x, .5)[::R // 2]; k = max(1, int(n * 2)); o = sorted(range(0, len(e) - k - 1), key=lambda i: np.std(np.log(e[i:i + k]))); a = o[0]; b = next(i for i in o if abs(i - a) > 2 * k)
    L = int(n * R); y = x[a * R // 2:][:L] + .7 * x[b * R // 2:][:L]; v = eff(y, 1); return y / np.maximum(v, .6 * v.mean())
P = {}
# --- Tennis : une seule frappe enregistrée, transposée, raccourcie, alourdie d'un grave, pour six gestes
x = lire('tennis').mean(1); f = bords(x[int(.0475 * R):][:int(.36 * R)], .001, .09); t = lambda y: np.arange(len(y)) / R
grave = lambda y, v: y + v * abs(y).max() * np.sin(2 * np.pi * 165 * t(y)) * np.exp(-t(y) / .022) * np.minimum(1, t(y) / .002)
doux = lambda y, c: sosfilt(butter(1, c, 'low', fs=R, output='sos'), y); court = lambda y, ms: y * np.exp(-np.maximum(0, t(y) - .012) / (ms / 1000)); gras = lambda y, g: np.tanh(g * y / abs(y).max()); fin = lambda y, d: bords(y[:int(d * R)], .001, .06)
v = lambda k: haut(f, k * (1 + hasard.uniform(-.02, .02)))
P['tennis'] = {'spatule': [fin(grave(v(k), .25), .26) for k in (.97, 1, 1.03)], 'smash': [fin(grave(gras(v(k), 1.6), .45), .3) for k in (1.04, 1.08)], 'engage': [fin(grave(gras(v(k), 1.4), .4), .28) for k in (1.01, 1.05)],
    'touche': [fin(court(doux(v(k), 2200), 45), .13) for k in (.88, .92)], 'renvoi': [fin(doux(v(k), 1800), .22) for k in (.93, .97)], 'renvoiFort': [fin(doux(gras(v(.99), 1.3), 2600), .26)]}
# --- Patinage : un seul canal (la somme des deux s'annule en partie), les neuf glisses les plus nettes
x = coupe(lire('glace')[:, 0], 250, 'high', 4); e = eff(x, .02); u = e.copy(); C = []
u[:int(1.4 * R)] = u[int(8.4 * R):] = 0
for _ in range(9): k = int(u.argmax()); C.append(k); u[max(0, k - R // 3):k + R // 3] = 0
C.sort(); glisse = lambda c, a, b: (lambda y: np.tanh(y / np.sqrt((y ** 2).mean()) / 4))(bords(x[c - int(a * R):c + int(b * R)], a * .9, b * .75))
P['patinage'] = {'lame': [glisse(c, .06, .24) for c in C[:5]], 'grande': [glisse(c, .12, .4) for c in C[5:8]]}
# --- Voile : la coque et le gréement, en fond continu
P['voile'] = {'lieu': [fond(coupe(lire('voile').mean(1), 90, 'high'), 6.4)]}
# --- Athlétisme : dix foulées, éclaircies pour la piste
x = lire('course').mean(1); x = coupe(x + 1.6 * sosfilt(butter(1, 900, 'high', fs=R, output='sos'), x), 110, 'high'); F = []
for c in (.30, .61, .89, 1.19, 1.44, 1.72, 1.96, 2.24, 2.51, 2.77):
    y = bords(x[int((c - .05) * R):int((c + .13) * R)], .012, .07); o = max(0, int(np.argmax(abs(y) > .25 * abs(y).max())) - int(.006 * R)); F.append(np.tanh(1.5 * cale(bords(y[o:], .002, .03), 1)))
P['athletisme'] = {'pointe': F}
# --- Surf : trois déferlantes, une chute, une vague géante qui arrive, et le large en fond
x = coupe(lire('vagues').mean(1), 110, 'high'); d = 20 * np.log10(eff(x, .05))
def vague(a, b, av, dur, fin):
    i, j, h = int(a * R), int(b * R), int(.15 * R); c = i + int((d[i + h:j] - d[i:j - h]).argmax()) + int(.075 * R); return bords(x[c - int(av * R):][:int(dur * R)], av, fin)
P['surf'] = {'lieu': [fond(x[95 * R:175 * R], 5.6)], 'gerbe': [vague(44, 46, .03, .75, .5), vague(6.8, 8.2, .05, 1.1, .8), vague(28.8, 31, .1, 1.2, .9)], 'plouf': [cale(haut(vague(48.8, 51.5, .04, .72, .5), .8)) + .5 * cale(vague(44, 46, .03, .9, .7))], 'gronde': [vague(48.8, 51.5, .7, 1.9, .9)]}
# --- Sifflet : un coup bref, un coup long ; penalty, puis hockey (fin de jeu : bref puis long)
x = lire('sifflet').mean(1); s = lambda a, b, f: coupe(bords(x[int(a * R):int(b * R)], .003, f), 900, 'high')
bref, long = s(3.47, 3.77, .06), s(.75, 1.4, .2); blanc = np.zeros(int(.05 * R))
P['penalty'] = {'sifflet': [s(3.47, 3.9, .12)]}; P['hockey'] = {'sifflet': [bref], 'fini': [np.concatenate([cale(s(3.47, 3.65, .05)), blanc, cale(long)])]}
carte = {}
for g, sons in P.items():
    pos, m = .1, []; carte[g] = {}
    for nom, L in sons.items():
        for y in L: y = cale(y, .5 if nom == 'lieu' else .8); m.append((pos, y)); carte[g].setdefault(nom, []).append([round(pos, 2), round(len(y) / R, 2)]); pos = round(pos + len(y) / R + .12, 2)
    z = np.zeros(int((pos + .1) * R))
    for p, y in m: i = int(round(p * R)); z[i:i + len(y)] += y
    w = wave.open(f'{OUT}/{g}.wav', 'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(z, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{OUT}/{g}.wav', '-map_metadata', '-1', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '80k', f'{OUT}/{g}.mp3'], check=True); print(g, round(len(z) / R, 1), 's', {k: len(v) for k, v in sons.items()})
json.dump(carte, open(f'{OUT}/carte.json', 'w')); print(json.dumps(carte))
