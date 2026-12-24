import { type Pattern, parse, type Rule } from "./rules";

export interface Block {
  folder: string;
  disabled: boolean;
  text: string;
}

export function blocks(rules: Rule[]): Block[] {
  const result: Block[] = [];
  for (const rule of rules) {
    const last = result.at(-1);
    const text = rule.host + rule.path;
    // 旧版の並び順は優先順位なので、離れた同名フォルダを統合しない。
    if (last && !rule.start && last.folder === rule.folder && last.disabled === !!rule.disabled) {
      last.text += `\n${text}`;
    } else result.push({ folder: rule.folder, disabled: !!rule.disabled, text });
  }
  return result;
}

export function compile(block: Block): Rule[] {
  if (!block.folder) throw new Error("振り分け先を選択してください。");
  const patterns = parseLines(block.text);
  if (!patterns.length) throw new Error("ドメインを1件以上入力してください。");
  return patterns.map((pattern, index) => ({
    ...pattern,
    folder: block.folder,
    ...(block.disabled ? { disabled: true } : {}),
    ...(index === 0 ? { start: true } : {}),
  }));
}

export function parseLines(text: string) {
  const patterns: Pattern[] = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try {
      patterns.push(parse(line));
    } catch {
      throw new Error(`${index + 1}行目を確認してください。ドメインとパスだけを指定します。`);
    }
  }
  return patterns;
}
