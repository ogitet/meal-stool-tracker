export type Shape = "hard" | "normal" | "soft" | "diarrhea";
export type Amount = "small" | "normal" | "large";
export type Feeling = "clear" | "residual";

/** 暦日。"2026-11-10" 形式（端末のローカル時刻基準）。 */
export type DateKey = string;

export interface Stool {
  id: string;
  date: DateKey;
  occurredAt: Date;
  shape: Shape;
  amount?: Amount;
  feeling?: Feeling;
  /** 端末に保存済みで、まだサーバーに届いていない（未同期） */
  pending?: boolean;
}

/** やめる（reduce）と続ける（keep）。項目は各1つに固定（Strategy Q75）。 */
export type HabitKind = "reduce" | "keep";

/** 「その日にその項目が起きた」の記録。同じ日の同じ項目は1件（Scope Q51）。 */
export interface Mark {
  date: DateKey;
  itemId: string;
  /** 端末に保存済みで、まだサーバーに届いていない（未同期） */
  pending?: boolean;
}

/** 期間の読み込みの状態。 */
export interface RangeState<T> {
  items: T[];
  loading: boolean;
  error: string | null;
}
