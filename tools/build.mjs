// Generates client.js by injecting skill bodies into tools/client.template.js.
//
// Run after editing a bundled SKILL.md:  node tools/build.mjs
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ROOT, loadSkills } from './skills.mjs'

const skills = await loadSkills()
const template = await readFile(join(ROOT, 'tools', 'client.template.js'), 'utf8')

if (!template.includes('__SKILLS__')) throw new Error('client.template.js lost its __SKILLS__ marker')

const output = template.replace('__SKILLS__', JSON.stringify(skills, null, 2))
await writeFile(join(ROOT, 'client.js'), output, 'utf8')

console.log(`client.js: ${skills.length} skills, ${output.length} bytes`)
