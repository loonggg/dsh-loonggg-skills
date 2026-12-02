"""tts.py — one MiniMax line per narration line, with the duration written back.
Key: env MINIMAX_API_KEY, or "key" inside lines.json -> voice.
Voice: speech-02-hd / audiobook_male_1 by default; change in lines.json.
"""
import json, os, subprocess, sys, time, urllib.request
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))

# 密钥只存一份，放在 skill 之外：~/.config/vertical-explainer/minimax.json (0600)
KEY_FILE = Path(os.environ.get('XDG_CONFIG_HOME', Path.home() / '.config')) / 'vertical-explainer' / 'minimax.json'

def save_key(k):
    KEY_FILE.parent.mkdir(parents=True, exist_ok=True)
    KEY_FILE.write_text(json.dumps({'api_key': k}, ensure_ascii=False), encoding='utf-8')
    os.chmod(KEY_FILE, 0o600)
    print(f'saved key → {KEY_FILE} (0600)')

def load_key():
    try:
        return json.loads(KEY_FILE.read_text(encoding='utf-8')).get('api_key')
    except Exception:
        return None

# tts.py --set-key sk-...   只写密钥，不配音
if '--set-key' in sys.argv:
    i = sys.argv.index('--set-key')
    if i + 1 >= len(sys.argv):
        sys.exit('usage: tts.py --set-key <MINIMAX_API_KEY>')
    save_key(sys.argv[i + 1]); sys.exit(0)
if '--where' in sys.argv:
    print(KEY_FILE); sys.exit(0)

PROJ = os.path.abspath(next((a for a in sys.argv[1:] if not a.startswith('-')), '.'))
S = json.load(open(os.path.join(PROJ, 'lines.json'), encoding='utf-8'))
VOICE = S.get('voice', {})
KEY = os.environ.get('MINIMAX_API_KEY') or VOICE.get('key') or load_key()
if not KEY:
    sys.exit(f'没有 MiniMax 密钥。先存一次（之后所有任务都复用）：\n'
             f'  python3 {os.path.join(HERE, "tts.py")} --set-key sk-...\n'
             f'  存放位置：{KEY_FILE}（skill 之外，权限 0600）')

os.makedirs(os.path.join(PROJ, 'voice'), exist_ok=True)
dur_path = os.path.join(PROJ, 'voice', 'dur.json')
out = json.load(open(dur_path)) if os.path.exists(dur_path) else {}

for L in S['lines']:
    f = os.path.join(PROJ, 'voice', L['id'] + '.mp3')
    if not (os.path.exists(f) and os.path.getsize(f) > 1000):
        body = {
            'model': VOICE.get('model', 'speech-02-hd'), 'text': L['text'], 'stream': False,
            'voice_setting': {'voice_id': VOICE.get('voice_id', 'audiobook_male_1'), 'speed': VOICE.get('speed', 1.0), 'vol': 1.0, 'pitch': 0},
            'audio_setting': {'sample_rate': 32000, 'bitrate': 128000, 'format': 'mp3', 'channel': 1},
        }
        for attempt in range(8):
            req = urllib.request.Request('https://api.minimax.chat/v1/t2a_v2', data=json.dumps(body).encode(),
                                         headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
            try:
                d = json.load(urllib.request.urlopen(req, timeout=120))
                if d.get('base_resp', {}).get('status_code') == 0:
                    open(f, 'wb').write(bytes.fromhex(d['data']['audio'])); break
                print(L['id'], 'wait', d['base_resp'].get('status_msg'), flush=True); time.sleep(22)
            except Exception as e:
                print(L['id'], 'retry', e, flush=True); time.sleep(8)
        else:
            print(L['id'], 'FAILED — fix the key or the text, then run again', flush=True); continue
        time.sleep(0.3)
    d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode().strip())
    out[L['id']] = round(d, 3)
    print(L['id'], out[L['id']], flush=True)
    json.dump(out, open(dur_path, 'w'), indent=1)

json.dump(out, open(dur_path, 'w'), indent=1)
print('TOTAL', round(sum(out.values()), 1), 's ·', len(out), 'lines')
