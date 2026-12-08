import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Checks that every text/background pair in src/styles.css meets WCAG AA
// (4.5:1) in both light and dark mode. See docs/08-design-standards.md.

const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");

function tokens(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in styles.css`);
  const body = css.slice(start, css.indexOf("}", start));
  const map = new Map<string, string>();
  for (const [, name, value] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    map.set(name!, value!.trim());
  }
  return map;
}

/** Relative luminance of an opaque `oklch(L C H)` colour, after clamping to sRGB. */
function luminance(value: string): number {
  const match = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(value);
  if (!match) throw new Error(`Expected an opaque oklch() colour, got ${value}`);
  const [l, c, h] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const lms = [
    (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    (l - 0.0894841775 * a - 1.291485548 * b) ** 3,
  ] as const;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const r = clamp(4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2]);
  const g = clamp(-1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2]);
  const bl = clamp(-0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2]);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const pairs: [text: string, background: string][] = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["primary", "card"],
  ["primary", "background"],
  ["primary-foreground", "primary"],
  ["accent-foreground", "accent"],
  ["secondary-foreground", "secondary"],
  ["destructive-foreground", "destructive"],
  ["sale", "card"],
  ["sale", "background"],
  ["sale", "sale-soft"],
  ["sale-foreground", "sale"],
  ["expense", "card"],
  ["expense", "expense-soft"],
  ["expense-foreground", "expense"],
  ["deni", "card"],
  ["deni", "deni-soft"],
  ["deni-foreground", "deni"],
  ["gold-foreground", "gold"],
  ["hero-foreground", "hero-from"],
  ["brand-foreground", "brand-from"],
  ["foreground", "tint"],
  ["muted-foreground", "tint"],
  ["primary", "tint"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-primary-foreground", "sidebar-primary"],
];

const light = tokens(":root");
const dark = new Map([...light, ...tokens(".dark")]);
const darkSheet = new Map([...dark, ...tokens(".dark .surface-light")]);

describe.each([
  ["light", light],
  ["dark", dark],
  ["dark-mode light sheet", darkSheet],
])("%s mode contrast", (_mode, theme) => {
  it.each(pairs)("%s on %s is at least 4.5:1", (text, background) => {
    const ratio = contrast(theme.get(text)!, theme.get(background)!);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
