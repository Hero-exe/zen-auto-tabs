import { afterEach, expect, test, vi } from "vitest";
import { applyMoves, plan, setCollapsed } from "../src/management";
import { destination, parse } from "../src/rules";

const config = {
  enabled: false,
  rules: [{ ...parse("example.org"), folder: "Work" }],
  exclusions: [parse("example.org/private")],
};
const tab = {
  id: 1,
  windowId: 3,
  url: "https://example.org/post",
  status: "complete",
  groupId: -1,
} as browser.tabs.Tab;
const folder = {
  id: 5,
  windowId: 3,
  title: "Work",
  color: "zen-workspace-color",
  collapsed: false,
} as unknown as browser.tabGroups.TabGroup;
const moves = plan([tab], [folder], config, 3);
afterEach(() => vi.unstubAllGlobals());

test("自動振り分けをオフにしても手動整理では対象ウィンドウの通常タブを選べる", () => {
  const tabs = [
    tab,
    { ...tab, id: 2, windowId: 9 },
    { ...tab, id: 3, pinned: true },
    { ...tab, id: 4, hidden: true },
    { ...tab, id: 5, groupId: 8 },
  ];
  expect(plan(tabs, [folder], config, 3).map((t) => t.id)).toEqual([1]);
  expect(plan(tabs, [folder, { ...folder, id: 7 }], config, 3)).toEqual([]);
});

test("除外ルールはサブドメインとパス配下に適用し、似たパスには適用しない", () => {
  const excluded = { ...tab, url: "https://m.example.org/private/settings?a=1" };
  expect(destination(excluded, config.rules, config.exclusions)).toBeUndefined();
  expect(plan([excluded], [folder], config, 3)).toEqual([]);
  expect(
    destination({ ...tab, url: "https://example.org/private2" }, config.rules, config.exclusions),
  ).toBe("Work");
});

function setup() {
  const group = vi.fn();
  const get = vi.fn().mockResolvedValue(tab);
  const query = vi.fn().mockResolvedValue([folder]);
  const update = vi.fn().mockResolvedValue({ collapsed: true });
  const read = vi.fn().mockResolvedValue({ config });
  const removeListener = vi.fn();
  vi.stubGlobal("browser", {
    storage: { local: { get: read }, onChanged: { addListener: vi.fn(), removeListener } },
    tabs: { group, get },
    tabGroups: { query, update },
  });
  return { group, get, query, update, read, removeListener };
}

test("確認後にURL、フォルダ、設定が変わったら見送る", async () => {
  const { get, group, query, read, removeListener } = setup();
  get.mockResolvedValueOnce({ ...tab, url: "https://example.org/other" });
  expect((await applyMoves(moves, config)).skipped).toBe(1);
  query.mockResolvedValueOnce([{ ...folder, id: 99 }]);
  expect((await applyMoves(moves, config)).skipped).toBe(1);
  read.mockResolvedValueOnce({ config: { ...config, rules: [] } });
  expect((await applyMoves(moves, config)).skipped).toBe(1);
  expect(group).not.toHaveBeenCalled();
  expect(removeListener).toHaveBeenCalledTimes(3);
});

test("閉じられたタブがあっても残りを移動する", async () => {
  const { get, group } = setup();
  get.mockRejectedValueOnce(new Error("closed"));
  const selected = plan([tab, { ...tab, id: 2 }], [folder], config, 3);
  expect(await applyMoves(selected, config)).toEqual({ moved: 1, failed: 1, skipped: 0 });
  expect(group).toHaveBeenCalledExactlyOnceWith({ groupId: 5, tabIds: [2] });
});

test("通常グループと既に折りたたみ済みのフォルダは更新しない", async () => {
  const { query, update } = setup();
  query.mockResolvedValue([
    folder,
    { ...folder, id: 6, title: "B", color: "red" },
    { ...folder, id: 7, title: "C", collapsed: true },
  ]);
  expect(await setCollapsed(3, true)).toEqual({ changed: 1, failed: 0 });
  expect(query).toHaveBeenCalledWith({ windowId: 3 });
  expect(update).toHaveBeenCalledExactlyOnceWith(5, { collapsed: true });
});
