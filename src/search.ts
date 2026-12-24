export function matches(query: string, ...fields: string[]) {
  const terms = query.normalize("NFKC").toLowerCase().trim().split(/\s+/);
  const haystack = fields.join("\n").normalize("NFKC").toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

export function matchesFilter(filter: string, enabled: boolean, attention: boolean) {
  switch (filter) {
    case "on":
      return enabled;
    case "off":
      return !enabled;
    case "attention":
      return attention;
    default:
      return true;
  }
}

export function selection(checked: boolean[], visible: boolean[]) {
  let total = 0,
    shown = 0,
    selected = 0;
  for (let i = 0; i < checked.length; i++) {
    if (checked[i]) total++;
    if (!visible[i]) continue;
    shown++;
    if (checked[i]) selected++;
  }
  return { total, shown, selected };
}
