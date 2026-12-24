import { loadConfig } from "./config";
import { applyMoves, type Move, previewMoves, setCollapsed } from "./management";

export function setupManagement(hasChanges: () => boolean) {
  const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const dialog = element<HTMLDialogElement>("review");
  const list = element("candidates");
  const feedback = element("feedback");
  const all = element<HTMLInputElement>("all");
  const button = (id: string) => element<HTMLButtonElement>(id);
  const apply = button("apply");
  const actions = [button("organize"), button("collapse"), button("expand")];
  const lock = (busy: boolean) => {
    for (const action of actions) action.disabled = busy;
  };
  lock(false);

  async function run(task: (windowId: number) => Promise<void>) {
    lock(true);
    feedback.textContent = "確認中…";
    try {
      const win = await browser.windows.getCurrent();
      if (win.id === undefined || win.incognito) throw Error();
      await task(win.id);
    } catch {
      feedback.textContent = "操作できませんでした。フォルダを更新して再度お試しください。";
    } finally {
      lock(false);
    }
  }

  function display(moves: Move[]) {
    const checks = moves.map((move) => {
      const row = document.createElement("label");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = true;
      const info = document.createElement("span");
      info.textContent = move.title;
      const address = document.createElement("small");
      const url = new URL(move.url);
      address.textContent = url.host + url.pathname;
      info.append(address);
      const target = document.createElement("b");
      target.textContent = `→ ${move.folder}`;
      row.append(check, info, target);
      list.append(row);
      return check;
    });
    function update() {
      const count = checks.filter((c) => c.checked).length;
      all.checked = count === checks.length;
      all.indeterminate = count > 0 && !all.checked;
      apply.disabled = !count;
      apply.textContent = `${count}件を移動`;
    }
    all.onchange = () => {
      for (const check of checks) check.checked = all.checked;
      update();
    };
    list.onchange = update;
    update();
    return checks;
  }
  button("organize").onclick = () =>
    run(async (windowId) => {
      if (hasChanges()) {
        feedback.textContent = "先に変更を保存するか、破棄してください。";
        return;
      }
      const config = await loadConfig();
      if (!config?.rules.some((rule) => !rule.disabled)) {
        feedback.textContent = "有効なルールを保存してください。";
        return;
      }
      const moves = await previewMoves(windowId, config);
      if (!moves.length) {
        feedback.textContent = "移動できる通常タブはありません。";
        return;
      }
      feedback.textContent = "";
      list.replaceChildren();
      const checks = display(moves);
      apply.onclick = () => {
        const selected = moves.filter((_, i) => checks[i].checked);
        dialog.close();
        void run(async (current) => {
          if (current !== windowId) {
            feedback.textContent = "ウィンドウが変わりました。再度確認してください。";
            return;
          }
          feedback.textContent = "タブを移動しています…";
          const { moved, skipped, failed } = await applyMoves(selected, config);
          feedback.textContent = `${moved}件を移動しました。変更により見送り ${skipped}件 ・ 失敗 ${failed}件`;
        });
      };
      dialog.showModal();
    });
  button("cancel").onclick = () => dialog.close();
  dialog.onclose = () => {
    list.replaceChildren();
    apply.onclick = all.onchange = list.onchange = null;
  };
  for (const action of ["collapse", "expand"]) {
    button(action).onclick = () =>
      run(async (windowId) => {
        const fold = action === "collapse";
        const { changed, failed } = await setCollapsed(windowId, fold);
        feedback.textContent = `${changed}件のフォルダを${fold ? "折りたたみ" : "展開し"}ました。${failed ? `失敗 ${failed}件` : ""}`;
      });
    browser.commands.getAll().then((commands) => {
      const key = commands.find((c) => c.name === action)?.shortcut;
      if (key) button(action).title = key;
    });
  }
}
