import type { Config } from "./config";
import { destination, folders } from "./rules";

export interface Move {
  id: number;
  windowId: number;
  url: string;
  title: string;
  folder: string;
  groupId: number;
}

export function plan(
  tabs: browser.tabs.Tab[],
  groups: browser.tabGroups.TabGroup[],
  config: Config,
  windowId: number,
) {
  const targets = new Map(
    folders(groups.filter((g) => g.windowId === windowId)).map((g) => [g.title, g.id]),
  );
  const moves: Move[] = [];
  for (const tab of tabs) {
    if (tab.id === undefined || !tab.url || tab.windowId !== windowId) continue;
    const folder = destination(tab, config.rules, config.exclusions);
    if (!folder) continue;
    const groupId = targets.get(folder);
    if (groupId === undefined) continue;
    moves.push({
      id: tab.id,
      windowId,
      url: tab.url,
      title: tab.title || new URL(tab.url).hostname,
      folder,
      groupId,
    });
  }
  return moves;
}

export async function previewMoves(windowId: number, config: Config) {
  const [tabs, groups] = await Promise.all([
    browser.tabs.query({ windowId }),
    browser.tabGroups.query({ windowId }),
  ]);
  return plan(tabs, groups, config, windowId);
}

export async function applyMoves(selected: Move[], config: Config) {
  let moved = 0,
    skipped = 0,
    failed = 0;
  let stale = false;
  const invalidate = (changes: Record<string, unknown>, area: string) => {
    if (area === "local" && changes.config) stale = true;
  };
  browser.storage.onChanged.addListener(invalidate);
  try {
    // 確認画面を開いた後の設定変更を検出し、移動中も古い条件で処理しない。
    const stored = (await browser.storage.local.get("config")).config;
    if (JSON.stringify(stored) !== JSON.stringify(config)) stale = true;
    for (const move of selected) {
      if (stale) {
        skipped++;
        continue;
      }
      try {
        const groups = await browser.tabGroups.query({ windowId: move.windowId });
        const target = folders(groups).find(
          (g) => g.id === move.groupId && g.title === move.folder,
        );
        const tab = await browser.tabs.get(move.id);
        if (
          stale ||
          !target ||
          tab.windowId !== move.windowId ||
          tab.url !== move.url ||
          destination(tab, config.rules, config.exclusions) !== move.folder
        ) {
          skipped++;
          continue;
        }
        await browser.tabs.group({ groupId: move.groupId, tabIds: [move.id] });
        moved++;
      } catch {
        failed++;
      }
    }
    return { moved, skipped, failed };
  } finally {
    browser.storage.onChanged.removeListener(invalidate);
  }
}

export async function setCollapsed(windowId: number, collapsed: boolean) {
  const groups = await browser.tabGroups.query({ windowId });
  let changed = 0,
    failed = 0;
  for (const group of folders(groups)) {
    if (group.collapsed === collapsed) continue;
    try {
      const result = await browser.tabGroups.update(group.id, { collapsed });
      if (result.collapsed === collapsed) changed++;
      else failed++;
    } catch {
      failed++;
    }
  }
  return { changed, failed };
}
