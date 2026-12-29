# Node のメジャーバージョンはリポジトリの .node-version と揃える(CI は .node-version を使う)。
# venv が Debian リリースに依存するため bookworm は固定している
FROM node:26-bookworm-slim

# このコンテナは「実行環境」専用。Claude Code・git・gh・エディタはホストで動かし、
# ビルド・テスト・dev サーバーだけをここで動かす(ホストからは dx コマンドで実行する。
# ~/.local/bin/dx)。ソース(このリポジトリ)はホストと同じ絶対パスに bind mount する(WORKSPACE。dev-container/.env で渡す)
#
# python3 は npm パッケージのビルドスクリプトなど用。python-is-python3 で `python` でも
# 呼べるようにし、追加パッケージは下で作る ~/.venv に入れる(システムの pip は
# PEP 668 で使えないため python3-pip は入れない)
RUN apt-get update \
    && apt-get install -y --no-install-recommends git ca-certificates curl \
        python3 python3-venv python-is-python3 \
    && rm -rf /var/lib/apt/lists/*

# node ユーザーは使わず、ホストと同じ UID/GID 1000 で dev-container ユーザーを
# 明示的に作成する(bind mount したソースをホストと同じ権限で読み書きするため)
RUN userdel -r node || true \
    && groupdel node || true \
    && groupadd -g 1000 dev-container \
    && useradd -m -u 1000 -g dev-container -s /bin/bash dev-container

# ソースはホストと同じ絶対パスに bind mount する。エラーやスタックトレースに出るパスが
# ホストと一致し、ホストの Claude Code やエディタがそのまま開けるようにするため。
# マウントポイントを dev-container 所有で作っておく
ARG WORKSPACE
RUN mkdir -p ${WORKSPACE} && chown dev-container:dev-container ${WORKSPACE}
WORKDIR ${WORKSPACE}

# named volume にするディレクトリ。volume の初回作成時にイメージ側の所有権がコピーされるよう、
# 先に dev-container 所有で作っておく
# - ~/.config: wrangler のログイン状態(~/.config/.wrangler)や cloudflare・turborepo の設定
# - ~/.cache/pip, ~/.npm: 全 dev コンテナで共有するキャッシュ
# - ~/.cache/ms-playwright: Playwright の Chromium(Playwright MCP などが dev の中で起動する。compose.yml 参照)
RUN mkdir -p /home/dev-container/.config \
        /home/dev-container/.cache/pip /home/dev-container/.cache/ms-playwright \
        /home/dev-container/.npm \
    && chown -R dev-container:dev-container /home/dev-container/.config \
        /home/dev-container/.cache /home/dev-container/.npm

# Playwright はコンテナ内で Chromium を起動するので、その実行に要るシステムライブラリを入れる。
# 入れるのは OS のパッケージの一覧だけで、版による違いはほとんど無いので版は固定しない
# (ブラウザ本体は使う側の Playwright の版のものを ms-playwright volume に入れる)
RUN npx -y playwright-core install-deps chromium \
    && rm -rf /var/lib/apt/lists/* /root/.npm

# monorepo(pnpm + Turborepo)用に pnpm を corepack で有効化する。バージョンは
# package.json の packageManager に従う(初回のダウンロード確認プロンプトは出さない)。
# Node 25 以降は corepack が同梱されないので npm で入れる
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN npm install -g corepack \
    && corepack enable pnpm \
    && rm -rf /root/.npm

USER dev-container

# Python の venv はイメージで作り、コンテナごとの named volume(venv)で永続化する
# (全コンテナで共有すると依存が混ざり、Python のバージョン違いで壊れるため)。
# venv は Python のマイナーバージョンに依存するので、FROM の Debian リリース
# (bookworm = Python 3.11)を変えたら venv volume を作り直す
ENV VIRTUAL_ENV=/home/dev-container/.venv
RUN python3 -m venv $VIRTUAL_ENV
ENV PATH=$VIRTUAL_ENV/bin:$PATH
