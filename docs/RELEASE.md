# Zen Auto Tabs のリリース手順

## 提出物の作成

Node.js 22.21.1、pnpm 10.24.0、Python 3.9 以降を使います。
配布バージョンは `public/manifest.json` で管理します。
既存の設定と更新経路を保つため、拡張機能 ID は維持してください。

```sh
pnpm install --frozen-lockfile
pnpm release
cd release/1.0.0
shasum -a 256 -c SHA256SUMS
```

`pnpm release` は型検査、Biome、テスト、ビルド、ZIP 作成、web-ext による検査を実行します。
初回のツール取得には npm レジストリへの接続が必要です。
コマンドが失敗した場合は残った ZIP を提出せず、原因を修正して再実行します。
この処理で外部への提出や公開は行いません。

## Mozilla への署名申請

Zen の専用機能を使うため、初回は非掲載の自己配布を想定しています。
[Mozilla の提出手順](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/) に従い、[開発者ハブ](https://addons.mozilla.org/developers/) で Mozilla アカウントにログインします。

1. 新規アドオンの配布方法で「On your own」を選択します。
2. 拡張機能として `zen-auto-tabs-1.0.0-unsigned.zip` を提出し、デスクトップ版を選択します。
3. ソースコードとして `zen-auto-tabs-1.0.0-source.zip` を添付します。審査担当者への説明には [REVIEW.md](REVIEW.md) を使います。
4. データ収集なしの宣言と権限を確認して送信します。審査で修正の依頼があれば対応します。
5. 署名済みの XPI を取得し、別の Zen プロファイルの `about:addons` からファイルを指定してインストールします。

## 署名後の確認

- Zen を再起動し、拡張機能と保存した設定が残ることを確認します。
- [審査用テスト手順](REVIEW.md) に従い、自動振り分け、除外、手動整理、フォルダ開閉を確認します。
- macOS 以外の環境を対応済みと案内する前に、それぞれの環境で確認します。
- 公開時は配布対象のコミットに対応するタグとリリースを作成し、署名済み XPI とその SHA-256 を添付します。提出用 ZIP のハッシュは XPI には使えません。

自己配布版に自動更新用の URL は設定していません。
更新時はバージョンを上げて再署名し、利用者に新しい XPI を案内します。
一般掲載に切り替える場合は、標準の Firefox で Zen のフォルダを利用できないことを踏まえ、Mozilla に掲載可否を確認してください。
