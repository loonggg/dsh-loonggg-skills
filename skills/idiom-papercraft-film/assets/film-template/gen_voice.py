#!/usr/bin/env python3
"""Per-line MiniMax narration for the film. Writes voice/<id>.mp3, dur.json, timings.js."""
import json, os, subprocess, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VD = ROOT / 'voice'
KEY_FILE = Path.home() / '.config' / 'vertical-explainer' / 'minimax.json'
ENDPOINT = 'https://api.minimax.chat/v1/t2a_v2'
# who speaks, and with which MiniMax voice: edit voice/voices.json, not this file
VOICE_FILE = VD / 'voices.json'
VOICES = json.loads(VOICE_FILE.read_text()) if VOICE_FILE.exists() else {
    'narrator': ['audiobook_male_1', 0.95],
}


def key():
    return os.environ.get('MINIMAX_API_KEY') or json.loads(KEY_FILE.read_text())['api_key']


def dur(p):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                   '-of', 'csv=p=0', str(p)]).decode().strip()
    return round(float(out), 2)


def synth(text, k, model, voice, speed, out):
    body = {'model': model, 'text': text, 'stream': False,
            'voice_setting': {'voice_id': voice, 'speed': speed, 'vol': 1.0, 'pitch': 0},
            'audio_setting': {'sample_rate': 32000, 'bitrate': 128000, 'format': 'mp3', 'channel': 1}}
    for attempt in range(8):
        req = urllib.request.Request(ENDPOINT, data=json.dumps(body).encode(),
                                     headers={'Authorization': 'Bearer ' + k, 'Content-Type': 'application/json'})
        try:
            d = json.load(urllib.request.urlopen(req, timeout=180))
            if d.get('base_resp', {}).get('status_code') == 0:
                out.write_bytes(bytes.fromhex(d['data']['audio']))
                return True
            print('  wait', d['base_resp'].get('status_msg'), flush=True)
            time.sleep(15)
        except Exception as e:
            print('  retry', e, flush=True)
            time.sleep(6)
    return False


def main():
    lines = json.loads((VD / 'lines.json').read_text())
    k = key()
    force = '--force' in sys.argv
    only = {a for a in sys.argv[1:] if not a.startswith('-')}
    durs = json.loads((VD / 'dur.json').read_text()) if (VD / 'dur.json').exists() else {}
    for it in lines:
        sid = it['id']
        if only and sid not in only:
            continue
        out = VD / f'{sid}.mp3'
        if force or not out.exists() or out.stat().st_size < 2000:
            voice, speed = VOICES[it.get('who', 'narrator')]
            ok = synth(it['text'], k, it.get('model', 'speech-02-hd'), voice, speed, out)
            if not ok:
                print(sid, 'FAILED', flush=True)
                continue
            time.sleep(0.3)
        durs[sid] = dur(out)
        print(f'{sid:4s} {it.get("who","n"):9s} {durs[sid]:5.2f}s  {it["text"]}', flush=True)
    (VD / 'dur.json').write_text(json.dumps(durs, ensure_ascii=False, indent=1))
    # the film imports this table: without it a new story silently keeps the old shot lengths
    (ROOT / 'src' / 'timings.js').write_text(
        '// generated from voice/dur.json by gen_voice.py — do not hand-edit\nexport default '
        + json.dumps(durs, ensure_ascii=False, indent=1) + ';\n')
    total = sum(durs.get(i['id'], 0) for i in lines)
    print('total speech', round(total, 1), 's across', len(lines), 'lines')


if __name__ == '__main__':
    main()
