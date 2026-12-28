# dsh-loonggg-skills

把 **15 个开源 skill**（6 个来自 [github.com/loonggg/skills](https://github.com/loonggg/skills)，9 个本地：`redpage`、`xhs-poster`、`minicharts`、`magazine-poster`、`video-news`、`ganhuo-video`、`reel-animate`、`narrated-popup-book`、`idiom-papercraft-film`）打包成一个 DeepSeek Harness 插件，并在侧边栏新增一个「创作工坊」面板。

- **技能全部内置**：安装插件即注册 15 个技能，模型可以按触发词自动使用，也可以手动 `skill` 调用。
- **侧边栏可直接浏览**：面板里能搜索、看完整 `SKILL.md`、复制触发词或开场提示语，一键开新会话。
- **全部成果分页**：技能完成后自动登记产物，面板「成果」页每页 20 条，可翻页查看全部记录。
- **不改动用户自己的技能目录**：通过独立的 `@deepseek-ai/dsh-skill-filesystem` provider 挂载本包内的 `skills/`。

## 安装

这个包是标准的 DSH bundle，也是一个 npm 包。安装后侧边栏出现「创作工坊」，并注册 15 个技能。

### 方式一：在 DSH 里直接装（推荐，不碰终端）

1. 打开 DSH 的「插件」页，点「添加插件」。
2. 安装地址填：

```text
https://github.com/loonggg/dsh-loonggg-skills
```

3. 安装完成后，在插件列表启用「创作工坊」，刷新或重启 DSH。

当前 DSH 版本的「添加插件」若只接受包名，用下面的 CLI 方式。

### 方式二：CLI 最短命令

```bash
dsh plugin --profile desktop add github:loonggg/dsh-loonggg-skills
```

`--profile desktop` 是 DSH 的全局参数，不能省；Web 版把 `desktop` 换成自己的 profile 名。

### 方式三：从本地目录安装（离线 / 内网）

1. 解压 `dsh-loonggg-skills-2.24.1.tgz`，得到 `package/` 目录。
2. 打开 DSH 的「插件」页，点「添加插件」，选择这个目录。
3. 在插件列表里启用「创作工坊」，刷新或重启 DSH。

也可以直接：

```bash
tar -xzf dsh-loonggg-skills-2.24.1.tgz
dsh plugin --profile desktop add "$PWD/package"
```

### 方式四：插件索引（适合长期跟进版本）

在「插件 → 实验性插件 → Custom plugin indexes」添加：

```text
https://loonggg.github.io/dsh-loonggg-skills/index.json
```

之后可以在「发现」里看到「创作工坊」，有新版本时点更新即可。首次仍然要手动加一次索引，所以它不是首次安装的最短路径。

插件本身没有 npm 依赖；技能运行需要的 Playwright、ffmpeg、Python、MiniMax key 等，按对应技能的说明单独安装。

## 内置技能

| # | 目录 | 技能名 | 能力 | 触发词示例 |
|---|------|--------|------|-----------|
| 1 | `html-slideshow-to-pptx` | `html-slideshow-to-pptx` | 解析 HTML 幻灯片，逐页重建并转成高清 PPTX | 网页转PPTX、HTML 转 PPTX |
| 2 | `chuizi-ppt` | `chuizi-ppt-generator` | 锤子发布会风格，杂志式版式，输出 16:9 可编辑 PPTX + HTML | 生成锤子风格PPT、锤子PPT |
| 3 | `ted-ppt` | `ted-ppt-generator` | TED 叙事 + 杂志式版式，输出 16:9 可编辑 PPTX + HTML | 生成 TED 风格PPT、TED PPT |
| 4 | `ink-card` | `ink-card` | 墨图 / 活力图 / 赤图 / 杂志图四种信息长图 | 墨图、活力图、赤图、杂志图 |
| 5 | `redpage-card` | `redpage-card` | 一个观点一张黑红漫画分页卡片 | 分页观点图 |
| 6 | `redpage` | `redpage` | 1920×1080 横版单屏高密度信息图，奶油纸底 + 红黑报纸版式 | 横向页图、页图 |
| 7 | `xhs-poster` | `xhs-poster` | 3:4 竖版卡片系列，逐字保留原文、章节连续、每页填满；原文带截图/GIF 可走图文混排（GIF 抽帧、图宽分档、按留白调分页） | 小红书海报、小红书图文、图文混排 |
| 8 | `minicharts` | `minicharts` | 54 种手绘图表，把数据画成真实物件，输出可交互 HTML；详情页列出全部类型，点类型直接开新会话 | 手绘图表、Minichart、图表画成实物 |
| 9 | `moji` | `moji` | 16:9 墨迹手绘风格信息插图 | 墨迹图、墨迹插图 |
| 10 | `magazine-poster` | `magazine-poster` | 1400 宽杂志长图，紧凑多栏排版，高度随内容增长，信纸色、超大标题、单色高亮 | 杂志海报、Magazine Layout、信纸色海报 |
| 11 | `video-news` | `video-news` | AIHOT 取新闻 + 炸了体写稿 + caption-news 出片，1920×1080 字幕新闻 | 视频：24 小时、视频：今日 AI 日报、新闻短视频 |
| 12 | `ganhuo-video` | `ganhuo-video` | lemo-opuscar 风格 + MiniMax 旁白 + 字幕锚点，16:9 干货短片 | AI 视频干货、做条讲解视频、干货视频 |
| 13 | `reel-animate` | `reel-animate` | 1080×1620 竖屏；animate 的 7 种画风、独立文字层、时间轴合成 | 竖屏动画、reel-animate、竖屏讲解 |
| 14 | `narrated-popup-book` | `narrated-popup-book` | 纸艺立体书：3D 翻页、每跨弹起零件、MiniMax 旁白读完自动翻页，导出带片头片尾和纸声的 MP4 | 立体书、立体绘本、纸艺动画、绘本动画视频、睡前故事视频 |
| 15 | `idiom-papercraft-film` | `idiom-papercraft-film` | 成语纸艺动画：卡纸木偶、分层纸舞台、缓慢推镜、MiniMax 旁白与字幕，90–110 秒 1080×1440 成片 | 成语动画、成语故事短片、纸艺动画、剪纸风动画、狐假虎威那种 |

## 常用技能

打开面板默认进入「常用」筛选，先只展示预先钉好的几个技能，不再一上来铺满 15 张卡。

- 预置：成语纸艺动画、立体书、AI 新闻视频、小红书海报、锤子 PPT、TED PPT、手绘图表、横向页图。
- 每张卡片右上角有星标，点一下加入 / 移出常用；详情页也有「设为常用」。
- 选择保存在本机浏览器里，下次打开仍然生效。
- 点「全部」查看所有技能；常用为空时可以一键跳到全部。

## AI 新闻视频怎么用

卡片上有四个入口，点哪个就把对应范围的新闻带进新会话：

- **最近 24 小时**：AIHOT 24 小时精选，通常 10 条，适合做每日热点回顾。
- **今日 AI 日报**：AIHOT 日报，通常 12 条，按当日栏目写稿。
- **最近一周**：AIHOT 7 天精选，10 条。
- **自定义清单**：把你自己整理的新闻条目贴进会话；只使用你给的条目，不补新闻。

选完入口后补上正文或清单，直接发送即可。提示语会自动加载 `video-news`，并走「取新闻 → 炸了体写稿 → 字幕新闻出片」三段。

## 使用

1. 侧边栏点击「创作工坊」图标。
2. 搜索或按分类筛选，点卡片查看完整说明。
3. 点「在会话里开始」会新开一个会话，并把开场提示语放进输入框；提示语会明确要求加载当前卡片的 skill id，避免调错技能。补上正文、链接或文件路径即可。
4. 「多风格信息长图」卡片上有四个风格按钮：墨图、活力图、赤图、杂志图。点哪个就用哪种风格开新会话；详情页也能切换风格并预览对应的开场提示语。
5. 「手绘图表」详情页按 7 组列出 54 种图表，点任意一个类型，直接用该类型开新会话。
6. 切到「成果」页查看全部结果：每页 20 条，可翻页；缩略图、标题、技能与风格、时间；点开可看大图、文件列表和原路径。
7. 也可以直接在会话里说触发词，模型会通过 `skill` 工具加载对应技能。

## 成果页

15 个技能的 `SKILL.md` 末尾都加了一步「完成后登记结果」：产物最终确认后，模型调用 `publish_result` 工具。

- 结果存放在 `~/.dsh/loonggg-skills/results/`，全局共享，不跟工作区绑定。
- 每个结果会复制产物、生成封面缩略图（有 `sharp` 时），并记录标题、技能、风格、时间和原路径。
- 全部结果保留在索引里，面板按每页 20 条分页；也可以在详情页手动删除。
- 图片走本机只读接口预览；点详情页的图片可全屏放大，支持左右切换、Esc / 点背景关闭，也可从放大层打开原图。
- HTML / PPTX 只登记文件和路径，不在面板内嵌预览（避免在应用同源下执行产物 HTML）。
- 详情标题右侧的「打开所在文件夹」会在访达 / 资源管理器中定位原文件；原文件不在时打开结果副本目录。
- 接口仅监听本机，并校验 `Origin` / `Sec-Fetch-Site`；只提供图片字节与 JSON，不接受跨站请求。

## 对上游 skill 做的适配

上游技能原本按 Claude Code 的约定编写，本插件只做了必要的运行环境适配：

- 正文里的 `~/.claude/skills/<name>/...` 改为 `{SKILL_DIR}/...`，其中 `{SKILL_DIR}` 是 `skill` 工具返回的 base directory。
- 每个 `SKILL.md` 顶部加了一段 DSH 运行环境说明（可用工具、路径约定）。
- `moji` 上游没有 YAML frontmatter，补上了 `name` / `description`（DSH 发现技能所必需）。
- 三个卡片技能的 `assets/capture.js` 增加全局 Playwright 回退：找不到本地 `node_modules/playwright` 时，自动使用 `npm root -g` 下的全局安装。

技能正文、参考文档、模板和脚本均保留上游内容，未改动创作规则。

## 依赖

| 技能 | 依赖 | 说明 |
|------|------|------|
| `ink-card` / `redpage-card` / `redpage` / `moji` / `magazine-poster` | Playwright + Chromium | 优先用技能目录内的 `node_modules`；没有则回退到全局安装。本机已全局安装 Playwright 与 Chromium 时开箱即用。 |
| `html-slideshow-to-pptx` | `pptxgenjs`、`sharp`、`playwright` | 在会话的工作目录执行 `npm install pptxgenjs sharp playwright`，或用 `NODE_PATH=$(npm root -g)` 复用全局安装。 |
| `ted-ppt` / `chuizi-ppt` | python-pptx + Playwright | PPTX 原生文本框/形状；用系统 `python3`，缺依赖时 `pip install python-pptx`；封面截图用全局 Playwright。 |
| `xhs-poster` | Python 3.9+、weasyprint、pymupdf；图文混排另需 Pillow（GIF 抽帧） | 用系统 `python3`；缺依赖时 `pip install weasyprint pymupdf pillow`。 |
| `minicharts` | Python 3、Chrome | `check.py` 用本机 Chrome 无头截图；插件内已加 `--no-sandbox` 适配。 |
| `chuizi-ppt` / `ted-ppt` | 无 | 只生成 HTML。 |

如需给卡片技能装本地依赖：

```bash
cd <插件目录>/skills/ink-card && npm install && npx playwright install chromium
cd <插件目录>/skills/moji && npm install
cd <插件目录>/skills/redpage-card && npm install
cd <插件目录>/skills/redpage && npm install && npx playwright install chromium
cd <插件目录>/skills/magazine-poster && npm install && npx playwright install chromium
# xhs-poster 用 Python 依赖：
python3 -m pip install weasyprint pymupdf
```

## 目录结构

```
dsh-loonggg-skills/
├── package.json          # dsh.bundle + dsh.client 声明
├── cordis.patch.yml      # 技能 provider 行 + UI 行
├── index.js              # Host 半端（无行为）
├── client.js             # 浏览器半端：侧边栏图标 + 面板（由 tools/build.mjs 生成）
├── icon.svg              # 插件管理器 / 设置页图标
├── locale/{en,zh}.json   # 插件标题与描述
├── skills/               # 15 个技能（上游内容 + 路径适配）
└── tools/
    ├── skills.mjs        # 面板展示用的技能元数据
    ├── client.template.js
    ├── build.mjs         # 生成 client.js
    └── adapt-skills.mjs  # 上游技能路径适配脚本（可重复执行）
```

## 修改技能后

编辑 `skills/<name>/SKILL.md` 后重新生成面板内的说明文本：

```bash
node tools/build.mjs
```

技能本体由文件系统 provider 实时读取，改正文不需要重新安装；但面板里的「完整说明」是构建时注入的副本，需要重新构建并重启 DSH 才会更新浏览器代码。

## 许可

上游技能与本文档遵循上游仓库的 MIT License，见 [LICENSE](./LICENSE)。技能作者：非著名程序员。


## 任务看板

「创作工坊」的「任务面板」页会只读扫描最近的 DSH 会话日志，把 `todo`、进度、阻塞和交付物整理成看板。

- 布局保持原来的横向看板：**五个状态列横向排列**（待处理 / 进行中 / 阻塞 / 待验收 / 已完成），**每个状态列内的任务卡片纵向排列**。
- 卡片保留原有横向结构：标题、状态、工作区、AI 反馈时间、进度条、步骤/需求、阻塞、交付物、打开来源、ⓘ 详情、复制摘要等都在卡片上，不折叠、不隐藏；左侧「验收」按钮保留。
- 任务完成后有交付物时进入「待验收」，验收后进入「已完成」；没有交付物的完成会话直接进入「已完成」。验收可以点卡片左侧「验收」、详情抽屉底部「验收」，或把卡片拖到已完成列。
- 每列默认显示：已完成 10 条、其它状态 20 条，超出时显示「再显示 N 条」按钮；已完成列头部仍有「查看全部已完成」抽屉。
- 卡片按「AI 最后反馈时间」倒序排列：取该会话最后一条带文本的 assistant 回复时间；没有文本回复时回退到最后一次 turn 结束时间。手动任务按更新时间排。
- 改状态有两种方式：拖动卡片到另一个状态列（带拖拽预览与落点高亮），或用卡片底部「移到」下拉框。改完立即生效并写入 localStorage，同时刷新悬浮窗。
- 顶部「需要你介入」条列出待验收与阻塞任务，点开回到来源会话。
- 只读扫描，自动排除：已归档的会话（以 `~/.dsh/storages/workspace.json` 的 `archivedSessionIds` 为准）、子代理会话、没有任何用户消息的空会话。
- 支持搜索、工作区筛选、状态筛选、复制摘要；每 20 秒自动刷新。
- 任务面板是默认页，排在灵感风暴、工作流、成果之前。
- 右上角「悬浮」开关控制全局悬浮窗是否在侧边栏、会话页和其它插件页显示，默认关闭。悬浮窗默认停靠在右下角，展开时向左上方生长、收起回到原来的右下角锚点；拖动胶囊或面板标题栏可换位置并记住，双击面板标题栏回到默认位置。
- 支持手动新建任务、编辑、删除；手动任务点击后新建会话，自动匹配技能并把内容改写成可执行指令。
- 扫描范围：最近 90 天内的会话目录，最多 80 个文件；不修改任何会话文件。

## 更新日志

### 2.24.2

- 任务面板：排除已归档会话、子代理会话和空会话。
- 任务面板：保留五个状态列与验收按钮，修复验收只写 accepted 却不移动卡片的问题；验收后正确移到已完成。
- 任务面板：保持五列横向看板与卡片横向结构，列内卡片纵向排列；每列超过默认条数可展开更多。
- 任务面板：分组内按 AI 最后反馈时间倒序排列，卡片 meta 显示 AI 反馈时间。
- 任务面板：改状态支持拖拽（带拖拽预览与落点高亮）和卡片内「移到」下拉框两条路径，修复旧版原生拖拽时常失效的问题。
- 悬浮窗：改为右下角锚点，展开/收起不再漂移；拖动与双击复位保留。
- 悬浮窗：由任务面板右上角的「悬浮」开关控制显示与隐藏，去掉含义不明的「整页 / 悬浮」分段按钮；修复任务面板与悬浮窗互相触发写入的死循环。