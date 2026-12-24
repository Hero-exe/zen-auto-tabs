import type { Rule } from "./rules";

interface Config {
  enabled: boolean;
  rules: Rule[];
}
export async function loadConfig(): Promise<Config | undefined> {
  const { config } = await browser.storage.local.get("config");
  return config as Config | undefined;
}
export function saveConfig(config: Config) {
  return browser.storage.local.set({ config });
}
