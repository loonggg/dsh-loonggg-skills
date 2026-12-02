---
name: chuizi-ppt-generator
description: 帮助用户生成锤子科技发布会风格的可视化网页 PPT 与完全可编辑的 16:9 PPTX（深色渐变、玻璃质感卡片、克制红点缀、杂志式版式、原生文本框与形状）。当用户说"生成锤子风格PPT"、"锤子PPT"、"制作锤子风格PPT"或类似需求时调用此 skill。
---

> **运行环境（DSH 插件）**：本技能随 `dsh-loonggg-skills` 插件分发。`{SKILL_DIR}` 指 `skill` 工具返回的 base directory
> （即插件内的 `skills/chuizi-ppt/`）；读取参考文件、运行脚本都从它出发。依赖系统 `python3`（`python-pptx`）与 Playwright（封面截图）。
> 可用工具：`read` / `grep` / `edit` / `write` / `bash` / `web_fetch` / `present`。

# 锤子风格发布会 PPT

保持锤子发布会气质：深色渐变、玻璃质感、克制红、巨大字重、留白和偏执的细节；但不要再做「居中大标题 + 一行副标题」的简单页。新版式从 ppt-master 的 `moments_square` 布局系统借结构，适配成 16:9。

## 视觉语言（保持不变）

- 背景：黑到深灰的 Keynote 渐变，接近 `#1A1A1A → #2D2D2D → #0D0D0D`。
- 文字：纯白或浅灰，正文 `#BDBDBD`。
- 强调色：锤子红 `#E74C3C`，每页只出现一次，占比不超过 12%。
- 卡片：深灰半透明质感（PPTX 用 `#242424` 实色 + `#3F3F3F` 细边框模拟），圆角 24px。
- 字体：全部文字统一 PingFang SC Ultralight（苹方-简 极细体），标题和正文都不加粗，层级靠字号与留白；Windows 回退微软雅黑 Light。
- 一页只说一件事；删掉可有可无的装饰。

## 版式库（借自 moments_square，适配 16:9）

固定 **1600×900 逻辑画布**（PPTX 13.333×7.5 英寸）。每页从下面选一个 layout：

| layout | 结构 | 适合页面 |
|---|---|---|
| `cover` | 左侧超大标题 + 右侧同心圆 + 底部品牌带 | 开场 |
| `statement` | 深色底 + 红色竖线 + 大字判断 + 支撑句 | 一个核心判断 |
| `title_content` | 顶部标题带 + 左侧竖线 + 正文区 + 页脚 | 背景 / 解释 |
| `two_column` | 标题带 + 两张并排卡片 | 对比 / 取舍 |
| `three_row` | 标题带 + 三条带编号的横条 | 三个特性 / 三步 |
| `stats` | 标题带 + 3–4 个超大数字 | 参数 / 数据 |
| `quote` | 超大引号 + 金句 + 署名 | 情怀 / 停顿 |
| `image_center` | 标题 + 居中产品图 + 说明 | 产品细节 |
| `image_full` | 全出血产品图 + 底部标题带 | 产品主视觉 |
| `ending` | 大字收束 + 一句行动 + 品牌带 | 结尾 |

规则：

- 标题带 0–180，正文区 250–750，页脚 830；左轴 96；所有页共用这条网格。
- 不要连续两页用同一种 layout；产品页优先 `image_center` / `image_full`，参数页用 `stats`，三个卖点用 `three_row`。
- `cover` / `statement` / `ending` 居中；`title_content` / `two_column` / `three_row` 保持左轴。
- 文字、卡片、编号、数字、线条全部是原生 PPTX 形状；只有 `image_*` 使用图片。
- 不要整页截图冒充可编辑页。
- 图形按 layout 生成：封面同心圆/光晕、statement 红竖线、内容页页码 ghost、双栏中轴、数据序号 ghost、图片角标、结尾圆环；全部是原生形状，可编辑。

## 构建：可编辑 PPTX + HTML

### 1. 写 `deck.json`

按 `{SKILL_DIR}/assets/deck.example.json` 的结构写 `deck.json`，`style` 设为 `chuizi`。常用字段：

- 通用：`layout`、`kicker`、`step`、`title`、`subtitle`、`body`、`footer`、`accent`（默认 red）
- `two_column`：`left` / `right`，各有 `number`、`title`、`body`
- `three_row`：`items`，每项 `title`、`body`
- `stats`：`stats`，每项 `value`、`label`、`note`
- `quote`：`quote`、`attribution`
- `image_center` / `image_full`：`image`（相对 `deck.json` 的路径）、`caption`
- `cover` / `ending`：`brand`、`footer`

```json
{
  "style": "chuizi",
  "title": "发布会主题",
  "slides": [
    {"layout": "cover", "kicker": "SMARTISAN / 2026", "title": "把一件小事\n做到极致", "subtitle": "一场发布会的核心表达", "brand": "SMARTISAN · 2026"},
    {"layout": "two_column", "title": "两种取舍", "left": {"number": "01", "title": "做多", "body": ["更多功能。", "更高成本。"]}, "right": {"number": "02", "title": "做少", "body": ["更少干扰。", "更接近本质。"]}},
    {"layout": "image_full", "title": "产品就是主角", "image": "product.jpg", "caption": "一张产品图，一页只讲一个细节。"},
    {"layout": "ending", "title": "偏执，\n但值得。", "subtitle": "把这句话留给观众。", "brand": "SMARTISAN · 2026"}
  ]
}
```

### 2. 构建

```bash
python3 {SKILL_DIR}/assets/build_deck.py deck.json --out deck --style chuizi
node {SKILL_DIR}/assets/capture.js deck.html deck-cover.png 1600 900
```

输出：

- `deck.pptx`：16:9 原生可编辑 PPTX，深色渐变背景、卡片、编号、数字、线条都是形状/文本框；
- `deck.html`：同款交互预览，方向键翻页；
- `deck-cover.png`：封面截图，作为成果封面。

### 3. 检查

- 打开 HTML 逐页看：玻璃卡片没有溢出，红点缀没有超过一处，产品图没有被拉变形。
- 打开 PPTX 抽查 2–3 页：文字可直接改、卡片可拖动、图片是独立对象。
- 内容溢出时改 `deck.json` 文案或换 layout，不要把字号缩到看不清。

### 4. 交付

用 `present` 展示 PPTX、HTML 和封面 PNG，说明每页使用的 layout。

## 完成后登记结果

产物确认生成后，调用 `publish_result` 工具，把这次结果收进侧边栏「创作工坊」的「成果」页：

- `skill`：`chuizi-ppt`
- `title`：内容主题，20 字以内
- `summary`：一句话说明（可选）
- `files`：`deck.pptx`、`deck.html`、`deck-cover.png` 的绝对路径

只登记最终产物，不登记中间文件。
