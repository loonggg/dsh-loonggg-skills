# 流水线：出声 → 时间轴 → 渲染 → 成片

所有命令都在工程根目录（`new_film.sh` 生成的那个目录）执行。

## 0. 起工程

```bash
bash <skill>/scripts/new_film.sh ~/Documents/test/shouzhudaitu-film
cd ~/Documents/test/shouzhudaitu-film
```

`new_film.sh` 做的事：拷模板、把全局 `playwright` 软链进 `node_modules`、清空 `qa/` 与 `out/frames/`。
渲染要 Chromium：脚本用 `channel: 'chrome'` 启动本机 Chrome，不下载浏览器。

## 1. 配音

```bash
# 编辑 voice/lines.json（22 条）与 voice/voices.json（谁用什么音色）
python3 gen_voice.py
```

- key：`~/.config/vertical-explainer/minimax.json` 的 `api_key`（或环境变量 `MINIMAX_API_KEY`）。
- 端点 `https://api.minimax.chat/v1/t2a_v2`，模型 `speech-02-hd`，失败自动重试 8 次（每次等 15s）。
- 输出：`voice/<id>.mp3`、`voice/dur.json`（每条时长）、**`src/timings.js`（整片时间轴读的那张表）**。
- 已有 mp3 默认跳过（不重复花钱）；改了台词要 `python3 gen_voice.py --force`，或删掉对应 mp3。
- 想换音色：`voice/voices.json` 里 `"narrator": ["audiobook_male_1", 0.95]`（音色 id, 语速）。
  **新故事的角色必须在这里加键**，`lines.json` 的 `who` 只能取这里已有的键。

中文音色常用：旁白 `audiobook_male_1`、女声 `female-shaonv`、粗嗓 `male-qn-badao`、
温和男声 `male-qn-jingying`。语速 0.9–1.0，念成语故事不要快。

## 2. 时间轴

```bash
node make_cues.mjs
```

读 `src/film.js` 里的 `timeline`（由 `story.js` 的 SCENES + `timings.js` 算出），写 `voice/cues.json`，
打印 `TOTAL 103.46s · 22 cues · frames 0:2483:24`。这个数字后面两处都要用。

## 3. 抽查单帧（改画面时最常用）

```bash
node capture.mjs index.html --times 3,20,46,70,92 --out qa/check
```

`--times` 是秒；`--out` 是目录；文件名 `t020.00.png`。第一次跑会起一个本地静态服务（端口 8712 起）。
日志里 `PAGE ERRORS: Failed to load resource: 404` 是 favicon，可以忽略；有 JS 报错必须停下修。

也可以截某个具体镜头：`node capture.mjs index.html --times 44.7 --out qa/wipe`（看撕纸转场）。

## 4. 渲染全片

```bash
node capture.mjs index.html --frames 0:103.5:24 --out out/frames
```

2484 帧约 165 秒（约 15 帧/秒）。日志每 48 帧打一次 `n/2484`。中断了会从已有的帧继续。
**渲染前清空 `out/frames/`**，否则旧帧会混进视频。

## 5. 声音

```bash
python3 build_audio.py     # → out/voice_track.wav（与 TOTAL 等长）
```

做的事：22 条 mp3 按 `cues.json` 的 `start` 用 `adelay` 摆好，叠一层很远的粉噪（低通 320/520，音量 .105）
与 D2/A2/D3 的慢速 drone（音量 .055），最后 `loudnorm I=-16 TP=-1.5`。
想更安静：两个音量各自减半；想换床：改 `anoisesrc` 的色（white/brown）与滤波器。

## 6. 编码

```bash
bash <skill>/scripts/encode.sh .
```

等价于：

```bash
ffmpeg -y -framerate 24 -i out/frames/f%05d.png -i out/voice_track.wav \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -shortest -movflags +faststart out/film.mp4
```

`-shortest` 让视音频按较短的一方收尾；成片约 40–45MB（103 秒）。

## 7. 抽帧复核

```bash
for t in 3 20 46 70 92; do n=$(python3 -c "print(int(round($t*24)))"); \
  cp out/frames/f$(printf %05d $n).png qa/v_$t.png; done
```

名字里带上秒数。拼图看的话**按文件名排序**（`01_3.png`、`02_20.png`…），
否则 `t100` 会排到 `t3` 前面，你会以为帧错了。

## 依赖

| 要什么 | 本机位置 | 装法 |
| --- | --- | --- |
| Node 22 | `/Users/loonggg/.nvm/versions/node/v22.21.1/bin/node` | 已有 |
| playwright | 同上 `lib/node_modules/playwright`，用软链 | `new_film.sh` 自动做 |
| Chrome | `/Applications/Google Chrome.app` | 已有 |
| ffmpeg / ffprobe | `/opt/homebrew/bin` | 已有 |
| Python 3 | 系统自带 | 只用到标准库 |
| MiniMax key | `~/.config/vertical-explainer/minimax.json` | 已有 |

## 出问题先看

`PAGE ERRORS` 里有 `Cannot read properties of undefined` → 多半是 `story.js` 里少了某个 key（`SCENES`/`TEXT`/`FILM`）。
画面全白 → `drawFox`/`drawTiger` 的 `parts` 没传（`foxParts()` / `tigerParts()`）。
帧数不对 → `TOTAL` 变了，重跑 `make_cues.mjs`，再用新的 `--frames 0:<TOTAL>:24`。
