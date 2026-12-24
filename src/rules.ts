export interface Pattern {
  host: string;
  path: string;
}
export interface Rule extends Pattern {
  folder: string;
  disabled?: boolean;
  start?: boolean;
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

export function eligible(tab: Tab): tab is Tab & { url: string } {
  return (
    !tab.pinned &&
    !tab.hidden &&
    !tab.incognito &&
    !tab.discarded &&
    tab.groupId === -1 &&
    tab.status === "complete" &&
    typeof tab.url === "string" &&
    /^https?:\/\//i.test(tab.url)
  );
}

export function destination(tab: Tab, rules: readonly Rule[], exclusions?: readonly Pattern[]) {
  if (!eligible(tab)) return;
  const url = new URL(tab.url);
  if (exclusions && matchRule(url, exclusions)) return;
  return matchRule(url, rules)?.folder;
}

export function matchRule<T extends Pattern & { disabled?: boolean }>(
  url: URL,
  rules: readonly T[],
) {
  const host = url.hostname.replace(/\.$/, "");
  return rules.find(
    (r) =>
      !r.disabled &&
      (host === r.host || host.endsWith(`.${r.host}`)) &&
      (url.pathname === r.path || url.pathname.startsWith(`${r.path}/`)),
  );
}

export function folders<T extends Group>(groups: readonly T[]) {
  // Firefox の通常グループと同名の場合も、振り分け先を一意に決められない。
  const counts = new Map<string, number>();
  for (const { title } of groups) {
    if (title) counts.set(title, (counts.get(title) ?? 0) + 1);
  }
  return groups.filter(
    (g): g is T & { title: string } =>
      !!g.title && g.color === "zen-workspace-color" && counts.get(g.title) === 1,
  );
}
