const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const source = readFileSync(require.resolve("../rules.js"), "utf8");
const routing = runInNewContext(source + "\nRouting", { URL });
const rules = [
  { ...routing.parse("github.com/zen"), folder: "Zen" },
  { ...routing.parse("github.com"), folder: "Development" }
];

function destination(url, options = {}) {
  return routing.destination({ url, groupId: -1, status: "complete", ...options }, rules);
}

test("サブドメインにも優先順を適用し、パスの区切りを判定する", () => {
  assert.equal(destination("https://a.github.com/zen/abc?x=1"), "Zen");
  assert.equal(destination("https://github.com/zen2"), "Development");
});

test("似たドメインやパス内のドメイン名、内部ページを対象外にする", () => {
  for (const url of ["https://fakegithub.com", "https://github.com.evil.com",
    "https://other.org/github.com", "about:blank"]) {
    assert.equal(destination(url), undefined, url);
  }
});

test("整理済みのタブや非表示、休止中、プライベート、読み込み中のタブを除外する", () => {
  for (const state of [{ groupId: 2 }, { hidden: true }, { pinned: true },
    { discarded: true }, { incognito: true }, { status: "loading" }]) {
    assert.equal(destination("https://github.com", state), undefined, JSON.stringify(state));
  }
});

test("名前が重複せず標準色のフォルダだけを候補にする", () => {
  const folder = { title: "A", color: "zen-workspace-color" };
  assert.equal(routing.folders([folder, { ...folder }]).length, 0);
  assert.deepEqual(routing.folders([folder, { title: "B", color: "red" }]), [folder]);
});
