import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Checks that every text/background pair in src/styles.css meets WCAG AA
// (4.5:1) in light and dark mode and on the navy wallet screens. See docs/08-design-standards.md.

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

/** Follows `var(--name)` to the value it stands for. */
function resolve(theme: Map<string, string>, value: string): string {
  const ref = /^var\(--([\w-]+)\)$/.exec(value);
  return ref ? resolve(theme, theme.get(ref[1]!)!) : value;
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
  ["brand-foreground", "brand-to"],
  ["foreground", "tint"],
  ["muted-foreground", "tint"],
  ["primary", "tint"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-primary-foreground", "sidebar-primary"],
];

// Text on the navy wallet screens: white and soft blue on navy and on glass.
const bankPairs: [text: string, background: string][] = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["primary-foreground", "primary"],
  ["sale", "background"],
  ["expense", "background"],
  ["deni", "background"],
  ["gold-foreground", "gold"],
];

// The light sheet on those screens.
const sheetPairs: [text: string, background: string][] = [
  ["foreground", "card"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["primary", "card"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["sale", "card"],
  ["sale", "sale-soft"],
  ["expense", "card"],
  ["expense", "expense-soft"],
  ["deni", "card"],
  ["deni", "deni-soft"],
  ["gold-foreground", "gold"],
];

const light = tokens(":root");
const dark = new Map([...light, ...tokens(".dark")]);
const bankLight = new Map([...light, ...tokens(".bank")]);
const bankDark = new Map([...dark, ...tokens(".bank"), ...tokens(".dark .bank")]);
const sheetLight = new Map([...light, ...tokens(".bank-sheet")]);
const sheetDark = new Map([...dark, ...tokens(".bank-sheet"), ...tokens(".dark .bank-sheet")]);

function check(theme: Map<string, string>, text: string, background: string) {
  return contrast(resolve(theme, theme.get(text)!), resolve(theme, theme.get(background)!));
}

describe.each([
  ["light", light, pairs],
  ["dark", dark, pairs],
  ["light wallet", bankLight, bankPairs],
  ["dark wallet", bankDark, bankPairs],
  ["light wallet sheet", sheetLight, sheetPairs],
  ["dark wallet sheet", sheetDark, sheetPairs],
] as const)("%s contrast", (_mode, theme, list) => {
  it.each(list)("%s on %s is at least 4.5:1", (text, background) => {
    expect(check(theme, text, background)).toBeGreaterThanOrEqual(4.5);
  });
});

// The sky-blue "hot" card copies the prototype's colours, which only reach the
// 3:1 that WCAG allows for large or bold text. Keep its text large and bold.
describe.each([
  ["light", light],
  ["dark", dark],
] as const)("%s hero card", (_mode, theme) => {
  it("large text on the light end is at least 3:1", () => {
    expect(check(theme, "hero-foreground", "hero-from")).toBeGreaterThanOrEqual(3);
  });
  it("large text on the dark end is at least 3:1", () => {
    expect(check(theme, "hero-foreground", "hero-to")).toBeGreaterThanOrEqual(3);
  });
});
