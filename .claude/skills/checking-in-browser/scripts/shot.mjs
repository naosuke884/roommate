#!/usr/bin/env node
// ローカルの開発サーバーのページを headless Chromium で開き、スクリーンショットを撮る。
// root の devDependency の playwright-core を使うので、Chromium はその版のものを入れておく
// (`npx playwright-core install chromium`。dev container では dx 経由で動かす)。
// ページのエラー・console.error・console.warn は stderr に出す。
//
// CLI:
//   node .claude/skills/checking-in-browser/scripts/shot.mjs <url> <out.png> [--width 1280] [--height 800] [--full]
//
// ライブラリ(操作を伴う確認。絶対パスで import する):
//   import { openPage } from "<repo>/.claude/skills/checking-in-browser/scripts/shot.mjs";
//   const { browser, page } = await openPage({ viewport: { width: 390, height: 844 } });
//   ... await browser.close();
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';

export async function openPage({
  viewport = { width: 1280, height: 800 },
  ...contextOptions
} = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport, locale: 'ja-JP', ...contextOptions });
  const page = await context.newPage();
  page.on('pageerror', (err) => console.error(`[pageerror] ${err.message}`));
  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') console.error(`[console.${type}] ${msg.text()}`);
  });
  return { browser, context, page };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      width: { type: 'string', default: '1280' },
      height: { type: 'string', default: '800' },
      full: { type: 'boolean', default: false },
    },
  });
  const [url, out] = positionals;
  if (!url || !out) {
    console.error('usage: shot.mjs <url> <out.png> [--width N] [--height N] [--full]');
    process.exit(2);
  }
  const { browser, page } = await openPage({
    viewport: { width: Number(values.width), height: Number(values.height) },
  });
  try {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.screenshot({ path: out, fullPage: values.full });
    console.error(`saved ${out} (${page.url()})`);
  } finally {
    await browser.close();
  }
}
