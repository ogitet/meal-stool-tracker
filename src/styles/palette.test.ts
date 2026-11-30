import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";

/**
 * 配色のコントラスト比（Surface 11章）。global.css の :root から色を読み、明るい配色と暗い配色の両方で確かめる。
 * 色を変えて落ちたら、色を直すか、docs/05-surface.md の表と一緒に見直す。
 */
type Theme = "light" | "dark";

const css = readFileSync(new URL("./global.css", import.meta.url), "utf8");
const root = /:root \{([^}]*)\}/.exec(css)?.[1] ?? "";

/** --name: #hex; と --name: light-dark(#hex, #hex); を読む（半透明の色は対象外）。 */
const tokens = new Map<string, Record<Theme, string>>();
for (const m of root.matchAll(
  /--(?<name>[\w-]+):\s*(?:light-dark\((?<light>#[0-9a-f]{3,6}), (?<dark>#[0-9a-f]{3,6})\)|(?<both>#[0-9a-f]{3,6}));/g,
)) {
  const { name = "", both = "", light = both, dark = both } = m.groups ?? {};
  tokens.set(name, { light, dark });
}

function luminance(hex: string): number {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/g, "$&$&") : hex;
  const channel = (i: number) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function tone(theme: Theme, name: string): number {
  const t = tokens.get(name);
  if (!t) throw new Error(`--${name} が :root にない`);
  return luminance(t[theme]);
}

function contrast(theme: Theme, a: string, b: string): number {
  const [x, y] = [tone(theme, a), tone(theme, b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** 文字と、その下の色。WCAG AA（4.5 以上）。 */
const TEXT: [string, string][] = [
  ["on-ground", "ground"],
  ["ink", "paper"],
  ["ink", "paper-2"],
  ["muted", "ground"],
  ["muted", "paper"],
  ["muted", "paper-2"],
  ["on-accent", "accent"],
  ["accent-deep", "paper"],
  ["accent-deep", "ground"],
  ["on-ink", "ink"],
  ["on-danger", "danger"],
  ["danger", "paper"],
  ["danger", "ground"],
  // 食べた日の丸の日付、リングの台と内側の丸の上の文字（Surface 11章）
  ["ink", "soft"],
  ["ink", "dock"],
  ["muted", "dock"],
  ["ink", "disc"],
  // 無効のボタン
  ["muted", "soft"],
];

/** 形や塗りで見分ける印（3 以上）。食べなかった日の丸、運動の輪、便の印。 */
const MARKS: [string, string][] = [
  ["accent", "ground"],
  ["accent", "paper"],
  ["ring", "ground"],
  ["ring", "paper"],
  ["stool", "ground"],
  ["stool", "paper"],
  ["stool", "disc"],
  // リングの中のアイコン
  ["accent-deep", "disc"],
];

describe.each<Theme>(["light", "dark"])("配色（%s）", (theme) => {
  test.each(TEXT)("--%s／--%s は 4.5 以上", (fg, bg) => {
    expect(contrast(theme, fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  test.each(MARKS)("--%s／--%s は 3 以上", (fg, bg) => {
    expect(contrast(theme, fg, bg)).toBeGreaterThanOrEqual(3);
  });

  // 食べた日の丸は、食べなかった日の藍の丸と明るさでも見分けられる
  test("食べなかった日の丸と、食べた日の丸は 3 以上離れる", () => {
    expect(contrast(theme, "accent", "soft")).toBeGreaterThanOrEqual(3);
  });
});
