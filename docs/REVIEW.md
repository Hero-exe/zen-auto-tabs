# Zen Auto Tabs 1.0.0 — reviewer notes

This independent extension targets Zen Browser desktop. It relies on the Zen-specific folder color value `zen-workspace-color`. Stock Firefox groups do not match. There is no account, backend, telemetry or remote code. No test credentials are needed.

## Reproduce the unsigned extension

Use Node.js 22.21.1 and pnpm 10.24.0. Extract the source ZIP, open its root in a terminal, and run:

```sh
pnpm install --frozen-lockfile
pnpm build
```

The registry is needed only for dependency installation. The extension files are at the root of dist/. Compare their contents with the extracted unsigned ZIP. esbuild bundles the two TypeScript entry points without minification. Static assets and the MIT license are copied unchanged. For the automated tests run `pnpm check`. Python is used only to create distribution archives.

## Verify on a clean desktop profile

1. In Zen, create a default-color folder named Demo with a unique name in this window. Use a disposable profile since tabs moved into a Zen folder become pinned.
2. Load dist/manifest.json through about:debugging. Open Zen Auto Tabs from the extensions toolbar. Its Japanese interface opens in a tab.
3. Click 「＋ ルールを追加」, choose Demo and enter example.org. Under 「振り分けから除外」 enter example.org/private. Save with 「変更を保存」.
4. Enter https://example.org/ in 「URLテスト」. Expect Demo. The /private path is excluded. The preview does not navigate.
5. Load https://example.org/ in an ordinary unpinned tab. After loading, the tab should move into Demo. Disable automatic routing, save, and open another matching tab. 「開いているタブを整理」 previews eligible tabs. Cancel or confirm the selection.
6. Test 「折りたたむ」 and 「展開する」. Both operate on eligible folders in the current window, potentially across Zen workspaces.

## Permissions

- tabs reads URLs, titles and tab state for matching and preview, and supports moving eligible tabs.
- tabGroups reads folders and updates collapsed state.
- storage keeps user-defined routing settings locally. The persistent MV2 background page caches configuration and listens to tab changes. No browsing data is transmitted by this extension.
