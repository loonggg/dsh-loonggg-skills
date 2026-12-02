# 旁白：MiniMax 语音合成 + 读完自动翻页

旁白是"每跨一段 mp3 + 一个写好时长的 manifest"，页面按 manifest 播放并在播完后翻页；成片导出用同一个 manifest 走时钟。所有合成逻辑在 `narrate.mjs`，一般不用改。

## 1. Key

- 到旁白这一步再向用户要 MiniMax 的 API Key（`sk-api-…`，国内平台 platform.minimaxi.com 的"接口密钥"）。用户可能给错成 GroupId（一串纯数字）：拿它试一段 `--sample`，返回 `1004` 就是 key 不对或不是 key。
- 放进 `~/.zshenv`：`export MINIMAX_API_KEY="…"`（用户自己的 WeRead key 就是这么放的，新开的 shell 和你都能读到）。也可以让用户自己写进 `~/.zshenv` 后回一句"好了"，这样 key 不进聊天记录。Key 永远不进项目目录、不进代码。
- **不要带 GroupId**：国内端点 `https://api.minimaxi.com/v1/t2a_v2` 只靠 `Authorization: Bearer <key>` 鉴权；带上不匹配的 `?GroupId=` 会报 `1004 token not match group`。脚本只在 `MINIMAX_GROUP_ID` 有值时才带它。
- 脚本先试国内端点，鉴权失败再试国际端点 `https://api.minimax.io`（两张平台的 key 不通用）。

## 2. 合成

```
node narrate.mjs                      # 没录过的页，和录过之后文字改了的页；其余保留。写 audio/manifest.json
node narrate.mjs --force              # 全部重录
node narrate.mjs --only 3,9           # 只处理这几跨（加 --force 才重录文字没改的）
node narrate.mjs --sample             # 4 个候选音色各读第一页的前 60 字 → audio/samples/
node narrate.mjs --voice "Chinese (Mandarin)_Humorous_Elder" --force
node narrate.mjs --placeholder        # 没有 key 时用 macOS `say` 顶替，把整条链路跑通
```

- 读的内容：**只读正文**（`spoken()` 把一页的几行连成一段）。标题只印在文字面板上，不读——读者提过"每翻一页先读标题再读正文，没必要，直接读正文更好"。"——"换成"……"（合成器把它读成停顿；"咚……咚……咚"实测是三声清楚分开的鼓点）。
- 默认：模型 `speech-2.8-hd`，语速 0.9（3–6 岁听得舒服；1.0 偏快），`language_boost: 'Chinese'`，mp3 32 kHz 单声 128 kbps。
- 音色（`voice_id`，大小写和空格要原样）：默认 `Chinese (Mandarin)_Kind-hearted_Antie`（和善阿姨）；候选 `Chinese (Mandarin)_Humorous_Elder`（幽默老者，老爷爷讲故事）、`Chinese (Mandarin)_Warm_Bestie`、`Chinese (Mandarin)_Gentleman`；完整列表在 MiniMax 文档 "System Voice ID List"。英文书用 `English_expressive_narrator` 一类。
- 响应：`data.audio` 是 hex 编码的 mp3；`base_resp.status_code` 0 为成功（1004 鉴权失败，1002/1039 限流，2013 参数错）。脚本用 ffprobe 量每段时长写进 manifest，连书的标题一起（`title`）。
- 顺序请求，两次之间隔 5.5 秒：账号每分钟只允许约 12 次请求。被限流时脚本会等 15 秒、30 秒……再试（最多 6 次），所以一本 30 跨的书一次命令录完（约 3 分钟），不要并发，也不必分批。`manifest.json` 每录完一页就写一次，中途断了再跑会接着录。
- manifest 里每段记着那段文字的指纹（`text`）：改了 `story.js` 的一行再跑，只有那一页重录；换了音色、模型或语速则整本重录。

**流程建议**：先用 `--sample` 出 4 段给用户挑；不等用户也先用默认音色把全书录了（换音色只需 `--voice … --force`，1 分钟）。

## 3. 核对读音

本机 Whisper 能把每段转写回来（`~/.f5-venv/bin/python scripts/verify_narration.py 项目目录`——它要的是 `~/.f5-venv` 里的 transformers，不是 `/usr/bin/python3`；模型 `openai/whisper-large-v3-turbo`）。比对时**只差同音字算通过**（世/事、筋斗/金斗、猢狲/狐孙、悟/物都是 Whisper 的选字，不是读错）；漏句、多句、读错多音字（"行""xíng / háng"、"长"）才要改——改法是在 `spoken()` 里给那个词注音，或换措辞。

## 4. 页面里怎么播（scene.js 的 VOICE 一段，一般不动）

- 启动时 `fetch('audio/manifest.json')`，有就为每跨建一个 `<audio>`，页面加 `voiced` class（显示"听故事"和"旁白"标签）；没有就什么也不发生（一本安静的书）。
- **浏览器不允许没有点击就出声**，所以第一次点击或按键才 `arm()`：之后每次 `opened(k)`（一跨立稳）后 `VOICE_DELAY` 秒开始读；`ended` 后 `VOICE_PAUSE` 秒 `go(k + 1)`。手动翻页会先 `stopVoice()`。
- 用 `click` 而不是 `pointerdown` 来 arm：pointerdown 时把"听故事"按钮藏起来，同一次点击就落空。
- 在翻页/旁白标签上点击不立刻开读（它们各自处理）。
- 右上角"旁白：开/关"：关 → 停；开 → 当前页从头读。`?mute` 启动就不出声。
- 录制成片（`?capture`）：不出声，`startVoice` 改为在 harness 时钟上记 `startT / endT`，到点自动翻页，并把 `{ k, startT, seconds }` 记进 `window.__book.voice.log`，最后一跨读完 `VOICE_HOLD` 秒后 `done = true`。导出脚本只认这个 log。

## 5. 时序常量

| 常量 | 默认 | 含义 |
|---|---|---|
| `VOICE_INTRO` | 3.2 s | 打开书、零件立起之后开始读第一跨 |
| `VOICE_DELAY` | 1.2 s | 翻到新一跨、立稳之后开始读 |
| `VOICE_PAUSE` | 0.8 s | 读完到翻页 |
| `VOICE_HOLD` | 4 s | 最后一页读完到成片结束 |

一跨大约 = 1.2 + 旁白 + 0.8 + 翻页 3.1 ≈ 旁白 + 5 秒；13 跨 20 秒的旁白，成片约 5 分 20 秒。
