#!/usr/bin/python3
"""Export the narrated book as an mp4.

The page runs on its fixed clock in a capture (?capture: silent, no tabs): the narration timeline built from
audio/manifest.json turns the pages as it does for a reader, and the page logs when each voice starts. Every frame is
piped to ffmpeg, then the recorded voices are laid on the track at those times, with a soft paper flap where each page
began to fold (the page logs that moment too). The title card over the opening and 完 over the end are part of the page.

    /usr/bin/python3 export_video.py [--fps 30] [--size 1920x1080] [--out FILE] [--from N] [--until N] [--no-sound]
                                      (--from / --until: spreads as printed on the page; --until makes a short try;
                                       --no-sound: no page-turn flaps on the track)

Needs the python that has Playwright (/usr/bin/python3), Chrome and ffmpeg. Run narrate.mjs first.
"""
import sys, threading, functools, http.server, socketserver, subprocess, time, os, json
from playwright.sync_api import sync_playwright

args = sys.argv[1:]
def opt(name, default):
    return args[args.index(name) + 1] if name in args else default
FPS = int(opt('--fps', '30')); W, H = [int(v) for v in opt('--size', '1920x1080').split('x')]
PROJECT = os.path.dirname(os.path.abspath(__file__))
MANIFEST = os.path.join(PROJECT, 'audio', 'manifest.json')
TITLE = json.load(open(MANIFEST)).get('title', 'book') if os.path.exists(MANIFEST) else 'book'   # narrate.mjs writes the book's title there
OUT = os.path.join(PROJECT, opt('--out', f'{TITLE}-旁白版.mp4'))
FFMPEG = '/opt/homebrew/bin/ffmpeg'
UNTIL = int(opt('--until', '0')) or None
query = 'capture' + (f'&page={int(opt("--from", "1")) - 1}' if '--from' in args else '')

httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=PROJECT))
httpd.RequestHandlerClass.log_message = lambda *a, **k: None
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()

silent = '/tmp/wukong-video-silent.mp4'
enc = subprocess.Popen([FFMPEG, '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS), '-i', '-',
                        '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', silent], stdin=subprocess.PIPE)
frames, t0 = 0, time.time()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': W, 'height': H})
    errors = []; pg.on('pageerror', lambda e: errors.append(str(e)[:300]))
    pg.goto(f'http://127.0.0.1:{port}/index.html?{query}&size={W}x{H}')
    pg.wait_for_function('window.__papercraft && window.__papercraft.ready && window.__book.voice.manifest', timeout=90000)
    pg.evaluate('window.__papercraft.restart(); window.__papercraft.step(0)')
    clock0 = pg.evaluate('window.__papercraft.step(0)')
    dt = 1.0 / FPS
    STATE = '(() => { const v = window.__book.voice; return { done: v.done, k: v.k, endT: v.endT || 0, t: window.__papercraft.step(0) }; })()'
    while True:
        enc.stdin.write(pg.screenshot(type='jpeg', quality=92))
        frames += 1
        if frames % 300 == 0: print(f'{frames} frames, {frames / FPS:.0f} s of video, {time.time() - t0:.0f} s elapsed', flush=True)
        s = pg.evaluate(STATE)
        if s['done'] or (UNTIL and s['k'] == UNTIL - 1 and s['endT'] and s['t'] >= s['endT'] + 0.5): break
        pg.evaluate(f'window.__papercraft.step({dt})')
    log = pg.evaluate('window.__book.voice.log')
    b.close()
enc.stdin.close(); enc.wait()
httpd.shutdown()
for e in errors: print('PAGE ERROR', e)
seconds = frames / FPS
print(f'{frames} frames = {seconds:.1f} s; each voice starts at (video seconds): ' + ', '.join(f"{e['k'] + 1}:{e['startT'] - clock0:.2f}" for e in log))

# the track: each voice where the page started it, a soft paper flap where each page began to fold (turnT), padded to the video's end
files = {s['n']: s['file'] for s in json.load(open(MANIFEST))['spreads']}
cmd = [FFMPEG, '-y', '-loglevel', 'error', '-i', silent]
for e in log: cmd += ['-i', os.path.join(PROJECT, 'audio', files[e['k'] + 1])]
parts = [f'[{i + 1}:a]adelay={int(round((e["startT"] - clock0) * 1000))}[a{i}]' for i, e in enumerate(log)]
mix = [f"{''.join(f'[a{i}]' for i in range(len(log)))}amix=inputs={len(log)}:normalize=0:duration=longest[voices]"]
turns = [int(round((e['turnT'] - clock0) * 1000)) for e in log if e.get('turnT')]
if turns and '--no-sound' not in args:
    flap = '/tmp/wukong-flap.wav'   # a dull noise burst: the kit's paper flaps are noise too (papercraft law 11)
    subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.8:duration=0.5:sample_rate=48000',
                    '-af', 'highpass=f=140,lowpass=f=900,afade=t=in:st=0:d=0.04,afade=t=out:st=0.12:d=0.38,volume=0.55', flap], check=True)
    cmd += ['-i', flap]
    parts.append(f'[{len(log) + 1}:a]asplit={len(turns)}' + ''.join(f'[p{i}]' for i in range(len(turns))))
    parts += [f'[p{i}]adelay={ms}[s{i}]' for i, ms in enumerate(turns)]
    mix.append(f"{''.join(f'[s{i}]' for i in range(len(turns)))}amix=inputs={len(turns)}:normalize=0:duration=longest[flaps]")
    mix.append('[voices][flaps]amix=inputs=2:normalize=0:duration=longest,apad[aout]')
else:
    mix.append('[voices]apad[aout]')
cmd += ['-filter_complex', ';'.join(parts + mix), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', OUT]
subprocess.run(cmd, check=True)
print('wrote', OUT, f'({seconds:.1f} s, {os.path.getsize(OUT) / 1e6:.0f} MB, {len(turns)} page flaps)')
