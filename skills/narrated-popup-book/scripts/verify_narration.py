#!/usr/bin/env python
"""Transcribe every narration with the local Whisper and diff it against what the page says it reads.

    ~/.f5-venv/bin/python verify_narration.py PROJECT [--min 0.85]

Run it with the python that has `transformers` and the cached model (openai/whisper-large-v3-turbo); ffmpeg converts
the mp3s to wav first. For each spread it prints the character similarity after stripping punctuation and, below
0.97, the differing spans. Judge the spans: homophones (世/事, 筋斗/金斗, 樵/侨) are Whisper's spelling, not a
misreading; a missing or extra sentence, or a wrong polyphone, is. Exit code 1 when any spread is below --min.
The model is loaded offline from the HF cache (set HF_HUB_OFFLINE=0 in the script the first time it must be downloaded).
"""
import sys, os, json, re, difflib, subprocess, tempfile
os.environ['HF_HUB_OFFLINE'] = '1'   # the model is cached; when huggingface.co is unreachable the online check raises instead of falling back to the cache
from transformers import pipeline

project = sys.argv[1]
MIN = float(sys.argv[sys.argv.index("--min") + 1]) if "--min" in sys.argv else 0.85
texts = json.loads(subprocess.check_output(['node', 'narrate.mjs', '--print-text'], cwd=project).decode('utf-8'))
manifest = json.load(open(os.path.join(project, 'audio', 'manifest.json')))
files = {s['n']: s['file'] for s in manifest['spreads']}
norm = lambda s: re.sub(r'[^\w]', '', s)
tmp = tempfile.mkdtemp(prefix='narration-check-')
pipe = pipeline('automatic-speech-recognition', model='openai/whisper-large-v3-turbo', device='cpu', chunk_length_s=30)
print(f"{len(files)} recordings ({manifest.get('kind')}, voice {manifest.get('voice')}); similarity to the page text:")
worst = 1.0
for n in sorted(files):
    wav = os.path.join(tmp, f'{n:02d}.wav')
    subprocess.run(['/opt/homebrew/bin/ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(project, 'audio', files[n]), '-ac', '1', '-ar', '16000', wav], check=True)
    heard = pipe(wav, generate_kwargs={'language': 'chinese', 'task': 'transcribe'})['text'].strip()
    a, b = norm(texts[n - 1]['text']), norm(heard)
    sm = difflib.SequenceMatcher(None, a, b)
    worst = min(worst, sm.ratio())
    print(f"{n:02d} {sm.ratio():.3f} {texts[n - 1]['title']}")
    if sm.ratio() < 0.97:
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag != 'equal': print(f"      {tag}: {a[i1:i2]!r} -> {b[j1:j2]!r}")
subprocess.run(['rm', '-rf', tmp])
print('lowest similarity %.3f' % worst)
sys.exit(0 if worst >= MIN else 1)
