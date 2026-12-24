import { expect, test } from "vitest";
import { matches, matchesFilter, selection } from "../src/search";

test("英字の大文字小文字や全角半角を区別せず複数の検索語を照合する", () => {
  expect(matches(" ＺＥＮ　github ", "Zen Browser", "GITHUB.com/zen-browser")).toBe(true);
  expect(matches("zen docs", "Zen Browser", "example.com")).toBe(false);
  expect(matches("", "")).toBe(true);
});
test("無効と要確認を独立して絞り込める", () => {
  expect(matchesFilter("off", false, true)).toBe(true);
  expect(matchesFilter("attention", false, true)).toBe(true);
  expect(matchesFilter("on", false, true)).toBe(false);
  expect(matchesFilter("all", false, false)).toBe(true);
});
test("一括整理では非表示の選択を総数だけに含める", () => {
  expect(selection([true, false, true], [true, true, false])).toEqual({
    total: 2,
    shown: 2,
    selected: 1,
  });
  expect(selection([true, false], [false, false])).toEqual({ total: 1, shown: 0, selected: 0 });
});
