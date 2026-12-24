import { loadConfig, saveConfig } from "./config";
import * as Routing from "./rules";

function get<T extends Element>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`要素が見つかりません ${selector}`);
  return element;
}
const rows = get<HTMLElement>("#rows");
const note = get<HTMLOutputElement>("output");
const enabled = get<HTMLInputElement>("#enabled");
const save = get<HTMLButtonElement>("#save");
const template = get<HTMLTemplateElement>("template");
let names: string[] = [];
function add(rule?: Routing.Rule) {
  const row = get<HTMLElement>(".row", template.content).cloneNode(true) as HTMLElement;
  const input = get<HTMLInputElement>("input", row);
  const select = get<HTMLSelectElement>("select", row);
  for (const name of names) select.add(new Option(name, name));
  if (rule) {
    input.value = rule.host + rule.path;
    if (!names.includes(rule.folder))
      select.add(new Option(`${rule.folder}（候補外）`, rule.folder));
    select.value = rule.folder;
  }
  const [up, remove] = row.querySelectorAll("button");
  up.onclick = () => {
    if (row.previousElementSibling) rows.insertBefore(row, row.previousElementSibling);
    note.value = "未保存";
  };
  remove.onclick = () => {
    row.remove();
    note.value = "未保存";
  };
  rows.append(row);
}
get<HTMLButtonElement>("#add").onclick = () => {
  add();
  note.value = "未保存";
};
document.oninput = () => {
  note.value = "未保存";
};
get<HTMLFormElement>("form").onsubmit = async (event) => {
  event.preventDefault();
  try {
    const rules = Array.from(rows.children, (row) => ({
      ...Routing.parse(get<HTMLInputElement>("input", row).value),
      folder: get<HTMLSelectElement>("select", row).value,
    }));
    await saveConfig({ enabled: enabled.checked, rules });
    note.value = "保存しました";
  } catch (e) {
    note.value = e instanceof Error ? e.message : String(e);
  }
};
async function init() {
  const config = await loadConfig();
  const win = await browser.windows.getCurrent();
  names = Routing.folders(await browser.tabGroups.query({ windowId: win.id })).map((g) => g.title);
  enabled.checked = config?.enabled ?? true;
  if (config) config.rules.forEach(add);
  else add();
  if (!names.length) note.value = "候補がありません。Zen でフォルダを作成してください。";
  save.disabled = false;
}
init().catch((e) => {
  note.value = `読み込み失敗　${e.message}`;
});
