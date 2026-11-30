import type { ReactNode } from "react";

/**
 * アイコン（Surface 11章）。数字の意味は文字のラベルの代わりにアイコンで示す。
 * 色は currentColor。飾りなので読み上げない（意味はボタンや数字の aria-label で伝える）。
 */
type Props = { size?: number };

function Svg({ size = 24, children }: Props & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

/** やめる：ひと口かじったクッキー。 */
export function CookieIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M12 3a9 9 0 1 0 9 9c-2.5 0-4.2-1.7-4.2-4.2-2.5 0-4.8-2.3-4.8-4.8ZM7.2 10a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0ZM11.2 14.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0ZM6.8 15.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0ZM14.8 16a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0Z"
      />
    </Svg>
  );
}

/** 続ける：ダンベル。 */
export function DumbbellIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path fill="currentColor" d="M2.5 10h2v4h-2ZM5.5 7h3v10h-3ZM15.5 7h3v10h-3ZM19.5 10h2v4h-2ZM8.5 11h7v2h-7Z" />
    </Svg>
  );
}

/** 連続：炎。中央の大きな炎の左右に小さな炎。内側をくり抜き、雫に見えないようにする。 */
export function FlameIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M12 2c1 3.5 4.5 5.5 4.5 9.5 0-1.6.9-2.8 2-3.5.8 1.8 1.5 3.6 1.5 5.5A8 8 0 0 1 4 13.5c0-3 1.6-5.3 3.5-7 0 2 1 3.3 2.2 4C10 7.8 11.2 5 12 2ZM12 20.5a3.3 3.3 0 0 0 3.3-3.3c0-1.9-1.4-3-2.4-4.7-.8 1.4-1.4 2.1-2.4 3-.8.8-1.8 1.5-1.8 3.1A3.3 3.3 0 0 0 12 20.5Z"
      />
    </Svg>
  );
}

/** 最長：王冠。 */
export function CrownIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path fill="currentColor" d="M3 7.5l5 4 4-6 4 6 5-4-1.7 9.5H4.7ZM4.7 18.5h14.6v2H4.7Z" />
    </Svg>
  );
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** 今月：カレンダー。 */
export function CalendarIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path
        {...stroke}
        d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V8A1.5 1.5 0 0 1 5 6.5ZM3.5 10.5h17M8 4v4M16 4v4"
      />
    </Svg>
  );
}

/** 先月の同じころとの差：右上がりの矢印。 */
export function TrendIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path {...stroke} d="M3 17l6-6 4 4 8-8M15 7h6v6" />
    </Svg>
  );
}

/** レポート：棒グラフ。 */
export function ChartIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path {...stroke} strokeWidth={2.6} d="M5 20v-8M12 20V5M19 20v-12" />
    </Svg>
  );
}

/** 暗い配色にする：月。 */
export function MoonIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path {...stroke} strokeWidth={2.2} d="M20 14.6A8 8 0 1 1 9.4 4a6.4 6.4 0 0 0 10.6 10.6Z" />
    </Svg>
  );
}

/** 明るい配色にする：太陽。 */
export function SunIcon({ size }: Props) {
  return (
    <Svg size={size}>
      <path
        {...stroke}
        strokeWidth={2.2}
        d="M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7ZM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"
      />
    </Svg>
  );
}

export function ChevronIcon({ dir, size = 22 }: Props & { dir: "left" | "right" }) {
  return (
    <Svg size={size}>
      <path {...stroke} d={dir === "left" ? "M14.5 6l-6 6 6 6" : "M9.5 6l6 6-6 6"} />
    </Svg>
  );
}

export function CloseIcon({ size = 22 }: Props) {
  return (
    <Svg size={size}>
      <path {...stroke} d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function CheckIcon({ size = 14 }: Props) {
  return (
    <Svg size={size}>
      <path {...stroke} strokeWidth={3} d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  );
}
