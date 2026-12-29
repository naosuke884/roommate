---
name: checking-in-browser
description: roommate のサイト(apps/site)やゲームの配信(apps/play)をローカルで起動し、headless Chromium で開いてスクリーンショットを撮り、表示やコンソールのエラーを確かめる。見た目・レイアウト・文言・OGP など、ブラウザで見て確かめる変更をしたときに使う。
---

# ブラウザで確かめる

root の devDependency の `playwright-core` で headless Chromium を起動し、ページを開いてスクリーンショットを撮る。
Playwright の MCP サーバーは使わない(版が lock で決まり、どの環境でも同じように動くようにするため)。

## 1. 開発サーバーを起動する

- サイト: `pnpm --filter @roommate/site dev`(既定で `http://localhost:4321/`)
- API・配信: `pnpm --filter @roommate/api dev` / `pnpm --filter @roommate/play dev`(wrangler。既定で `:8787`)

バックグラウンドで起動し、出力された URL を使う。終わったら、自分が起動したプロセスだけを止める。

## 2. スクリーンショットを撮る

```sh
node .claude/skills/checking-in-browser/scripts/shot.mjs http://localhost:4321/ .tmp/top.png
node .claude/skills/checking-in-browser/scripts/shot.mjs http://localhost:4321/ .tmp/top-mobile.png --width 390 --height 844 --full
```

- 撮った画像は Read ツールで見る。変えたところを確かめる(何か描画されたかだけを見ない)。
- 出力先は `.tmp/`(git に載らない)。リポジトリの他の場所には置かない。
- ページのエラー・`console.error`・`console.warn` は stderr に出る。ページのエラーと `console.error` は不具合として扱う。

操作を伴う確認(クリック・入力・遷移)は、`.tmp/` に小さなスクリプトを書いて `openPage` を import して動かす:

```js
import { openPage } from '<repo>/.claude/skills/checking-in-browser/scripts/shot.mjs';
const { browser, page } = await openPage();
await page.goto('http://localhost:4321/');
await page.getByRole('link', { name: 'grapnl' }).click();
await page.screenshot({ path: '.tmp/after-click.png' });
await browser.close();
```

## うまくいかないとき

| 症状                                                                                                        | 対処                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Executable doesn't exist at ...ms-playwright...`                                                           | その版の Chromium が無い(playwright-core を上げた直後など)。`npx playwright-core install chromium`                                                      |
| `Host system is missing dependencies`                                                                       | OS のライブラリが無い。dev container なら `dev-container/Dockerfile` の `install-deps` を確かめる                                                       |
| `net::ERR_CONNECTION_REFUSED`                                                                               | 開発サーバーが起動していないか、ポートが違う。起動時に出力された URL を使う                                                                             |
| ローカルのサイトで `api.roommate.hayashi-naoki.com` への fetch が CORS で拒否され、ランキングや人数が出ない | ローカルのサイトも本番の API を呼ぶが、本番の API は `localhost` の origin を許可していない。変更による不具合ではないので、その部分は確認の対象から外す |
