import { expect, test } from "vitest";
import { blocks, compile } from "../src/editor";
import { matchRule, parse } from "../src/rules";

const github = { ...parse("github.com"), folder: "開発" };
const special = { ...parse("github.com/zen"), folder: "Zen" };

test("旧版の連続する同じフォルダだけをまとめ、優先順位を維持する", () => {
  const old = [
    { ...parse("gitlab.com"), folder: "開発" },
    { ...parse("codeberg.org"), folder: "開発" },
    special,
    github,
  ];
  const list = blocks(old);
  expect(list.map((row) => row.text)).toEqual([
    "gitlab.com\ncodeberg.org",
    "github.com/zen",
    "github.com",
  ]);
  expect(matchRule(new URL("https://github.com/zen/issues"), list.flatMap(compile))?.folder).toBe(
    "Zen",
  );
});

test("同じ振り分け先でも別に作成したカードと無効状態を保存する", () => {
  const first = { text: "github.com/zen", folder: "開発", disabled: false };
  const second = { ...first, text: "github.com" };
  const list = [first, second, { ...second, text: "gitlab.com", disabled: true }];
  expect(blocks(list.flatMap(compile))).toEqual(list);
});

test("オフの条件は飛ばし、優先順位の変更を反映する", () => {
  const url = new URL("https://github.com/zen?tab=issues");
  expect(matchRule(url, [{ ...special, disabled: true }, github])).toEqual(github);
  expect(matchRule(url, [github, special])).toEqual(github);
  expect(matchRule(url, [special, github])).toEqual(special);
});
test("空行を無視し、入力エラーには実際の行番号を表示する", () => {
  const block = { folder: "開発", disabled: false, text: "github.com\r\n\r\ngitlab.com" };
  expect(compile(block)).toHaveLength(2);
  expect(() => compile({ ...block, text: "github.com\n\n*.example.org" })).toThrow("3行目");
  expect(() => compile({ ...block, text: "  " })).toThrow("1件以上");
});
