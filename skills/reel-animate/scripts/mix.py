"""mix.py <project> — narration + a clean room tone, no noise bed.
Only numpy + stdlib wave; decode mp3 with ffmpeg. Output: out/mix.wav (48k stereo)."""
import json, os, subprocess, sys, wave
import numpy as np

PROJ = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
SR = 48000
TL = json.load(open(os.path.join(PROJ, 'timeline.json'), encoding='utf-8'))
EV = json.load(open(os.path.join(PROJ, 'events.json'), encoding='utf-8')) if os.path.exists(os.path.join(PROJ, 'events.json')) else {'ev': []}
N = int((TL['dur'] + 0.8) * SR)
rng = np.random.default_rng(11)

def read_wav(path):
    with wave.open(path, 'rb') as w:
        assert w.getframerate() == SR and w.getnchannels() == 1
        a = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768.0
    return a

voice = np.zeros(N, np.float32)
os.makedirs(os.path.join(PROJ, 'out', 'vo'), exist_ok=True)
for L in TL['lines']:
    wav = os.path.join(PROJ, 'out', 'vo', L['id'] + '.wav')
    if not os.path.exists(wav):
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', os.path.join(PROJ, 'voice', L['id'] + '.mp3'),
                        '-ar', str(SR), '-ac', '1', wav], check=True)
    a = read_wav(wav)
    i0 = int(L['t0'] * SR); n = min(len(a), N - i0)
    a = a[:n].copy()
    f = int(0.012 * SR)
    a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    voice[i0:i0 + n] += a

# a quiet room, never silence: the board is never in a vacuum
room = rng.standard_normal(N).astype(np.float32) * 0.00035
room = np.convolve(room, np.ones(64) / 64, 'same')

mix = np.stack([voice + room, voice + np.roll(room, 733)], 1)
mix = np.tanh(mix * 0.95) * 0.9
peak = float(np.max(np.abs(mix))) + 1e-9
mix = mix / peak * 0.89
pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2')
out = os.path.join(PROJ, 'out', 'mix.wav')
os.makedirs(os.path.dirname(out), exist_ok=True)
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f"mix.wav {len(mix)/SR:.1f}s · {len(TL['lines'])} lines")
