// One-off (idempotent) adaptation of the upstream loonggg/skills bundle for DSH.
//
// The upstream skills were written for Claude Code, so their bodies point at
// ~/.claude/skills/<dir>/... . In DSH the `skill` tool reports a base directory
// instead, so every path is rewritten to {SKILL_DIR}; the same convention the
// dsh-llm-wiki bundle already uses. The script also gives `moji` the
// frontmatter DSH requires (upstream ships it without one).
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const NOTE = [
  '> **运行环境（DSH 插件）**：本技能随 `dsh-loonggg-skills` 插件分发。`{SKILL_DIR}` 指 `skill` 工具返回的 base directory',
  '> （即插件内的 `skills/<目录>/`）；读取参考文件、运行脚本都从它出发，不要使用 `~/.claude/skills/...` 这类旧路径。',
  '> 可用工具：`read` / `grep` / `edit` / `write` / `bash` / `web_fetch` / `present`。',
].join('\n')

const MOJI_FRONTMATTER = `---
name: moji
description: 墨迹手绘风格信息图生成器。把文字内容转成 16:9 的墨迹手绘信息插图（PNG）：纯白背景、黑色手绘线条、墨迹 IP 角色参与核心动作、稀疏中文标注。当用户说"墨迹图"、"墨迹插图"、"moji"，或需要把手绘风格的信息结构画成一张图时触发此 skill。
user_invocable: true
---
`

const SKILLS = ['chuizi-ppt', 'ted-ppt', 'html-slideshow-to-pptx', 'ink-card', 'moji', 'redpage-card']
const TEXT = new Set(['.md', '.js', '.html', '.json', '.txt'])

const GLOBAL_FALLBACK =
  '本机若已有全局 `playwright` 与 Chromium（`npm root -g` 下可见），可跳过安装：`assets/capture.js` 找不到本地依赖时会自动回退到全局安装。'

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(path)
    else if (entry.isFile() && TEXT.has(extname(entry.name))) yield path
  }
}

function splitFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (!match) return { frontmatter: '', body: text }
  return { frontmatter: match[0], body: text.slice(match[0].length) }
}

for (const dir of SKILLS) {
  const base = join(ROOT, 'skills', dir)

  for await (const file of walk(base)) {
    let text = await readFile(file, 'utf8')
    const before = text

    text = text.split(`~/.claude/skills/${dir}/`).join('{SKILL_DIR}/')
    text = text.split(`~/.claude/skills/${dir}`).join('{SKILL_DIR}')
    text = text.replace('node $SKILL_DIR/scripts/convert.js', 'node {SKILL_DIR}/scripts/convert.js')
    text = text.replace(
      'SKILL_DIR=".claude/skills/html-slideshow-to-pptx"',
      '# 把 {SKILL_DIR} 换成技能的实际目录（skill 工具的 base directory）',
    )

    if (file === join(base, 'SKILL.md')) {
      if (dir === 'moji' && !text.startsWith('---')) text = MOJI_FRONTMATTER + text

      text = text.replace(
        'cd {SKILL_DIR} && npm install && npx playwright install chromium\n```',
        `cd {SKILL_DIR} && npm install && npx playwright install chromium\n\`\`\`\n\n${GLOBAL_FALLBACK}`,
      )
      text = text.replace(
        '需要 `pptxgenjs`、`sharp`、`playwright` npm 包。如果当前目录没有，先安装：',
        '需要 `pptxgenjs`、`sharp`、`playwright` npm 包。如果当前目录没有，先安装：',
      )

      const { frontmatter, body } = splitFrontmatter(text)
      if (!body.includes('运行环境（DSH 插件）')) {
        text = frontmatter + `\n${NOTE}\n\n${body.replace(/^\n+/, '')}`
      }
    }

    if (text !== before) {
      await writeFile(file, text, 'utf8')
      console.log(`adapted ${file.slice(ROOT.length + 1)}`)
    }
  }
}
