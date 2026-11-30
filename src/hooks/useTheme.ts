import { useCallback, useState } from "react";

/**
 * 配色の切り替え（Scope F-17、Q77）。明るい／暗いの2つ。
 * 選ぶまでは端末の設定（prefers-color-scheme）に従い、選んだら端末（localStorage）に保存して :root[data-theme] で固定する。
 */
export type Theme = "light" | "dark";

const KEY = "theme";
/** ブラウザーの枠の色（theme-color）。global.css の --ground と同じ色（Surface 11章）。 */
export const THEME_COLOR: Record<Theme, string> = { light: "#FFFFFF", dark: "#121110" };

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

function current(): Theme {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function apply(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = THEME_COLOR[theme];
  }
}

/** 起動時に、保存した配色を当てる。描画の前に呼ぶ（main.tsx）。 */
export function applyStoredTheme(): void {
  const t = stored();
  if (t) apply(t);
}

export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(current);
  const toggle = useCallback(() => {
    const next: Theme = current() === "dark" ? "light" : "dark";
    apply(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // 保存できなくても、開いている間は切り替わる
    }
    setTheme(next);
  }, []);
  return { theme, toggle };
}
