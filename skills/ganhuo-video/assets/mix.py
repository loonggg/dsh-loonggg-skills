"""mix.py — voice + score + foley, on the same clock as the picture.

Reads timeline.json and events.json (both built from the film's own timings) and writes out/mix.wav.
Everything is synthesised here: no sample libraries.

Two rules decide the sound, and both come from the user's notes:

  1. There is NO music by default. The film is voice + the sounds of what happens on screen: a low
     swell at each cut between worlds, and the foley of whatever moves. Set `"bgm": true` in
     film.json only when the user asks for a score; then MUSIC_DB sets its level under the voice.
  2. Nothing bright. A one-pole filter only rolls off 6 dB/oct, so white noise keeps its hiss above
     the cutoff and reads as sharp. Every noise source here goes through `lp2` (12 dB/oct), and the
     transition sound is a falling sine, not a noise sweep.

Directions to edit per film: MUSIC (one bed per world) and SFX (delete the ones the film does not use).
Leave the levels, the duck and the limiter alone unless the user asks.
"""
import json, os, subprocess, sys
import numpy as np
import soundfile as sf

D = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(D) if os.path.basename(D) == 'audio' else D
SR = 44100
TL = json.load(open(os.path.join(PROJ, 'timeline.json'), encoding='utf-8'))
EV = json.load(open(os.path.join(PROJ, 'events.json'), encoding='utf-8'))
FILM = json.load(open(os.path.join(PROJ, 'film.json'), encoding='utf-8'))
DUR = TL['dur']
N = int((DUR + 2.0) * SR)
rng = np.random.default_rng(7)
A = lambda ch, n: TL['anchors'].get(ch, {}).get(n)
C = {c['id']: c for c in TL['chapters']}

# ————— levels: the only numbers to trust in this file —————
VOICE_DB = -24.0          # the narration's target RMS over the frames where it speaks
BGM = bool(FILM.get('bgm', False))   # no score unless the film asks for one
MUSIC_DB = -18.0          # score as HEARD under the narration (only used when BGM is on)
FOLEY_DB = -10.0          # foley as heard under the narration
DUCK = 0.74               # how much the score gives way while the voice speaks
TP = 0.72                 # peak normalisation before mux.sh's loudnorm (leaves it headroom)


# ————————————————————— helpers —————————————————————
def env(n, a=0.01, d=0.1, s=0.0, r=0.2, sr=SR):
    na, nd, nr = int(a * sr), int(d * sr), int(r * sr)
    ns = max(0, n - na - nd - nr)
    e = np.concatenate([np.linspace(0, 1, max(1, na)) ** .7, np.linspace(1, s, max(1, nd)),
                        np.full(ns, s), np.linspace(s, 0, max(1, nr)) ** 1.2])
    return e[:n] if len(e) >= n else np.pad(e, (0, n - len(e)))


def sh(x, a=.01, d=.1, s=0.0, r=.2):
    e = env(len(x), a, d, s, r)
    if len(e) < len(x):
        e = np.pad(e, (0, len(x) - len(e)))
    return x * e[:len(x)]


def place(buf, x, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i < 0:
        x = x[-i:]; i = 0
    j = min(len(buf), i + len(x))
    if j <= i:
        return
    seg = x[:j - i] * gain
    l = np.sqrt((1 - pan) / 2) * 1.414
    r = np.sqrt((1 + pan) / 2) * 1.414
    buf[i:j, 0] += seg * l
    buf[i:j, 1] += seg * r


def osc(freq, dur, kind='sine', harm=(), vib=0.0, vibf=5.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.full(n, float(freq))
    if vib:
        f = f * (1 + vib * np.sin(2 * np.pi * vibf * t) * np.clip(t / .15, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    if kind == 'sine':
        x = np.sin(ph)
        for k, a in harm:
            x += a * np.sin(ph * k)
        return x / (1 + sum(a for _, a in harm))
    if kind == 'tri':
        return (2 * np.abs(2 * (ph / (2 * np.pi) % 1.0) - 1) - 1) * .7
    if kind == 'square':
        return np.sign(np.sin(ph)) * .5
    return np.sin(ph)


def lp(x, cut=3000):
    a = np.exp(-2 * np.pi * cut / SR)
    y = np.zeros_like(x); prev = 0.0
    for i in range(len(x)):
        prev = (1 - a) * x[i] + a * prev
        y[i] = prev
    return y


def lp2(x, cut=600):
    """two cascaded one-poles: ~12 dB/oct, so noise loses its hiss"""
    return lp(lp(x, cut), cut)


def rev(x, amt=0.3, decay=.45):
    n = int(.5 * SR)
    ir = np.exp(-np.arange(n) / (decay * SR)) * rng.standard_normal(n) * .25
    return x * (1 - amt) + np.convolve(x, ir)[:len(x)] * amt * 2


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# ————————————————————— voice —————————————————————
voice = np.zeros((N, 2))
for ch in TL['chapters']:
    mp3 = os.path.join(PROJ, 'audio', 'vo', ch['id'] + '.mp3')
    if not os.path.exists(mp3):
        sys.exit('missing ' + mp3)
    wav = os.path.join(PROJ, 'out', 'vo_' + ch['id'] + '.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp3, '-ac', '1', '-ar', str(SR), wav], check=True)
    x, _ = sf.read(wav, dtype='float64')
    rms = np.sqrt(np.mean(x ** 2)) + 1e-9
    x = np.tanh(x / (rms * 2.2)) * rms * 2.2          # tame peaks, keep the body
    place(voice, x, ch['t0'], 1.0, 0)

# ————————————————————— score (opt-in) —————————————————————
music = np.zeros((N, 2))

# one bed per world: [root midi, beat, chord A, chord B]. Slow chords + one low pulse, no drums.
MUSIC = FILM.get('music') or {
    'main': {'root': 45, 'beat': 1.0, 'chords': [[0, 7, 12, 19], [0, 5, 9, 16]]},
}


def bed(t0, t1, world):
    m = MUSIC.get(world) or MUSIC.get('main') or next(iter(MUSIC.values()))
    root, beat, ch2 = m['root'], m['beat'], m['chords']
    bar = beat * 4
    nbar = int((t1 - t0) / bar) + 1
    for b in range(nbar):
        tb = t0 + b * bar
        for k, iv in enumerate(ch2[b % 2]):
            x = sh(osc(midi(root + 12 + iv), bar * 1.08, 'sine', [(2, .055), (3, .02)],
                       vib=.0018, vibf=3.1), 0.95, .7, .55, 1.3)
            place(music, rev(x, .34), tb, .020, (k - 1.5) * .28)
        if b % 2 == 0:
            place(music, sh(osc(midi(root - 12), bar * .5, 'sine', [(2, .18)]), .05, .45, .2, .6), tb, .045)
    for k, iv in enumerate([0, 7, 12]):                  # a soft motif as the world arrives
        x = sh(osc(midi(root + 24 + iv), 1.6, 'sine', [(2, .18), (4, .05)]), .01, .25, .0, 1.2)
        place(music, rev(x, .4), t0 + .1 + k * .42, .026, (k - 1) * .3)


if BGM:
    prev_w, start = None, TL['chapters'][0]['t0']
    for ch in TL['chapters']:
        if ch['world'] != prev_w:
            if prev_w:
                bed(start, ch['t0'] - .05, prev_w)
            prev_w, start = ch['world'], ch['t0']
    bed(start, TL['chapters'][-1]['t1'] + .4, prev_w)

# ————————————————————— foley —————————————————————
def soft_tap(dur=.05):
    return lp2(rng.standard_normal(int(dur * SR)), 900) * np.exp(-np.arange(int(dur * SR)) / SR * 45)


def soft_bell(f=760, dur=1.1):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + .22 * np.sin(2 * np.pi * f * 2 * t)
    return lp2(x, 1800) * np.exp(-t * 3.4)


def soft_whoosh(dur=.7):
    """a low swell: a falling sine for the body, a little dark air underneath. No noise sweep."""
    n = int(dur * SR)
    f = np.linspace(155, 58, n)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * .75
    air = lp2(rng.standard_normal(n), 320) * .28
    e = np.sin(np.pi * np.arange(n) / n) ** 1.7
    return lp2((body + air) * e, 700) * .55


def soft_thump(dur=.32, f=64):
    n = int(dur * SR); t = np.arange(n) / SR
    return lp2(np.sin(2 * np.pi * f * t * np.exp(-t * 3)) * np.exp(-t * 8), 600)


def soft_paper(dur=.22):
    return lp2(rng.standard_normal(int(dur * SR)), 1200) * np.exp(-np.arange(int(dur * SR)) / SR * 22)


SFX = {
    'pop': lambda: soft_thump(.3, 90) * .8, 'plate': lambda: soft_thump(.26, 88) * .8,
    'ding': lambda: soft_bell(760), 'click': lambda: soft_tap(.05) * .8,
    'tick': lambda: soft_tap(.04) * .5, 'slide': lambda: soft_whoosh(.4) * .38,
    'scrape': lambda: soft_paper(.35) * .7, 'clatter': lambda: soft_paper(.3) * .8,
    'paper': lambda: soft_paper(.25), 'thud': lambda: soft_thump(.34, 58),
    'chomp': lambda: soft_thump(.2, 90) * .7, 'boing': lambda: soft_bell(430, .5) * .5,
    'ice': lambda: soft_paper(.5) * .5, 'switch': lambda: soft_tap(.05) * .6,
    'spin': lambda: soft_whoosh(.55) * .34, 'flip': lambda: soft_paper(.3),
    'portalOpen': lambda: soft_whoosh(.9) * .5, 'portalWhoosh': lambda: soft_whoosh(.6) * .42,
    'whooshBig': lambda: soft_whoosh(1.1) * .55, 'launch': lambda: soft_whoosh(1.0) * .5,
    'clang': lambda: soft_thump(.3, 120) * .5, 'slam': lambda: soft_thump(.5, 48),
    'stamp': lambda: soft_thump(.24, 72) * .8, 'cart': lambda: soft_paper(.4) * .4,
    'gulp': lambda: soft_thump(.18, 130) * .5, 'squeak': lambda: soft_bell(900, .3) * .3,
}

foley = np.zeros((N, 2))
for e in (EV.get('ev') if isinstance(EV, dict) else EV):
    typ, t = e.get('type'), e.get('t', 0)
    if typ in ('vo', 'cue'):
        continue
    if typ == 'amb':                                     # room tone, never a mains hum
        w, d = e.get('w'), e.get('d', 0)
        n = int(d * SR)
        if w in ('w2', 'w5'):
            place(foley, lp2(rng.standard_normal(n), 260) * env(n, .8, .3, .6, .8), t, .010, 0)
        continue
    f = SFX.get(typ)
    if f:
        place(foley, f(), t, .15 * e.get('v', 1.0), e.get('pan', 0))

# ————————————————————— the two cold silences —————————————————————
for sil in FILM.get('silences', []):
    at = A(sil.get('ch'), sil.get('at'))
    if at is None:
        continue
    a, b = at - float(sil.get('lead', 1.2)), at + float(sil.get('tail', 1.9))
    music[int(a * SR):int(b * SR)] *= 0
    foley[int(a * SR):int(b * SR)] *= 0

# ————————————————————— mix —————————————————————
def env_follow(x, ms=120):
    n = int(ms * SR / 1000)
    return np.convolve(np.abs(x), np.ones(n) / n, mode='same')


def rms_db(x, mask=None):
    y = x if mask is None else x[mask]
    return 20 * np.log10(np.sqrt(np.mean(y ** 2)) + 1e-12)


act = np.abs(voice).mean(1) > np.abs(voice).mean() * .25
v = rms_db(voice, act)
venv = env_follow(voice.mean(1), 90)
venv = venv / (venv.max() + 1e-9)
duck_m = 1 - DUCK * np.clip(venv * 3.4, 0, 1)
duck_f = 1 - .2 * np.clip(venv * 3, 0, 1)

# The ear hears what is left after the duck, so the target is set twice: once to get in the right
# range, once to correct for the duck the signal actually triggers. That also means changing the
# arrangement (or the world list) never changes how loud the score is under the voice.
for _ in range(2):
    if BGM:
        m_now = rms_db(music * duck_m[:, None], act)
        if m_now > -90:
            music *= 10 ** ((v + MUSIC_DB - m_now) / 20)
    f_now = rms_db(foley * duck_f[:, None], act)
    if f_now > -90:
        foley *= 10 ** ((v + FOLEY_DB - f_now) / 20)
music *= duck_m[:, None]
foley *= duck_f[:, None]

ir = np.zeros(int(.18 * SR)); ir[0] = 1               # a small room, so the voice sits somewhere
for dly, g in [(.011, .12), (.023, .08), (.037, .05)]:
    ir[int(dly * SR)] += g
voice = np.stack([np.convolve(voice[:, 0], ir)[:N], np.convolve(voice[:, 1], ir)[:N]], 1)

mix = voice + music + foley
mix = np.tanh(mix * 1.05) * .92
mix = mix / (np.abs(mix).max() + 1e-9) * TP
sf.write(os.path.join(PROJ, 'out', 'mix.wav'), mix, SR)
m_txt = f'{rms_db(music, act):.1f} dB ({MUSIC_DB:+.0f})' if BGM else 'off'
print(f'voice {v:.1f} dB · music {m_txt} · foley {rms_db(foley, act):.1f} dB ({FOLEY_DB:+.0f})'
      f'  ← as heard under the voice')
print(f'wrote out/mix.wav  {DUR:.1f}s')
