#!/usr/bin/env python
"""The script as the book reads it: its sizes, its length, and the chain to read through for continuity.

    /usr/bin/python3 check_story.py PROJECT              # a book written from a topic alone: expects 20 pages or more
    /usr/bin/python3 check_story.py PROJECT --min 13     # another minimum
    /usr/bin/python3 check_story.py PROJECT --script     # the user's own script, split into pages: no minimum

Reads story.js through node. Per page it prints the first and the last line: read a page's last line against the next
page's first line and ask what a child would ask ("how did he get here?"): the picture that is missing between them is
a page to add. Flags: ◆ a size is off (too many lines, a line wider than the text panel, more than 85 characters, too
few pages); ▲ a place where a page may be missing: the page opens with a word that skips time or cuts to something else
(忽然、这时、后来、第二天…), it opens by naming a character nobody has met (叫小豆子的小男孩), or the light changes from
the page before (night to day: a night went by). A ▲ is a question, not an error: answer it and move on.
Exit code 1 when a ◆ was printed. Needs node.
"""
import sys, os, json, re, subprocess, unicodedata
from pathlib import Path

args = sys.argv[1:]
project = args[0] if args and not args[0].startswith('--') else '.'
num = lambda name, d: float(args[args.index(name) + 1]) if name in args else d
MIN = 0 if '--script' in args else num('--min', 20)
uri = Path(project, 'story.js').resolve().as_uri()
story = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import({json.dumps(uri)}).then((m) => console.log(JSON.stringify(m.STORY)))"]).decode('utf-8'))

wide = lambda s: sum(2 if unicodedata.east_asian_width(c) in 'WF' else 1 for c in s)   # a full-width character is 2: the panel takes 20
JUMPS = ('忽然', '突然', '这时', '这时候', '后来', '第二天', '一天', '有一天', '正当', '就在这时', '转眼', '不知不觉', '与此同时', '终于', '很快', '过了', '不一会儿', '不知过了')
bad, total = 0, 0
for i, sp in enumerate(story):
    lines = sp['lines']
    chars = sum(len(re.sub(r'\s', '', l)) for l in lines); total += chars
    flags = []
    if not 2 <= len(lines) <= 5: flags.append(f'◆ {len(lines)} 行')
    over = [round(wide(l) / 2, 1) for l in lines if wide(l) > 40]
    if over: flags.append(f'◆ 行伸出面板 {over}')
    if chars > 85: flags.append(f'◆ {chars} 字')
    if i:
        if lines[0].startswith(JUMPS): flags.append('▲ 开头是跳跃词')
        if re.search(r'(叫|名叫)[一-鿿]{2,3}的', ''.join(lines[:2])): flags.append('▲ 开场报名字')
        if sp.get('mood') != story[i - 1].get('mood'): flags.append(f"▲ 光线 {story[i - 1].get('mood')} → {sp.get('mood')}")
    bad += sum(f.startswith('◆') for f in flags)
    print(f"{sp['n']:02d} {sp.get('mood', ''):6} {len(lines)} 行 {chars:02d} 字 | {lines[0]} ‖ {lines[-1]}   {'  '.join(flags)}")
sec = total / 3.57   # the default voice at speed 0.9 reads about 3.6 characters a second
film = sec + 5 * len(story)
print(f"{len(story)} 跨，{total} 字；旁白约 {sec:.0f} s，成片约 {int(film // 60)} 分 {int(film % 60)} 秒")
print('连读：每页的最后一行对着下一页的第一行，问"中间缺的那幅画是什么"（换地方、过一夜、来新人、拿主意、出结果），缺的补成一页。▲ 是要停下来回答的问题。')
if len(story) < MIN: print(f'◆ 只有 {len(story)} 跨，少于 {MIN:g}'); bad += 1
sys.exit(1 if bad else 0)
