#!/usr/bin/env node
// Screenshot helper bundled with the loonggg/skills card skills (ink-card,
// moji, redpage-card). It resolves Playwright from the skill's own
// node_modules first, then from the global npm root, so a machine that already
// has Playwright and Chromium can capture without a local install.
const path = require('path');

function loadPlaywright() {
  try {
    return require('playwright');
  } catch {
    /* fall through to the global install */
  }
  try {
    const { execFileSync } = require('child_process');
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const root = execFileSync(npm, ['root', '-g'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (root) return require(path.join(root, 'playwright'));
  } catch {
    /* fall through to the diagnostic below */
  }
  console.error(
    [
      'Playwright not found for this skill.',
      'Install it once with:',
      '  cd <skill dir> && npm install && npx playwright install chromium',
      'or install it globally:',
      '  npm install -g playwright && npx playwright install chromium',
    ].join('\n'),
  );
  process.exit(1);
}

async function main() {
  const args = process.argv.slice(2);
  const htmlPath = args[0];
  const outputPath = args[1];
  const width = parseInt(args[2]) || 1200;
  const heightArg = args[3];
  const fullpage = heightArg === 'auto' || heightArg === 'fullpage' || args[4] === 'fullpage';
  const height = parseInt(heightArg) || 1600;

  if (!htmlPath || !outputPath) {
    console.error('Usage: node capture.js <html> <png> [width] [height|auto]');
    process.exit(1);
  }

  const { chromium } = loadPlaywright();

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setViewportSize({ width, height: fullpage ? 800 : height });

  const fileUrl = 'file://' + path.resolve(htmlPath);
  await page.goto(fileUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  if (fullpage) {
    await page.evaluate(() => document.fonts.ready);
    const bodyHeight = await page.evaluate(() =>
      Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
    );
    await page.setViewportSize({ width, height: bodyHeight });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.resolve(outputPath),
      type: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height: bodyHeight },
    });
  } else {
    await page.screenshot({
      path: path.resolve(outputPath),
      type: 'png',
      clip: { x: 0, y: 0, width, height },
    });
  }

  await browser.close();
  console.log('OK: ' + path.resolve(outputPath));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
