"""timeline.py <project> — one source of truth: where every line starts, and the chapter windows."""
import json, os, sys
PROJ = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
CFG = json.load(open(os.path.join(PROJ, 'config.json'), encoding='utf-8'))
S = json.load(open(os.path.join(PROJ, 'lines.json'), encoding='utf-8'))
D = json.load(open(os.path.join(PROJ, 'voice', 'dur.json'), encoding='utf-8'))
T = CFG.get('timing', {})
GAP_IN, GAP_SEG, LEAD, TAIL = T.get('gapLine', 0.50), T.get('gapChapter', 1.70), T.get('lead', 2.8), T.get('tail', 3.6)

lines, t, prev = [], LEAD, None
for L in S['lines']:
    if prev is not None:
        t += GAP_SEG if L['seg'] != prev else GAP_IN
    d = D[L['id']]
    lines.append({'id': L['id'], 'seg': L['seg'], 'text': L['text'], 't0': round(t, 3), 't1': round(t + d, 3)})
    t += d; prev = L['seg']
dur = round(t + TAIL, 3)

by_seg = {}
for l in lines:
    by_seg.setdefault(l['seg'], []).append(l)
keys = sorted(by_seg)
starts = [by_seg[k][0]['t0'] for k in keys]
bounds = [max(0.55, starts[0] - 0.55)] + [s - 0.55 for s in starts[1:]]
chapters = []
for i, k in enumerate(keys):
    t1 = bounds[i + 1] if i + 1 < len(bounds) else dur - 0.35
    chapters.append({'i': k, 't0': round(bounds[i], 3), 't1': round(t1, 3),
                     'lines': [{'id': l['id'], 't0': l['t0'], 't1': l['t1'], 'text': l['text']} for l in by_seg[k]]})
json.dump({'dur': dur, 'lead': LEAD, 'lines': lines, 'chapters': chapters},
          open(os.path.join(PROJ, 'timeline.json'), 'w'), indent=1, ensure_ascii=False)
print(f"dur {dur:.1f}s · {len(lines)} lines · {len(chapters)} chapters")
for c in chapters:
    print(f"  {c['i']}: {c['t0']:.1f}–{c['t1']:.1f}  ({c['t1']-c['t0']:.1f}s, {len(c['lines'])} lines)")
