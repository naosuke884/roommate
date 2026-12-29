# AGENTS.md

## 作業の進め方

- issueはLinearで管理する（チーム: Hayashi Naoki `HAY`、プロジェクト: roommate）。GitHub Issuesは使わない

## 構成

- `apps/site`: ブランドサイト。Astro で静的に出力し、Workers の静的アセットとして配信する
- `apps/api`: API。Hono を Workers で動かす
- `apps/play`: ゲームの配信。R2 バケット `roommate-games` の `<slug>/<file>` を、配信用 Worker から `/<slug>/` で配信する
- `packages/roommate-sdk`: ゲームが読み込む `roommate-sdk.js`。macroquad の JS ローダーのプラグイン
- `crates/roommate-sdk`: `roommate-sdk.js` の関数を包む Rust の crate
- `packages/catalog`: ゲームのカタログ。サイトと配信の origin もここにある。ゲームのソースはこの repo に入れない

## ゲームの配信

- 新しいビルドは同じキーへ上書きする。バージョンごとのコピーは残さない
- `index.html` はキャッシュしない。`.wasm` と JS は、URL に空でない `?v=<commit>` が付いているときだけ長くキャッシュする
- `?v=` はキャッシュを分けるためだけで、R2 のキーには使わない。参照への付与はゲームの CI が行う（macroquad のローダーはファイル名が固定のため）
- ゲームはどこにも埋め込ませない(応答の CSP は `frame-ancestors 'none'`)。サイトのゲームページからは同じタブで配信用ドメインへ移る
- ゲームの CI が使うアップロード用トークンは、バケット `roommate-games` だけに書き込める権限にする。デプロイ用トークンとは分ける

## roommate-sdk

- ゲームは同じタグの crate と `roommate-sdk.js` を使う
  - crate: `roommate-sdk = { git = "https://github.com/naosuke884/roommate", tag = "roommate-sdk-v<version>" }`
  - JS: そのタグの `packages/roommate-sdk/dist/roommate-sdk.js` をゲームの `web/` に置き、`<script src="roommate-sdk.js" data-game="<slug>"></script>` で読む
- `dist/roommate-sdk.js` はビルドしたものを commit する。CI がビルドと同じかを確かめる
- 出すときは `crates/roommate-sdk/Cargo.toml` の version を上げて main に入れる。CI が通ると、その commit に `roommate-sdk-v<version>` のタグを打つ。タグは手で打たない

## 開発

- `pnpm install` で依存が入る
- `pnpm dev` で開発サーバー、`pnpm test` でテスト、`pnpm typecheck` で型チェック
- push 前に `pnpm format:check`・`pnpm lint`・`pnpm turbo run build typecheck test` を通す(CI と同じ)
- pnpm のコマンドは repo の root で実行し、個別の package には `--filter` を使う
- ブラウザで見て確かめるときは `checking-in-browser` スキル(`.claude/skills/checking-in-browser`)を使う

## dev container

開発環境は `dev-container/` にある。git と gh 以外のコマンドは、コンテナの中で実行する形で書いている(`.git` はコンテナでは読み取り専用)

- dev サーバーは常駐していない。コンテナが公開しているのは、既定の 4321 / 8787 ではなく 4322 / 8788 なので、この番号で起動する(README と `checking-in-browser` の番号は読み替える)
  - サイト: `pnpm --filter @roommate/site exec astro dev --host 0.0.0.0 --port 4322` → `http://localhost:4322/`
  - API: `pnpm --filter @roommate/api exec wrangler dev --ip 0.0.0.0 --port 8788` → `http://127.0.0.1:8788/`。サイトから呼ぶときは `PUBLIC_API_ORIGIN=http://127.0.0.1:8788`、`apps/api/.dev.vars` の `ALLOWED_ORIGINS` は `http://localhost:4322`
- playwright-core を上げた後に「Executable doesn't exist」で落ちたら `npx playwright-core install chromium`
- `crates/roommate-sdk` の cargo はコンテナに無い。cargo fmt / clippy / test は CI に任せる
- wrangler にログインし直すときは `npx wrangler login --device`(コンテナからはブラウザを開けず、ふつうの login のコールバックも届かないため)。表示された URL とコードをユーザーに伝え、ブラウザで承認してもらう

## コミット

- commit message は Conventional Commits の形にする(`<type>(<scope>): <要約>`)。要約は日本語で書く
- header は 72 文字以内、scope は kebab-case、要約の末尾に `.` や `。` を付けない。本文の前と footer の前は 1 行空ける
- 形式は機械では検査しない(commitlint も git hook も置かない)。この規約に従って書くことで守る
- 1 commit には 1 つの論理的な変更だけを入れる。機能追加・リファクタ・整形・依存の更新は別の commit に分ける
- どの commit の時点でもビルドとテストが通るようにする
- 1 つの変更に必要なもの(コード・テスト・ドキュメント)は同じ commit に入れる
