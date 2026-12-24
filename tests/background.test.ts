import { afterEach, beforeEach, expect, test, vi } from "vitest";

const tab = { id: 1, groupId: -1, status: "complete", url: "https://example.org/", windowId: 1 };
const config = { enabled: true, rules: [{ host: "example.org", path: "", folder: "Example" }] };
const folder = { id: 42, title: "Example", color: "zen-workspace-color" };
const get = vi.fn(async () => ({ config }));
const group = vi.fn();
const query = vi.fn(async () => [folder]);
const updated = vi.fn();
const created = vi.fn();
const removed = vi.fn();
const changed = vi.fn();

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("browser", {
    commands: { onCommand: { addListener: vi.fn() } },
    browserAction: { onClicked: { addListener: vi.fn() } },
    storage: { local: { get }, onChanged: { addListener: changed } },
    tabs: {
      get: async (id: number) => ({ ...tab, id }),
      group,
      onCreated: { addListener: created },
      onUpdated: { addListener: updated },
      onRemoved: { addListener: removed },
    },
    tabGroups: { query },
  });
  await import("../src/background");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("同時に開いたタブと後続タブで設定を共有し、保存後は再取得する", async () => {
  const open = created.mock.calls[0][0];
  open(tab);
  open({ ...tab, id: 2 });
  await vi.advanceTimersByTimeAsync(500);
  changed.mock.calls[0][0]({ other: {} }, "local");
  open({ ...tab, id: 3 });
  await vi.advanceTimersByTimeAsync(500);
  expect(get).toHaveBeenCalledTimes(1);
  expect(group).toHaveBeenCalledTimes(3);
  changed.mock.calls[0][0]({ config: {} }, "local");
  get.mockResolvedValueOnce({ config: { ...config, enabled: false } });
  open({ ...tab, id: 4 });
  await vi.advanceTimersByTimeAsync(500);
  expect(get).toHaveBeenCalledTimes(2);
  expect(group).toHaveBeenCalledTimes(3);
});

test("フォルダ検索中に設定が変わった場合は移動しない", async () => {
  query.mockImplementationOnce(async () => {
    changed.mock.calls[0][0]({ config: {} }, "local");
    return [folder];
  });
  created.mock.calls[0][0](tab);
  await vi.advanceTimersByTimeAsync(500);
  expect(query).toHaveBeenCalledOnce();
  expect(group).not.toHaveBeenCalled();
});

test("設定取得失敗後は次のイベントで再試行する", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  get.mockRejectedValueOnce(new Error("storage unavailable"));
  created.mock.calls[0][0](tab);
  await vi.advanceTimersByTimeAsync(500);
  created.mock.calls[0][0](tab);
  await vi.advanceTimersByTimeAsync(500);
  expect(get).toHaveBeenCalledTimes(2);
  expect(group).toHaveBeenCalledOnce();
});

test("対象外のタブでは設定を読まず、読み込み完了とURL変更はまとめて判定する", async () => {
  const [update, filter] = updated.mock.calls[0];
  expect(filter.properties).toEqual(["url", "status"]);
  created.mock.calls[0][0]({ ...tab, pinned: true });
  created.mock.calls[0][0]({ ...tab, id: 2, url: "about:blank" });
  update(3, { status: "loading" }, { ...tab, id: 3, status: "loading" });
  created.mock.calls[0][0]({ ...tab, id: 4 });
  removed.mock.calls[0][0](4);
  await vi.advanceTimersByTimeAsync(500);
  expect(get).not.toHaveBeenCalled();
  update(3, { status: "complete" }, { ...tab, id: 3 });
  update(3, { url: tab.url }, { ...tab, id: 3 });
  await vi.advanceTimersByTimeAsync(500);
  expect(group).toHaveBeenCalledExactlyOnceWith({ groupId: 42, tabIds: [3] });
});
