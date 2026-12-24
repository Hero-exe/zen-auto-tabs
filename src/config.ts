import type { Pattern, Rule } from "./rules";

export interface Config {
  exclusions?: Pattern[];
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
