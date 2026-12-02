"""Score + foley + MiniMax voice -> out/mix.wav (48 kHz stereo). Loudness is set to -14 LUFS by mux.sh.
Everything is synthesised here (no sample packs): kick/hats/bass/marimba/vibes/glock/brass/timpani/cymbals/strings.
Reads ../timeline.json (voice starts, chapters, caps, hits) and audio/vo/*.mp3."""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf, soxr

H = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(H)
LIB = os.environ.get('LIB', os.path.expanduser('~/lemo-opuscar'))
sys.path.insert(0, LIB); sys.path.insert(0, os.path.join(LIB, 'core', 'audio'))
import sfx
from sfx import SR, t_, bp, lp, hp, noise, norm, compress, limit

TL = json.load(open(os.path.join(D, 'timeline.json')))
DUR = TL['dur']; N = int(DUR * SR); S16 = .125
rng = np.random.default_rng(7)
CH = TL['chapters']; CAPS = TL['caps']; HITS = TL['hits']

def buf(): return np.zeros((N, 2), np.float32)
def put(b, x, at, g=1.0, pan=0.0):
    i = int(round(at * SR)); x = np.asarray(x, np.float32)
    if i < 0: x = x[-i:]; i = 0
    if i >= N or len(x) == 0: return
    if x.ndim == 2:
        x = x[:max(0, N - i)]; b[i:i + len(x)] += x * g; return
    x = x[:max(0, N - i)]
    l, r = np.sqrt(.5 * (1 - pan)), np.sqrt(.5 * (1 + pan))
    b[i:i + len(x), 0] += x * g * l * 1.414
    b[i:i + len(x), 1] += x * g * r * 1.414

# ---------------- synth voices ----------------
def kick(v=1.0):
    d = .38; tt = t_(d); f = 128 * np.exp(-tt / .045) + 47
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / .12) + .3 * noise(d) * np.exp(-tt / .012)
    return norm(x) * v

def hat(v=1.0, d=.05):
    tt = t_(d); x = hp(noise(d), 6500) * np.exp(-tt / .012)
    return norm(x) * v

def snare(v=1.0):
    d = .22; tt = t_(d)
    x = .6 * bp(noise(d), 1800, 7200) * np.exp(-tt / .07) + .5 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / .05)
    return norm(x) * v

def bass(m, d, v=1.0):
    tt = t_(d); f = 440 * 2 ** ((m - 69) / 12)
    x = (np.sin(2 * np.pi * f * tt) + .3 * np.sin(4 * np.pi * f * tt) + .12 * np.sin(6 * np.pi * f * tt))
    return norm(x * np.exp(-tt / (d * .5)) * np.minimum(1, tt / .006)) * v

def marimba(m, v=1.0):
    d = .45; tt = t_(d); f = 440 * 2 ** ((m - 69) / 12)
    x = np.sin(2 * np.pi * f * tt) * np.exp(-tt / .16) + .35 * np.sin(2 * np.pi * f * 3.94 * tt) * np.exp(-tt / .05)
    return norm(x) * v

def vibes(m, d, v=1.0):
    tt = t_(d); f = 440 * 2 ** ((m - 69) / 12)
    trem = .85 + .15 * np.sin(2 * np.pi * 4.4 * tt)
    x = (np.sin(2 * np.pi * f * tt) + .2 * np.sin(2 * np.pi * f * 4 * tt) * np.exp(-tt / .2)) * trem
    return norm(x * np.exp(-tt / (d * .55))) * v

def glock(m, v=1.0):
    d = .9; tt = t_(d); f = 440 * 2 ** ((m - 69) / 12)
    x = np.sin(2 * np.pi * f * tt) * np.exp(-tt / .3) + .28 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt / .09)
    return norm(x) * v

def brass(m, d, v=1.0):
    tt = t_(d); f = 440 * 2 ** ((m - 69) / 12)
    x = np.zeros_like(tt)
    for k in range(1, 9): x += np.sin(2 * np.pi * f * k * tt) / k ** 1.15
    x = lp(x, 2600) * np.minimum(1, tt / .03) * np.minimum(1, (d - tt) / .12)
    return norm(x) * v

def timp(m, d, v=1.0):
    tt = t_(d); f = 440 * 2 ** ((m - 69) / 12)
    x = np.sin(2 * np.pi * f * tt) * np.exp(-tt / .45) + .3 * noise(d) * np.exp(-tt / .05)
    return norm(lp(x, 400)) * v

def cymbal(d, v=1.0):
    tt = t_(d); x = hp(noise(d), 4200) * np.exp(-tt / (d * .35))
    return norm(x) * v

def strings(m, d, v=1.0):
    tt = t_(d); f = 440 * 2 ** ((m - 69) / 12); x = np.zeros_like(tt)
    for det in (-.004, 0, .004): x += np.sin(2 * np.pi * f * (1 + det) * tt) + .4 * np.sin(4 * np.pi * f * (1 + det) * tt)
    x = lp(x, 2200) * np.minimum(1, tt / .25) * np.minimum(1, np.maximum(0, (d - tt)) / .3)
    return norm(x) * v

# ---------------- score ----------------
E = []          # (time, name, args, gain, pan)
def n(t, name, *args, g=1.0, pan=0.0): E.append((t, name, args, g, pan))

NOTE = {'A': 57, 'C': 48, 'D': 50, 'F': 53, 'G': 55, 'E': 52, 'Bb': 58}
CHORDS = []
PROG = ['C', 'Am', 'F', 'G']
for i, c in enumerate(CH):
    k = c.get('kind')
    root = 'Dm' if k == 'split' else ('A' if k == 'verdict' else PROG[i % 4])
    CHORDS.append((c['a'], c['b'], root))
def chord_at(t):
    for a, b, r in CHORDS:
        if a <= t < b: return r
    return 'Am'

ROOTS = {'C': 36, 'Am': 33, 'F': 29, 'G': 31, 'Dm': 38, 'A': 33}
TONES = {'C': (60, 64, 67), 'Am': (57, 60, 64), 'F': (53, 57, 60), 'G': (55, 59, 62), 'Dm': (50, 53, 57), 'A': (57, 61, 64)}
SIL = [tuple(x) for x in TL.get('silences', [[HITS['verdict'] - .55, HITS['verdict']]])]
def silent(t): return any(a <= t < b for a, b in SIL)
def section(t):
    for c in CH:
        if c['a'] <= t < c['b']:
            return c.get('kind', 'card')
    return 'card'
t = 0.0
while t < DUR - 1e-6:
    if not silent(t):
        sec = section(t); beat = int(round(t / .5)); sub = int(round(t / S16)) % 4
        ch = chord_at(t)
        tones = TONES.get(ch, (57, 60, 64)); root = ROOTS.get(ch, 33)
        if sec in ('intro', 'card', 'bars', 'delta', 'doc', 'grid', 'cost', 'quote', 'quick'):
            if sub == 0: n(t, 'kick', g=.9 if beat % 2 == 0 else .7)
            if sub == 0 and beat % 4 == 2: n(t, 'snare', g=.55)
            if sub == 2: n(t, 'hat', g=.4, pan=.2)
            if sub in (0, 2): n(t, 'bass', root, .22, g=.8)
            if sub == 0 and t > 1: n(t, 'marimba', tones[sub % 3] + 12, g=.32, pan=.3)
            if sub == 2 and beat % 4 in (0, 2): n(t, 'vibes', tones[0] + 7, .35, g=.28, pan=-.3)
        elif sec == 'split':
            if sub == 0 and beat % 4 == 0: n(t, 'kick', g=.85)
            if sub == 0 and beat % 4 == 2: n(t, 'snare', g=.6)
            if sub == 0: n(t, 'strings', ROOTS['Dm'] + 12, .9, g=.5, pan=-.2)
            if sub == 0: n(t, 'bass', ROOTS['Dm'], .5, g=.7)
        elif sec == 'verdict':
            if sub == 0 and beat % 4 == 0: n(t, 'kick', g=.75)
            if sub in (0, 2): n(t, 'bass', ROOTS['A'], .22, g=.7)
            if sub == 0: n(t, 'vibes', TONES['A'][0] + 7, .5, g=.25, pan=-.2)
    t = round(t + S16, 6)

# structural hits
def brass_chord(at, ms, v=.85):
    for m in ms: n(at, 'brass', m, .35, g=v, pan=.15)
n(HITS['hook'], 'timp', 45, 1.5, g=.95)
n(HITS['hook'], 'cymbal', 1.2, g=.5, pan=.3)
n(HITS['hook'], 'brass', 57, .5, g=.75); n(HITS['hook'], 'brass', 64, .5, g=.6)
n(HITS['sting'], 'timp', 41, 1.4, g=.9); n(HITS['sting'], 'cymbal', 1.0, g=.55, pan=-.3)
brass_chord(HITS['sting'], (60, 64, 67), .8)
for i, c in enumerate(CH):
    if c['kind'] in ('bars', 'card', 'split', 'grid'):
        n(c['a'] + .2, 'timp', 43, .9, g=.5)
        n(c['a'] + .2, 'glock', 84, g=.3, pan=.3)
# the threat (07) lands on a low hit; the quick block (12) gets a full stab
for c in CH:
    if c.get('kind') == 'split':
        brass_chord(c['a'] + .1, (50, 53, 57), .95); n(c['a'] + .1, 'timp', 38, 1.6, g=1.0)
    if c.get('kind') == 'quick':
        brass_chord(c['a'] + .1, (57, 60, 64), .8); n(c['a'] + .1, 'cymbal', .9, g=.5)
# verdict: A major, bells, held
brass_chord(HITS['verdict'], (57, 61, 64), 1.0); brass_chord(HITS['verdict'], (45, 52), .9)
n(HITS['verdict'], 'timp', 45, 2.0, g=1.0)
n(HITS['verdict'], 'glock', 81, g=.45, pan=.3); n(HITS['verdict'] + .8, 'glock', 88, g=.4, pan=.2)
n(HITS['verdict'], 'strings', 45, 4.2, g=.4)
for i, m in enumerate((81, 85, 88, 93)): n(HITS['verdict'] + 1.0 + i * .5, 'glock', m, g=.3, pan=.3)

mus = buf()
for at, name, args, g, pan in E:
    if at >= DUR: continue
    x = {'kick': kick, 'hat': hat, 'snare': snare, 'bass': bass, 'marimba': marimba, 'vibes': vibes,
         'glock': glock, 'brass': brass, 'timp': timp, 'cymbal': cymbal, 'strings': strings}[name](*args)
    put(mus, x, at, g, pan)
mus = np.stack([lp(mus[:, 0], 12000), lp(mus[:, 1], 12000)], 1).astype(np.float32)
# hard stops at the silences, fade at the end
for a, b in SIL:
    i0, i1 = int(a * SR), int(b * SR); g = np.ones(N, np.float32); g[i0:i1] = 0
    ramp = int(.012 * SR); g[i0:i0 + ramp] = np.linspace(1, 0, ramp)
    sw0 = int((b - .3) * SR); g[sw0:i1] = np.linspace(0, 1, i1 - sw0) ** 2
    mus *= g[:, None]
f0 = int((DUR - 2.0) * SR); fade = np.ones(N, np.float32); fade[f0:] = np.linspace(1, 0, N - f0) ** 1.4
mus *= fade[:, None]

# ---------------- voice ----------------
vo = buf()
for pid, st in TL['vo'].items():
    mp3 = os.path.join(H, 'vo', pid + '.mp3')
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp:
        wav = tmp.name
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-ar', str(SR), '-ac', '1', wav], check=True)
    x, sr = sf.read(wav, dtype='float32'); os.unlink(wav)
    x = hp(x, 85); x = compress(x, thr=.18, ratio=3.0)
    x = x / (np.sqrt(np.mean(x[np.abs(x) > .01] ** 2)) + 1e-9) * .11
    put(vo, x, st, 1.0, 0)

# ---------------- foley ----------------
fx = buf()
def squeak(d):
    tt = t_(d); x = bp(noise(d), 1800, 5200) * (.6 + .4 * np.sin(2 * np.pi * 9 * tt)) * np.minimum(1, tt / .02) * np.minimum(1, (d - tt) / .03 + .01)
    return norm(x) * .45
for c in CAPS:
    for i, _ in enumerate(c['zh'].split('|')):
        put(fx, sfx.click(.8, .7) * .3, c['t0'] + .04 + i * .12, .45)
        put(fx, sfx.thump(.55, 90), c['t0'] + .04 + i * .12, .3)
for i, c in enumerate(CH[1:], start=1):
    put(fx, sfx.whoosh(.3), c['a'] - .22, .38)
for c in CH:
    if c.get('kind') in ('card', 'bars', 'split', 'grid', 'cost', 'quick'):
        for j, cp in enumerate([x for x in CAPS if c['a'] <= x['t0'] < c['b']][1:5]):
            put(fx, sfx.pop(.6), cp['t0'], .3, -.3 + j * .15)
    if c.get('kind') == 'doc':
        put(fx, squeak(.4), c['a'] + 1.0, .5)
        put(fx, squeak(.5), c['a'] + 3.2, .45)
put(fx, sfx.thump(1.0, 60), HITS['verdict'], .6)
put(fx, sfx.thump(.8, 70), HITS['hook'], .7)

# ---------------- mix ----------------
env = np.abs(vo[:, 0]); k = int(.08 * SR); env = np.convolve(env, np.ones(k) / k, 'same')
duck = 1 - .68 * np.clip(env / .03, 0, 1)
vk = np.clip(env / .03, 0, 1)[:, None]
mus = mus - np.stack([bp(mus[:, c], 1200, 5000) for c in (0, 1)], 1) * .55 * vk
fxduck = 1 - .55 * np.clip(env / .03, 0, 1)
mus *= .045 / (np.sqrt(np.mean(mus ** 2)) + 1e-9)
mix = mus * duck[:, None] + fx * fxduck[:, None] * .55 + vo
mix = np.stack([limit(mix[:, c], .95) for c in (0, 1)], 1)
os.makedirs(os.path.join(D, 'out'), exist_ok=True)
sf.write(os.path.join(D, 'out', 'mix.wav'), mix.astype(np.float32), SR)
print('mix', DUR, 's peak', float(np.abs(mix).max()), 'events', len(E))
