"use strict";
const Routing = (() => {
  function parse(input) {
    const raw = input.trim().replace(/^https?:\/\//i, "");
    if (!raw || /[\s?#@*\\]/.test(raw) || /^[/:]/.test(raw) || raw.includes("://")) {
      throw Error("ドメインと必要に応じてパスを入力してください。");
    }
    const url = new URL("https://" + raw);
    if (raw.split("/")[0].includes(":") || !url.hostname || url.hostname.includes("..")) {
      throw Error("ポート番号を含まないドメインを入力してください。");
    }
    return { host: url.hostname.replace(/\.$/, ""), path: url.pathname.replace(/\/$/, "") };
  }

  function destination(tab, rules) {
    if (tab.pinned || tab.hidden || tab.incognito || tab.discarded ||
        tab.groupId !== -1 || tab.status !== "complete" || !/^https?:\/\//i.test(tab.url)) return;
    const url = new URL(tab.url);
    const host = url.hostname.replace(/\.$/, "");
    return rules.find(r => (host === r.host || host.endsWith("." + r.host)) &&
      (url.pathname === r.path || url.pathname.startsWith(r.path + "/")))?.folder;
  }

  function folders(groups) {
    // Zen exposes folders and Firefox groups through the same API.
    return groups.filter(g => g.title && g.color === "zen-workspace-color" &&
      groups.filter(other => other.title === g.title).length === 1);
  }
  return {parse, destination, folders};
})();
