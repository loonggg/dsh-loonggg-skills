#!/usr/bin/env python3
"""Assemble the film soundtrack: the 22 MiniMax lines on their cues, over a low forest bed."""
import json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VD = ROOT / 'voice'
OUT = ROOT / 'out'
cues = json.loads((VD / 'cues.json').read_text())
total = cues['total']
items = cues['cues']

inputs, filters, labels = [], [], []
idx = 0
for c in items:
    mp3 = VD / f"{c['id']}.mp3"
    if not mp3.exists():
        continue
    inputs += ['-i', str(mp3)]
    idx += 1
    ms = int(round(c['start'] * 1000))
    filters.append(f"[{idx}:a]aresample=32000,aformat=channel_layouts=mono,adelay={ms}|{ms}[a{idx}]")
    labels.append(f"[a{idx}]")

# a low forest bed: pink noise, filtered far away, breathing slowly
bed = f"anoisesrc=color=pink:sample_rate=32000:amplitude=0.5:duration={total}[n0]"
filters.append(f"{bed};[n0]lowpass=f=320,lowpass=f=520,volume=0.105,afade=t=in:st=0:d=2.5,afade=t=out:st={total-3:.2f}:d=3[bed]")
# a warm drone under the story: D2/A2/D3, slow swell, never loud
filters.append(
    "sine=frequency=73.42:sample_rate=32000:duration={d}[h1];"
    "sine=frequency=110.0:sample_rate=32000:duration={d}[h2];"
    "sine=frequency=146.83:sample_rate=32000:duration={d}[h3];"
    "[h1][h2][h3]amix=inputs=3:normalize=0,lowpass=f=420,"
    "tremolo=f=0.15:d=0.4,volume=0.055,"
    "afade=t=in:st=0:d=6,afade=t=out:st={f}:d=6[drone]".format(d=total, f=total - 6))


mix = ''.join(labels) + "[bed][drone]"
filters.append(f"{mix}amix=inputs={len(labels)+2}:normalize=0:dropout_transition=0[mixed]")
filters.append(f"[mixed]loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:{total:.2f},asetpts=N/SR/TB[out]")

cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y']
# a silent base so adelay's timeline is absolute
cmd += ['-f', 'lavfi', '-i', f'anullsrc=r=32000:cl=mono:d={total:.2f}']
cmd += inputs
cmd += ['-filter_complex', ';'.join(filters), '-map', '[out]', '-ar', '32000', '-ac', '1', str(OUT / 'voice_track.wav')]
print(' '.join(cmd)[:300], '...')
subprocess.check_call(cmd)
print('wrote', OUT / 'voice_track.wav')
