# 导出成片：export_video.py

成片 = 页面在自己的固定时钟上走一遍（`?capture`：不出声、没有按钮；旁白时间线按 manifest 的时长驱动翻页，每跨的镜头运动、片头字幕卡和片尾"完"都在这段时钟里），每帧截下来直接管道进 ffmpeg；最后把每段旁白按页面记下的开始时间、每次翻页的纸声按折页时刻铺到音轨。

```
/usr/bin/python3 export_video.py                      # 全片 → <书名>-旁白版.mp4（项目目录下）
/usr/bin/python3 export_video.py --until 2            # 只到第 2 跨：先试两跨，约 1 分钟
/usr/bin/python3 export_video.py --from 5 --until 9   # 某几跨
/usr/bin/python3 export_video.py --no-sound           # 不加翻页的纸声
/usr/bin/python3 export_video.py --out /tmp/master.mp4   # 母片，再转码成交付片（见"母片与交付片"）
/usr/bin/python3 export_video.py --out /tmp/x.mp4 --fps 30 --size 1920x1080
```

要用 `/usr/bin/python3`（Playwright 只装在它里面）、Chrome、`/opt/homebrew/bin/ffmpeg`；别的机器改脚本顶部的路径。

## 它做了什么

1. 在随机端口起 `http.server` 服务项目目录，打开 `index.html?capture&size=…`，等 `ready` 且 `voice.manifest` 到位。
2. `restart()` 后从时钟 0 开始，每帧 `screenshot(type='jpeg', quality=92)` 写进 ffmpeg 的 stdin（`-f image2pipe -c:v mjpeg` → `libx264 -crf 18 -pix_fmt yuv420p`）。JPEG 每帧约 90 ms，PNG 要 320 ms——别用 PNG。字幕卡是页面里的 DOM，截图自然带着。
3. 每帧读 `voice.done`（最后一跨读完 + `VOICE_HOLD`）决定停；`--until` 时在该跨旁白结束后 0.5 s 停（翻页之前）。
4. 取 `window.__book.voice.log`（每跨 `{ k, startT, seconds, turnT }`，harness 秒；`turnT` 是这跨读完、页面开始折起的时刻），换成视频秒（帧 0 = 时钟 0）：
   - 旁白：每段 `adelay` 到它的 `startT`，`amix` 成一条；
   - 纸声：用 ffmpeg 现做一声 0.5 s 的低频噪声（brown noise，140–900 Hz，淡入淡出，峰值约 −17 dB，比旁白低 15 dB），每次翻页 `asplit` + `adelay` 到 `turnT`，`amix` 成另一条；
   - 两条混合，`apad` 补到视频结束，`-c:v copy -c:a aac -shortest -movflags +faststart`。

时长 = 3.2（开场 + 字幕卡）+ Σ(1.2 + 旁白 + 0.8 + 翻页 3.1) + 4（"完"）≈ 旁白总长 + 5 s × 跨数。13 跨 233 s 旁白 → 约 5 分，9,000 帧，录制约 8 分钟；30 跨、每跨 15 s 的旁白 → 约 10 分钟，18,000 帧，录制约 18 分钟。

## 母片与交付片

远景清楚以后纸纹铺满整个画面，`-crf 18` 的母片约 27 Mbps，5 分钟就有 1.1 GB（样书 13 跨实测 1,111 MB；远景还被虚化的旧版是 458 MB）。用户在意成片的大小，所以母片只留在 `/tmp`，交给他的是转码后的一份。CRF 22 的画面和母片看不出差别（裁一块按 100 % 比过），体积减半：

```
/usr/bin/python3 export_video.py --out /tmp/master.mp4        # 母片
/opt/homebrew/bin/ffmpeg -i /tmp/master.mp4 -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -c:a copy -movflags +faststart "<书名>-旁白版.mp4"
```

5 分 22 秒的样片转码约 2 分钟，转完 579 MB；19 跨的《三毛流浪记》（5 分 58 秒）646 MB。交付片大约每分钟 100 MB（母片每分钟 200 MB）：30 跨、10 分钟的书交付片约 1.1 GB，转码约 4 分钟。要压体积就改这一步的 CRF（发微信用 26），不要去动导出脚本、镜头或纸纹：画面的清楚是用户验收过的。

## 导出后核对

```
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height,r_frame_rate -of default=nw=1 成片.mp4
ffmpeg -i 成片.mp4 -af silencedetect=noise=-50dB:d=0.8 -f null - 2>&1 | grep -o "silence_\(start\|end\): [0-9.]*"
```

- 视频流 1920×1080 30 fps，音频流 aac，时长 = 帧数 / 30。
- 静音表读法：开头静音到 3.3 s（字幕卡期间），然后是第一段旁白；每段旁白结束后的静音里有一个约 0.5 s 的缺口——那就是翻页的纸声，位置比导出脚本打印的旁白起点早约 5 s（读完 0.8 s 后折页）；最后一页读完静音到片尾。
- 抽四帧看：1.6 s 有书名字幕卡，某一跨中段镜头比开头略近，翻页后的下一跨构图略有平移，最后一页读完出现"完"。画面里没有"听故事 / 旁白"按钮（`.capture` 的隐藏规则要盖过 `body.voiced …` 的显示规则）。

## 常见问题

- **导出脚本一直不动**：页面报错时 `wait_for_function` 会等到 90 s 超时；先用 `check_page.py 项目目录 /tmp/f.png "capture" 3.2` 看有没有 page error。
- **音画错位**：`clock0` 不是 0（`restart()` 后没 `step(0)`），或者页面在录制中被别的标签页抢了帧——脚本在 `restart` 之后先 `step(0)` 读 `clock0`，所有 `adelay` 都减它。
- **`--until` 没提前停**：旁白开着时页面会在读完 0.8 s 后自动翻页，所以停止条件是"该跨旁白结束后 0.5 s"，不是"+4 s"。
- **纸声太响 / 听不见**：改脚本里 `volume=0.55`；目标是比旁白的平均电平低约 10 dB。
- **没有纸声**：`voice.log` 里没有 `turnT`（翻页不是自动发生的，例如 `?mute` 或手动调 `go()`）；导出时让旁白开着。
- **成片有 1 GB 多**：这是母片的正常大小（见"母片与交付片"），转成 CRF 22 再交付；别把 1 GB 的母片直接交给用户。
