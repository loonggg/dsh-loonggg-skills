"""new_project.py — scaffold a film project from this skill's assets.

Usage: python3 new_project.py <project-dir> [--lib /path/to/lemo-opuscar]

Puts the engine, the page, the caption/tag/wipe skeleton, the cast and world place-holders, build.sh
and the mix template into the project, and notes where the library and this skill live so build.sh
works from any folder.
"""
import argparse, json, os, shutil, sys

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(SKILL, 'assets')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('dst')
    ap.add_argument('--lib', default=os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar'))
    a = ap.parse_args()
    dst = os.path.abspath(a.dst)
    for sub in ('fonts', 'audio', 'audio/vo', 'out', 'stills'):
        os.makedirs(os.path.join(dst, sub), exist_ok=True)

    # everything lives at the project root, so the ES imports stay './toon.js', './parts.js'
    for f in ('toon.js', 'parts.js'):
        shutil.copy2(os.path.join(ASSETS, 'engine', f), os.path.join(dst, f))
    for f in ('index.html', 'main.js', 'chars.js', 'worlds.js'):
        shutil.copy2(os.path.join(ASSETS, f), os.path.join(dst, f))
    shutil.copy2(os.path.join(ASSETS, 'mix.py'), os.path.join(dst, 'audio', 'mix.py'))
    shutil.copy2(os.path.join(ASSETS, 'build.sh'), os.path.join(dst, 'build.sh'))
    os.chmod(os.path.join(dst, 'build.sh'), 0o755)

    # build.sh reads the library from LIB and this skill from .skillpath
    bs = os.path.join(dst, 'build.sh')
    s = open(bs, encoding='utf-8').read().replace('LIB=${LIB:-}',
                                                  'LIB=${LIB:-%s}' % a.lib)
    open(bs, 'w', encoding='utf-8').write(s)
    open(os.path.join(dst, '.skillpath'), 'w', encoding='utf-8').write(SKILL)

    if not os.path.exists(os.path.join(dst, 'film.json')):
        json.dump({
            'voice': {'model': 'speech-02-hd', 'voice_id': 'male-qn-jingying', 'speed': 0.95},
            'gap': 0.55, 'lead': 1.2, 'tail': 2.0, 'caption_chars': 21,
            'silences': [{'ch': '01', 'at': 'ANCHOR', 'lead': 1.2, 'tail': 1.9}],
            'bgm': False,
            'music': {'main': {'root': 45, 'beat': 1.0, 'chords': [[0, 7, 12, 19], [0, 5, 9, 16]]}},
            'chapters': [
                {'id': '00', 'text': '在这里写你的第一段文案。', 'world': 'main', 'kind': 'title'},
                {'id': '01', 'text': '第二段，一字不改地用原文。', 'world': 'main', 'kind': 'chapter',
                 'anchors': {'n1': '原文里的一个片段'}},
            ]
        }, open(os.path.join(dst, 'film.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(dst)
    print('LIB     =', a.lib)
    print('skill   =', SKILL)
    print('next    : write film.json, then sh fonts.sh, then build your shots in main.js')


if __name__ == '__main__':
    main()
