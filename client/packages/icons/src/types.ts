import type { iconRegistry } from "./registry";
type Registry = typeof iconRegistry;
export type IconName<Provider extends keyof Registry = "glyphs"> =
  keyof Registry[Provider];
export type AnyIconName = keyof Registry["glyphs"] | keyof Registry["brand"];
