export interface Rule {
  host: string;
  path: string;
  folder: string;
}
type Tab = Partial<
  Pick<
    browser.tabs.Tab,
    "url" | "status" | "groupId" | "pinned" | "hidden" | "discarded" | "incognito"
  >
>;
// Zen は Firefox の標準色に加えて独自の色名を返す。
type Group = { title?: string; color: string };
export function parse(input: string) {
  const raw = input.trim().replace(/^https?:\/\//i, "");
  if (!raw || /[\s?#@*\\]/.test(raw) || /^[/:]/.test(raw) || raw.includes("://")) {
    throw Error("ドメインと必要に応じてパスを入力してください。");
  }
  const url = new URL(`https://${raw}`);
  if (raw.split("/")[0].includes(":") || !url.hostname || url.hostname.includes("..")) {
    throw Error("ポート番号を含まないドメインを入力してください。");
  }
  return { host: url.hostname.replace(/\.$/, ""), path: url.pathname.replace(/\/$/, "") };
}

export function destination(tab: Tab, rules: readonly Rule[]) {
  if (
    tab.pinned ||
    tab.hidden ||
    tab.incognito ||
    tab.discarded ||
    tab.groupId !== -1 ||
    tab.status !== "complete" ||
    !tab.url ||
    !/^https?:\/\//i.test(tab.url)
  )
    return;
  const url = new URL(tab.url);
  const host = url.hostname.replace(/\.$/, "");
  return rules.find(
    (r) =>
      (host === r.host || host.endsWith(`.${r.host}`)) &&
      (url.pathname === r.path || url.pathname.startsWith(`${r.path}/`)),
  )?.folder;
}

export function folders<T extends Group>(groups: readonly T[]) {
  // Zen exposes folders and Firefox groups through the same API.
  return groups.filter(
    (g): g is T & { title: string } =>
      !!g.title &&
      g.color === "zen-workspace-color" &&
      groups.filter((other) => other.title === g.title).length === 1,
  );
}
