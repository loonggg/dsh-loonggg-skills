"""MiniMax narration for a film.json: one mp3 per chapter, plus MiniMax's sentence timings.

film.json must have: {"chapters": [{"id": "00", "text": "…"}, …]}

Writes, next to film.json:
  audio/vo/<id>.mp3          the narration of that chapter
  audio/vo/sub/<id>.json     MiniMax sentence blocks (time_begin/end + text offsets) — the sync source
  audio/vo/dur.json          one duration per chapter, in seconds

Why per chapter and not per caption: a paragraph read in one go keeps its prosody, and MiniMax still
returns sentence-level times, which is all build_timeline.py needs to place every caption on the voice.
"""
import json, os, sys, time, urllib.request

H = os.path.dirname(os.path.abspath(__file__))          # skill/scripts
D = os.getcwd()                                          # the film project
KEYFILE = os.path.expanduser('~/.config/vertical-explainer/minimax.json')
VOICE = {'model': 'speech-02-hd', 'voice_id': 'male-qn-jingying', 'speed': 1.08}


def key():
    k = os.environ.get('MINIMAX_API_KEY')
    if k:
        return k
    try:
        return json.load(open(KEYFILE))['api_key']
    except Exception:
        sys.exit(f'no MiniMax key: set MINIMAX_API_KEY or save one at {KEYFILE} '
                 f'(python3 reel-animate skill 目录下的 scripts/tts.py --set-key sk-...)')


def main():
    film = json.load(open(os.path.join(D, 'film.json'), encoding='utf-8'))
    vo = os.path.join(D, 'audio', 'vo'); sub = os.path.join(vo, 'sub')
    os.makedirs(sub, exist_ok=True)
    dur_path = os.path.join(vo, 'dur.json')
    dur = json.load(open(dur_path)) if os.path.exists(dur_path) else {}
    only = sys.argv[1:] or None
    for ch in film['chapters']:
        pid = ch['id']
        if only and pid not in only:
            continue
        mp3, sj = os.path.join(vo, pid + '.mp3'), os.path.join(sub, pid + '.json')
        if os.path.exists(mp3) and os.path.getsize(mp3) > 2000 and os.path.exists(sj):
            print(pid, 'cached', dur.get(pid)); continue
        body = {'model': VOICE['model'], 'text': ch['text'], 'stream': False,
                'voice_setting': {'voice_id': VOICE['voice_id'], 'speed': VOICE['speed'], 'vol': 1.0, 'pitch': 0},
                'audio_setting': {'sample_rate': 44100, 'bitrate': 128000, 'format': 'mp3', 'channel': 1},
                'subtitle_enable': True}
        for attempt in range(10):
            req = urllib.request.Request('https://api.minimax.chat/v1/t2a_v2', data=json.dumps(body).encode(),
                                         headers={'Authorization': 'Bearer ' + key(), 'Content-Type': 'application/json'})
            try:
                d = json.load(urllib.request.urlopen(req, timeout=180))
                if d.get('base_resp', {}).get('status_code') == 0:
                    open(mp3, 'wb').write(bytes.fromhex(d['data']['audio']))
                    u = d['data'].get('subtitle_file')
                    open(sj, 'w', encoding='utf-8').write(
                        urllib.request.urlopen(u, timeout=60).read().decode() if u else '[]')
                    dur[pid] = round(d['extra_info']['audio_length'] / 1000, 3)
                    json.dump(dur, open(dur_path, 'w'), indent=1)
                    print(pid, dur[pid], 's ok'); break
                print(pid, 'wait', d.get('base_resp'), flush=True); time.sleep(15)
            except Exception as e:
                print(pid, 'retry', e, flush=True); time.sleep(6)
        else:
            print(pid, 'FAILED — check the key or the text', flush=True)
        time.sleep(.4)
    print('TOTAL', round(sum(dur.values()), 1), 's ·', len(dur), 'chapters')


if __name__ == '__main__':
    main()
