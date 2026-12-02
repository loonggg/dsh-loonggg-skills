"""MiniMax narration for film.json: one mp3 per chapter + sentence-level timings.

Writes, next to film.json:
  audio/vo/<id>.mp3        narration of that chapter
  audio/vo/sub/<id>.json   MiniMax sentence blocks (time_begin/end + text offsets) — the sync source
  audio/vo/dur.json        one duration per chapter, seconds

MiniMax returns sentence blocks with char offsets into the text, so build_timeline.py can put
every caption, every number pop and every cut exactly on the voice.
"""
import json, os, sys, time, urllib.request

D = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else '.')
KEYFILE = os.path.expanduser('~/.config/vertical-explainer/minimax.json')
F = json.load(open(os.path.join(D, 'film.json'), encoding='utf-8'))
VOICE = F.get('voice', {})


def key():
    k = os.environ.get('MINIMAX_API_KEY')
    if k:
        return k
    try:
        return json.load(open(KEYFILE))['api_key']
    except Exception:
        sys.exit(f'no MiniMax key: set MINIMAX_API_KEY or save one at {KEYFILE}')


vo = os.path.join(D, 'audio', 'vo'); sub = os.path.join(vo, 'sub')
os.makedirs(sub, exist_ok=True)
dur_path = os.path.join(vo, 'dur.json')
dur = json.load(open(dur_path)) if os.path.exists(dur_path) else {}
only = [a for a in sys.argv[1:] if not a.startswith('-')][1:] or None

for ch in F['chapters']:
    pid = ch['id']
    if only and pid not in only:
        continue
    mp3, sj = os.path.join(vo, pid + '.mp3'), os.path.join(sub, pid + '.json')
    if os.path.exists(mp3) and os.path.getsize(mp3) > 2000 and os.path.exists(sj):
        print(pid, 'cached', dur.get(pid), flush=True); continue
    text = ch.get('tts') or ch['text']
    body = {'model': VOICE.get('model', 'speech-02-hd'), 'text': text, 'stream': False,
            'voice_setting': {'voice_id': VOICE.get('voice_id', 'male-qn-jingying'), 'speed': VOICE.get('speed', 1.05), 'vol': 1.0, 'pitch': 0},
            'audio_setting': {'sample_rate': 44100, 'bitrate': 128000, 'format': 'mp3', 'channel': 1},
            'subtitle_enable': True}
    ok = False
    for attempt in range(10):
        req = urllib.request.Request('https://api.minimax.chat/v1/t2a_v2', data=json.dumps(body).encode(),
                                     headers={'Authorization': 'Bearer ' + key(), 'Content-Type': 'application/json'})
        try:
            d = json.load(urllib.request.urlopen(req, timeout=240))
            if d.get('base_resp', {}).get('status_code') == 0:
                open(mp3, 'wb').write(bytes.fromhex(d['data']['audio']))
                u = d['data'].get('subtitle_file')
                open(sj, 'w', encoding='utf-8').write(
                    urllib.request.urlopen(u, timeout=60).read().decode() if u else '[]')
                dur[pid] = round(d['extra_info']['audio_length'] / 1000, 3)
                json.dump(dur, open(dur_path, 'w'), indent=1)
                print(pid, dur[pid], flush=True); ok = True; break
            print(pid, 'wait', d['base_resp'].get('status_msg'), flush=True); time.sleep(20)
        except Exception as e:
            print(pid, 'retry', e, flush=True); time.sleep(8)
    if not ok:
        print(pid, 'FAILED', flush=True)
    time.sleep(0.4)

print('TOTAL', round(sum(dur.values()), 1), 's ·', len(dur), 'chapters')
