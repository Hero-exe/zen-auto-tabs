"use strict";
browser.browserAction.onClicked.addListener(() => browser.runtime.openOptionsPage());
const pending = new Map();

async function route(id) {
  const {config} = await browser.storage.local.get("config");
  if (!config?.enabled) return;
  const tab = await browser.tabs.get(id);
  const title = Routing.destination(tab, config.rules);
  if (!title) return;
  const groups = await browser.tabGroups.query({windowId: tab.windowId});
  const target = Routing.folders(groups).find(g => g.title === title);
  if (!target) return;
  // The page or the user's grouping may have changed during the queries.
  const current = await browser.tabs.get(id);
  if (current.windowId !== tab.windowId || current.url !== tab.url ||
      Routing.destination(current, config.rules) !== title) return;
  await browser.tabs.group({groupId: target.id, tabIds: [id]});
}

function cancel(id) {
  clearTimeout(pending.get(id));
  pending.delete(id);
}
function schedule(id) {
  cancel(id);
  pending.set(id, setTimeout(() => {
    pending.delete(id);
    route(id).catch(error => console.warn("Zen Auto Tabs: 振り分けを中止しました", error.message));
  }, 500));
}
browser.tabs.onCreated.addListener(tab => schedule(tab.id));
browser.tabs.onUpdated.addListener((id, change) => {
  if (change.url || change.status) schedule(id);
});
browser.tabs.onRemoved.addListener(cancel);
