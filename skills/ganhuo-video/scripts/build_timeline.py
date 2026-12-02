"""build_timeline.py — one clock for picture, captions and sound.

Reads film.json + audio/vo/{dur.json,sub/*.json} and writes timeline.json:

  chapters  [{id, t0, t1, dur, text, world, kind}]     when each paragraph is spoken
  subs      [{t0, t1, text, ch}]                       burned-in captions, one at a time
  anchors   {chapterId: {name: seconds}}               where every visual hit sits

An anchor is a substring of that chapter's text (film.json -> chapters[].anchors). Its time comes
from MiniMax's sentence blocks (char offset -> time), so nothing in the picture is hand-timed and a
rewrite of the copy moves the picture with it.

Captions: 12-21 characters each, broken at punctuation. A caption disappears 0.07 s before the next
one starts and 0.10 s before its chapter ends (a world cut), so two never share the screen and no
half-line is left behind a transition.
"""
import json, os, sys

D = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
F = json.load(open(os.path.join(D, 'film.json'), encoding='utf-8'))
VO = os.path.join(D, 'audio', 'vo')
dur = json.load(open(os.path.join(VO, 'dur.json'), encoding='utf-8'))
GAP = float(F.get('gap', 0.55))          # silence between chapters
LEAD = float(F.get('lead', 1.2))         # before the first word
MAXLEN = int(F.get('caption_chars', 21))
SPLIT = '。！？；'


def blocks(pid):
    p = os.path.join(VO, 'sub', pid + '.json')
    if not os.path.exists(p):
        return []
    raw = json.load(open(p, encoding='utf-8'))
    return raw if isinstance(raw, list) else []


def char_time(bl, i):
    """time (s) of the character at index i, from the sentence blocks"""
    for b in bl:
        a, e = b.get('text_begin', 0), b.get('text_end', 0)
        if a <= i < e:
            u = (i - a) / max(1, e - a)
            return (b['time_begin'] + (b['time_end'] - b['time_begin']) * u) / 1000.0
    if bl:
        return bl[-1]['time_end'] / 1000.0
    return None


def chunks(text, maxlen=MAXLEN):
    """captions: sentences first, then clauses, then a hard wrap; never start on punctuation"""
    sents, buf = [], ''
    for ch in text:
        buf += ch
        if ch in SPLIT:
            sents.append(buf); buf = ''
    if buf:
        sents.append(buf)
    out = []
    for s in sents:
        if len(s) <= maxlen + 2:
            out.append(s); continue
        parts, c = [], ''
        for ch in s:
            c += ch
            if ch in '，、：':
                parts.append(c); c = ''
        if c:
            parts.append(c)
        cur = ''
        for p in parts:
            if cur and len(cur) + len(p) > maxlen + 2:
                out.append(cur); cur = p
            else:
                cur += p
        if cur:
            out.append(cur)
    res = []
    for c in out:
        if res and (len(c) <= 6 or c[0] in '，。、；：？！'):
            res[-1] += c
        else:
            res.append(c)
    fin = []
    for c in res:
        while len(c) > maxlen + 8:
            cut = c.rfind('，', 0, maxlen + 6)
            if cut < 8:
                cut = maxlen + 4
            fin.append(c[:cut + 1]); c = c[cut + 1:]
        fin.append(c)
    return [c for c in fin if c.strip()]


chs, subs, anchors = [], [], {}
t = LEAD
for ch in F['chapters']:
    pid, text = ch['id'], ch['text']
    d = dur.get(pid)
    if d is None:
        sys.exit(f'chapter {pid} has no audio duration — run tts.py first')
    bl = blocks(pid)
    t0, t1 = t, t + d
    chs.append({'id': pid, 't0': round(t0, 3), 't1': round(t1, 3), 'dur': round(d, 3),
                'text': text, 'world': ch.get('world', 'main'), 'kind': ch.get('kind', 'chapter')})

    cs = chunks(text)
    starts, off = [], 0
    for c in cs:
        i = text.find(c, off)
        if i < 0:
            i = off
        starts.append(i)
        off = i + len(c)
    raw = []
    for k, c in enumerate(cs):
        a = char_time(bl, starts[k])
        b = char_time(bl, starts[k + 1]) if k + 1 < len(cs) else d
        raw.append([t0 + max(0.0, a if a is not None else 0.0),
                    t0 + min(d, b if b is not None else d), c.strip()])
    for k in range(len(raw)):
        a, b, c = raw[k]
        nxt = raw[k + 1][0] if k + 1 < len(raw) else t1
        end = min(max(b + 0.30, a + 1.30), nxt - 0.07, t1 - 0.10)
        if end < a + 0.85:
            end = min(a + 0.85, max(nxt - 0.02, a + 0.45))
        subs.append({'t0': round(a, 3), 't1': round(end, 3), 'text': c, 'ch': pid})

    A = {}
    for name, needle in (ch.get('anchors') or {}).items():
        i = text.find(needle)
        if i < 0:
            sys.exit(f'anchor {pid}/{name} not found in the chapter text: {needle}')
        ct = char_time(bl, i)
        A[name] = round(t0 + (ct if ct is not None else 0.0), 3)
    if A:
        anchors[pid] = A
    t = t1 + GAP

TL = {'dur': round(t - GAP + float(F.get('tail', 2.0)), 3), 'lead': LEAD,
      'chapters': chs, 'subs': subs, 'anchors': anchors}
json.dump(TL, open(os.path.join(D, 'timeline.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
os.makedirs(os.path.join(D, 'out'), exist_ok=True)
json.dump([{'t0': s['t0'], 't1': s['t1'], 'text': s['text']} for s in subs],
          open(os.path.join(D, 'out', 'cues.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'DUR {TL["dur"]:.1f}s · {len(chs)} chapters · {len(subs)} captions · '
      f'{sum(len(v) for v in anchors.values())} anchors')
for c in chs:
    print(f'  {c["id"]} {c["t0"]:7.2f} → {c["t1"]:7.2f}  {c["world"]:6s} {c["kind"]:7s} {c["text"][:16]}')
