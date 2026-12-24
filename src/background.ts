import { loadConfig } from "./config";
import { setCollapsed } from "./management";
import * as Routing from "./rules";

browser.browserAction.onClicked.addListener(() => browser.runtime.openOptionsPage());
const pending = new Map<number, number>();

// 読み込み途中の Promise も共有し、設定変更前に開始した処理は移動前に中止する。
let cached: ReturnType<typeof loadConfig> | undefined;
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.config) cached = undefined;
});

function readConfig() {
  if (!cached) {
    const request = loadConfig();
    cached = request;
    request.catch(() => {
      if (cached === request) cached = undefined;
    });
  }
  return cached;
}

async function route(id: number) {
  const request = readConfig();
  const config = await request;
  if (!config?.enabled || request !== cached) return;
  const tab = await browser.tabs.get(id);
  const title = Routing.destination(tab, config.rules, config.exclusions);
  if (!title) return;
  const groups = await browser.tabGroups.query({ windowId: tab.windowId });
  const target = Routing.folders(groups).find((g) => g.title === title);
  if (!target) return;
  // The page or the user's grouping may have changed during the queries.
  const current = await browser.tabs.get(id);
  if (
    request !== cached ||
    current.windowId !== tab.windowId ||
    current.url !== tab.url ||
    Routing.destination(current, config.rules, config.exclusions) !== title
  )
    return;
  await browser.tabs.group({ groupId: target.id, tabIds: [id] });
}

function cancel(id: number) {
  clearTimeout(pending.get(id));
  pending.delete(id);
}
function schedule(id: number, tab: browser.tabs.Tab) {
  cancel(id);
  if (!Routing.eligible(tab)) return;
  pending.set(
    id,
    window.setTimeout(() => {
      pending.delete(id);
      route(id).catch((error) =>
        console.warn("Zen Auto Tabs: 振り分けを中止しました", error.message),
      );
    }, 500),
  );
}
browser.tabs.onCreated.addListener((tab) => {
  if (tab.id !== undefined) schedule(tab.id, tab);
});
browser.tabs.onUpdated.addListener((id, _change, tab) => schedule(id, tab), {
  properties: ["url", "status"],
});
browser.tabs.onRemoved.addListener(cancel);

browser.commands.onCommand.addListener(async (command) => {
  if (command !== "collapse" && command !== "expand") return;
  try {
    const win = await browser.windows.getLastFocused();
    if (win.id === undefined || win.incognito) return;
    const { failed } = await setCollapsed(win.id, command === "collapse");
    if (failed) console.warn("Zen Auto Tabs: 一部のフォルダを操作できませんでした", failed);
  } catch (error) {
    console.warn("Zen Auto Tabs: フォルダを操作できませんでした", error);
  }
});
