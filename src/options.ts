import { type Config, loadConfig, saveConfig } from "./config";
import { setupManagement } from "./controls";
import { type Block, blocks, compile, parseLines } from "./editor";
import { folders, matchRule, type Pattern, type Rule } from "./rules";

function get<T extends HTMLElement>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`要素が見つかりません ${selector}`);
  return element;
}
const rows = get("#rows");
const status = get("#status");
const enabled = get<HTMLInputElement>("#enabled");
const save = get<HTMLButtonElement>("#save");
const reset = get<HTMLButtonElement>("#reset");
const add = get<HTMLButtonElement>("#add");
const refresh = get<HTMLButtonElement>("#refresh");
const probe = get<HTMLInputElement>("#probe");
const result = get("#result");
const template = get<HTMLTemplateElement>("template");
let names: string[] = [];
let saved: Config = { enabled: true, rules: [] };
const exclude = get<HTMLTextAreaElement>("#exclude");
const exceptions = get<HTMLDetailsElement>("#exceptions");
let dirty = false;
let submitting = false;
let dragging: HTMLElement | undefined;
let revision = 0;

const cards = () => Array.from(rows.querySelectorAll("article"));
const folder = (card: HTMLElement) => get<HTMLSelectElement>("select", card);
const patterns = (card: HTMLElement) => get<HTMLTextAreaElement>("textarea", card);
const toggle = (card: HTMLElement) => get<HTMLInputElement>("input", card);

function choices(card: HTMLElement, value: string) {
  const select = folder(card);
  select.replaceChildren(new Option("フォルダを選択", ""));
  for (const name of names) select.add(new Option(name, name));
  if (value && !names.includes(value)) select.add(new Option(`${value}（候補外）`, value));
  select.value = value;
}

function move(card: HTMLElement, target: Element | null) {
  rows.insertBefore(card, target);
  changed();
  card.scrollIntoView({ block: "nearest" });
}
function append(block: Block = { folder: "", text: "", disabled: false }) {
  const card = get("article", template.content).cloneNode(true) as HTMLElement;
  choices(card, block.folder);
  patterns(card).value = block.text;
  patterns(card).rows = Math.min(6, Math.max(2, block.text.split("\n").length));
  toggle(card).checked = !block.disabled;
  get(".up", card).onclick = () => move(card, card.previousElementSibling);
  get(".down", card).onclick = () =>
    move(card, card.nextElementSibling?.nextElementSibling ?? null);
  get(".delete", card).onclick = () => {
    card.remove();
    changed();
  };
  get(".grip", card).ondragstart = (e) => {
    dragging = card;
    e.dataTransfer?.setData("text/plain", "rule");
  };
  card.ondragover = (e) => {
    if (!dragging || card === dragging) return;
    e.preventDefault();
    card.classList.add("over");
  };
  card.ondragleave = () => card.classList.remove("over");
  card.ondrop = (e) => {
    if (!dragging || dragging === card) return;
    e.preventDefault();
    card.classList.remove("over");
    const list = cards();
    move(dragging, list.indexOf(dragging) < list.indexOf(card) ? card.nextElementSibling : card);
    dragging = undefined;
  };
  card.ondragend = () => {
    dragging = undefined;
    for (const row of cards()) row.classList.remove("over");
  };
  rows.append(card);
  return card;
}

function preview(
  rules: Rule[],
  exclusions: Pattern[],
  owners: Map<Rule, HTMLElement>,
  invalid: boolean,
) {
  const raw = probe.value.trim();
  result.textContent = "";
  if (!raw) return;

  if (invalid) {
    result.textContent = "入力中のルールを確認してください";
    return;
  }
  try {
    const url = new URL(/^[a-z][\w+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!["http:", "https:"].includes(url.protocol)) throw Error();
    if (matchRule(url, exclusions)) {
      result.textContent = "除外対象 · 通常タブのまま";
      return;
    }
    const rule = matchRule(url, rules);
    if (!rule) {
      result.textContent = "一致なし · 通常タブのまま";
      return;
    }
    const card = owners.get(rule);
    if (!card) return;
    card.classList.add("match");
    const available = names.includes(rule.folder);
    result.textContent = `#${get(".number", card).textContent} → ${rule.folder}${available ? (enabled.checked ? "" : "（手動整理のみ）") : "（候補外のため移動なし）"}`;
  } catch {
    result.textContent = "HTTP または HTTPS のURLを入力してください";
  }
}

function inspect(validate = false) {
  const list = cards();
  const rules: Rule[] = [];
  const owners = new Map<Rule, HTMLElement>();
  let firstError: HTMLElement | undefined;
  let exclusions: Pattern[] = [];
  get("#exclude-error").textContent = "";
  try {
    exclusions = parseLines(exclude.value);
  } catch (e) {
    get("#exclude-error").textContent = e instanceof Error ? e.message : String(e);
    firstError = exclude;
    if (validate) exceptions.open = true;
  }
  get("#excluded-count").textContent = firstError ? "入力エラー" : `${exclusions.length} 件`;
  list.forEach((card, index) => {
    card.classList.remove("match");
    get(".number", card).textContent = String(index + 1).padStart(2, "0");
    get<HTMLButtonElement>(".up", card).disabled = index === 0;
    get<HTMLButtonElement>(".down", card).disabled = index === list.length - 1;
    const name = folder(card).value;
    const text = patterns(card).value;
    const warning = get(".warning", card);
    warning.textContent =
      name && !names.includes(name) ? "候補外のフォルダです。このウィンドウでは移動しません。" : "";
    try {
      for (const rule of compile({ folder: name, text, disabled: !toggle(card).checked })) {
        rules.push(rule);
        owners.set(rule, card);
      }
    } catch (e) {
      firstError ??= name ? patterns(card) : folder(card);
      if (validate || text.trim()) warning.textContent = e instanceof Error ? e.message : String(e);
    }
  });
  get("#count").textContent = `${list.length} ルール ・ ${rules.length} 条件`;
  get("#empty").hidden = !!list.length;
  preview(rules, exclusions, owners, !!firstError);
  return { rules, exclusions, firstError };
}

function buttons() {
  reset.disabled = !dirty || submitting;
  save.disabled = !dirty || submitting;
}
function changed() {
  dirty = true;
  revision++;
  status.textContent = "未保存の変更があります";
  buttons();
  inspect();
}
function render() {
  rows.replaceChildren();
  enabled.checked = saved.enabled;
  exclude.value = (saved.exclusions ?? []).map((p) => p.host + p.path).join("\n");
  for (const block of blocks(saved.rules)) append(block);

  dirty = false;
  status.textContent = "";
  buttons();
  inspect();
}
async function syncFolders() {
  refresh.disabled = true;
  try {
    const win = await browser.windows.getCurrent();
    names = folders(await browser.tabGroups.query({ windowId: win.id })).map((g) => g.title);
    for (const card of cards()) choices(card, folder(card).value);
    get("#hint").textContent = names.length
      ? ""
      : "Zen で名前の重複しない標準色のフォルダを作り、「フォルダを更新」を押してください。";
    inspect();
  } catch {
    get("#hint").textContent = "一覧を取得できませんでした。再度更新してください。";
  } finally {
    refresh.disabled = false;
  }
}

async function submit() {
  if (!dirty || submitting) return;
  const { rules, exclusions, firstError } = inspect(true);
  if (firstError) {
    firstError.focus();
    status.textContent = "入力内容を確認してください";
    return;
  }
  const next = { enabled: enabled.checked, rules, exclusions };
  const current = revision;
  submitting = true;
  buttons();
  try {
    await saveConfig(next);
    saved = next;
    if (current === revision) {
      dirty = false;
      status.textContent = "保存しました";
    }
  } catch {
    status.textContent = "保存できませんでした。もう一度お試しください。";
  } finally {
    submitting = false;
    buttons();
  }
}

add.onclick = () => {
  const card = append();
  changed();
  folder(card).focus();
  card.scrollIntoView({ block: "nearest" });
};
exclude.oninput = changed;
rows.oninput = changed;
enabled.oninput = changed;
probe.oninput = () => inspect();
reset.onclick = render;
save.onclick = submit;
refresh.onclick = syncFolders;
window.addEventListener("beforeunload", (e) => {
  if (dirty) e.preventDefault();
});
document.onkeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    void submit();
  }
};
async function init() {
  saved = (await loadConfig()) ?? saved;
  await syncFolders();
  render();
  add.disabled = enabled.disabled = exclude.disabled = false;
  setupManagement(() => dirty || submitting);
}
init().catch(() => {
  status.textContent = "設定を読み込めませんでした。画面を再読み込みしてください。";
});
