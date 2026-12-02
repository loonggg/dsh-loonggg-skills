"""film.json + the MiniMax timings -> timeline.json: one clock for the picture, the captions, the .srt and the mix.

Reads:   film.json (chapters with text + captions + visual spec, intro texts, bug, credits)
         audio/vo/dur.json, audio/vo/sub/<id>.json   (from tts.py)
Writes:  timeline.json, audio/cues.json

Caption timing: every Chinese caption line is a slice of its chapter's narration. MiniMax returns
sentence-level times with character offsets, so each caption is mapped through the sentence it falls in —
the caption changes when the voice reaches that part of the line, not on a guessed schedule.
"""
import json, os, re

D = os.getcwd()
A = os.path.join(D, 'audio')
film = json.load(open(os.path.join(D, 'film.json'), encoding='utf-8'))
dur = json.load(open(os.path.join(A, 'vo', 'dur.json')))
GAP = film.get('gap', 0.5)
INTRO = film['intro']
VOICE_AT = INTRO.get('voice_at', 4.8)


def clean(s):
    return re.sub(r'[|{}]', '', s)


def blocks_of(pid):
    raw = json.load(open(os.path.join(A, 'vo', 'sub', pid + '.json'), encoding='utf-8'))
    return [(b['time_begin'] / 1000, b['time_end'] / 1000, b['text_begin'], b['text_end']) for b in raw]


def t_at(pos, bl):
    for t0, t1, b0, b1 in bl:
        if b0 <= pos <= b1 + 1:
            return t0 if b1 == b0 else t0 + (min(max(pos, b0), b1) - b0) / (b1 - b0) * (t1 - t0)
    return bl[0][0] if pos < bl[0][2] else bl[-1][1]


t = VOICE_AT
vo, caps, chapters = {}, [], []

for ch in film['chapters']:
    pid, start, end = ch['id'], t, t + dur[ch['id']]
    vo[pid] = round(start, 3)
    lines = ch['captions']
    bl = blocks_of(pid)
    span = len(ch['text'])
    cum = [0]
    for zh, en in lines:
        cum.append(cum[-1] + len(clean(zh)))
    total = max(1, cum[-1])
    times = [start + t_at(cum[i] / total * span, bl) for i in range(len(lines))]
    for i, (zh, en) in enumerate(lines):
        t0 = times[i]
        t1 = times[i + 1] if i + 1 < len(lines) else end + .15
        caps.append({'t0': round(t0, 3), 't1': round(t1, 3), 'zh': zh, 'en': en})
    vis = dict(ch.get('visual', {}))
    chapters.append({'id': pid, 'a': round(start - .2, 3), 'b': round(end + .35, 3), **vis})
    t = end + (film.get('extra_gap', {}).get(pid, GAP))

# the opening (钩子 + 标题 sting + 开场旁白) is a chapter of its own, so the page has a shot at t = 0
chapters.insert(0, {'id': '00', 'a': 0.0, 'b': round(VOICE_AT - .15, 3), 'kind': 'intro'})

DUR = round(t + film.get('tail', 4.6), 2)
chapters[-1]['b'] = round(DUR, 3)

# two real silences: before the verdict, and before the chapter the film marks as the dark turn
verdict_id = [c['id'] for c in film['chapters'] if c['visual']['kind'] == 'verdict'][0]
v0 = vo[verdict_id]
sil = [[round(v0 - .55, 3), round(v0, 3)]]
for pid in film.get('music', {}).get('silence_before', []):
    sil.append([round(vo[pid] - .45, 3), round(vo[pid], 3)])

hits = {'hook': INTRO.get('hook', .13), 'sting': INTRO.get('sting', 2.42), 'verdict': v0,
        'end': round(DUR - 4.2, 3)}

tl = {'fps': 24, 'bpm': 120, 'dur': DUR, 'intro': INTRO, 'vo': vo, 'chapters': chapters,
      'caps': caps, 'hits': hits, 'silences': sorted(sil), 'bug': film.get('bug', {}),
      'credits': film.get('credits', ''), 'source': film.get('source', '')}
json.dump(tl, open(os.path.join(D, 'timeline.json'), 'w'), ensure_ascii=False, indent=1)

cues = [{'t0': c['t0'], 't1': c['t1'],
         'text': re.sub(r'\s+', ' ', re.sub(r'[{}]', '', c['zh']).replace('|', ' ')).strip() + '\n' + c['en']}
        for c in caps]
json.dump(cues, open(os.path.join(A, 'cues.json'), 'w'), ensure_ascii=False, indent=1)

print('dur', DUR, 's ·', len(chapters), 'chapters ·', len(caps), 'captions')
for c in chapters:
    print(f"{c['id']} {c['a']:6.2f}-{c['b']:6.2f} ({c['b']-c['a']:5.1f}s) {c['kind']}")
