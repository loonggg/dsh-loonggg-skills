"""Scaffold a film project folder from the skill's assets.

Usage: python3 new_project.py <project-dir>
Creates <project-dir>/ with index.html, main.js, build.sh, audio/mix.py and empty audio/out/fonts dirs.
Then write film.json in it and run build.sh.
"""
import os, shutil, sys

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(SKILL, 'assets')


def main():
    dst = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'film')
    os.makedirs(dst, exist_ok=True)
    for sub in ('audio', 'audio/vo', 'out', 'fonts', 'stills'):
        os.makedirs(os.path.join(dst, sub), exist_ok=True)
    for f, target in (('main.js', 'main.js'), ('index.html', 'index.html'),
                      ('build.sh', 'build.sh'), ('mix.py', 'audio/mix.py')):
        shutil.copy2(os.path.join(ASSETS, f), os.path.join(dst, target))
    os.chmod(os.path.join(dst, 'build.sh'), 0o755)
    with open(os.path.join(dst, '.skillpath'), 'w', encoding='utf-8') as fh:
        fh.write(SKILL)
    print(dst)


if __name__ == '__main__':
    main()
