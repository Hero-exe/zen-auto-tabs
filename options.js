"use strict";
const $ = selector => document.querySelector(selector);
const rows = $("#rows");
const note = $("output");
let names = [];
function add(rule) {
  const row = $("template").content.firstElementChild.cloneNode(true);
  const input = row.querySelector("input");
  const select = row.querySelector("select");
  for (const name of names) select.add(new Option(name, name));
  if (rule) {
    input.value = rule.host + rule.path;
    if (!names.includes(rule.folder)) select.add(new Option(rule.folder + "（候補外）", rule.folder));
    select.value = rule.folder;
  }
  const [up, remove] = row.querySelectorAll("button");
  up.onclick = () => {
    if (row.previousElementSibling) rows.insertBefore(row, row.previousElementSibling);
    note.value = "未保存";
  };
  remove.onclick = () => { row.remove(); note.value = "未保存"; };
  rows.append(row);
}
$("#add").onclick = () => { add(); note.value = "未保存"; };
document.oninput = () => { note.value = "未保存"; };
$("form").onsubmit = async event => {
  event.preventDefault();
  try {
    const rules = Array.from(rows.children, row => ({
      ...Routing.parse(row.querySelector("input").value),
      folder: row.querySelector("select").value
    }));
    await browser.storage.local.set({config: {enabled: $("#enabled").checked, rules}});
    note.value = "保存しました";
  } catch (e) { note.value = e.message; }
};
async function init() {
  const {config} = await browser.storage.local.get("config");
  const win = await browser.windows.getCurrent();
  names = Routing.folders(await browser.tabGroups.query({windowId:win.id})).map(g => g.title);
  $("#enabled").checked = config?.enabled ?? true;
  if (config) config.rules.forEach(add);
  else add();
  if (!names.length) note.value = "候補がありません。Zen でフォルダを作成してください。";
  $("#save").disabled = false;
}
init().catch(e => { note.value = "読み込み失敗　" + e.message; });
