---
name: redpage
description: 横向页图生成器：把文字内容做成 1920×1080 横版单屏高密度信息图（PNG），奶油纸底 + 红黑点睛的报纸数据版式（粗宋标题、黑体正文、发丝细线、大数字牌、图表与脚注），信息饱和、适合电脑屏幕全屏观看。当用户说"横向页图"、"页图"、"横版图"、"横屏图"、"redpage"，或要求生成适合电脑观看的横版信息图、单屏总结图、数据盘点图时，务必使用此 skill。内容装不下时自动拆分为多张页图。
version: "1.0.0"
user_invocable: true
---

> **运行环境（DSH 插件）**：本技能随 `dsh-loonggg-skills` 插件分发。`{SKILL_DIR}` 指 `skill` 工具返回的 base directory
> （即插件内的 `skills/<目录>/`）；读取参考文件、运行脚本都从它出发，不要使用 `~/.claude/skills/...` 这类旧路径。
> 可用工具：`read` / `grep` / `edit` / `write` / `bash` / `web_fetch` / `present`。

# redpage — 横向页图生成器

将文字内容转化为 **1920×1080 横版单屏高密度信息图**（PNG）。奶油纸底 + 红黑点睛的报纸数据版式：粗宋大标题、黑体正文、发丝细线、章节序号、架构图、大数字牌、去轴条形图与脚注系统。信息饱和、密而有序，专为电脑屏幕观看设计。

作者：非著名程序员

## 输入

- 直接粘贴的文字内容
- URL（自动抓取）
- 文件路径

## 执行流程

### Step 1：获取内容

- URL → WebFetch 抓取
- 粘贴文字 → 直接使用
- 文件路径 → Read 读取

### Step 2：读取参考文件

以下路径中的 `{SKILL_DIR}` 指 `skill` 工具返回的 base directory（即插件内的 `skills/redpage/`）；不要写死本机路径，也不要盲写 `~/.claude/...`：

1. `{SKILL_DIR}/references/design.md` — 设计指南（核心：布局模式、字号体系、自检清单）
2. `{SKILL_DIR}/assets/template.html` — 基础模板（字体、grain 滤镜、署名栏）

### Step 3：策划内容预算

这种版式的本分是**装满信息**。先把内容里所有可用的东西都挖出来：

1. **核心命题**（大标题）+ 英文副题
2. **章节化**：把内容组织成 2-4 个带序号的章节（01/02…）
3. **挖数据**：把内容中的数字、对比、比例做成大数字牌或条形图；没有现成数字时，可提炼「要点数量」「步骤数」等结构性数字（示意数据须标注）
4. **补注脚**：注意事项、来源、英文括注都上脚注系统
5. 目标 **≥ 30 个信息单元**、留白 ≤ 15%。删内容只因冗余，不因空间不够；实在装不下才**拆成多张页图**（`{name}_横向页图_01.png`…）

### Step 4：组装画幅骨架，写 HTML

按 design.md 的画幅骨架（页眉 + 左栏主叙事 62% + 右栏数据 30% + 页脚）和组件库（章节头、模块卡、大数字牌、去轴条形图、对比框、脚注…至少用 5 种）组装页面，CSS + HTML 写入模板的 `{{CUSTOM_CSS}}`、`{{CONTENT_HTML}}`、`{{MASTHEAD_RIGHT}}`、`{{SOURCE_LINE_TEXT}}` 插槽。

HTML 写入 `/tmp/redpage_{name}.html`，`{name}` 为内容核心概念（中文，无标点，≤20 字）。

### Step 5：自检

按 design.md 末尾的自检清单逐项检查，不通过则修改后重查。特别确认：**在 1920×1080 内无溢出、无滚动条**。

### Step 6：截图

```bash
node {SKILL_DIR}/assets/capture.js /tmp/redpage_{name}.html ~/Downloads/{name}_横向页图.png 1920 1080 fullpage
```

多页时逐页截图，注意 HTML 也要按页拆分（`/tmp/redpage_{name}_01.html`…）。

### Step 7：展示

用 Read 读取生成的 PNG 展示给用户，并告知文件路径。

## 依赖（自带，独立运行，不依赖其他 skill）

- Playwright（Chromium）— skill 自带 `package.json` 与 `assets/capture.js`
- 模板引用 Google Fonts（Noto Serif SC、DM Sans）

首次使用或迁移到新机器时安装依赖：
```bash
cd {SKILL_DIR} && npm install && npx playwright install chromium
```

本机若已有全局 `playwright` 与 Chromium（`npm root -g` 下可见），可跳过安装：`assets/capture.js` 找不到本地依赖时会自动回退到全局安装。

## 完成后登记结果

产物确认生成后，调用 `publish_result` 工具，把这次结果收进侧边栏「创作工坊」的「成果」页：

- `skill`：`redpage`
- `title`：内容主题，20 字以内
- `summary`：一句话说明（可选）
- `files`：本次生成的所有 PNG 绝对路径

只登记最终 PNG，不登记中间 HTML 或临时文件。
