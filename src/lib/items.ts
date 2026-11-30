import type { DateKey, HabitKind, Mark } from "./types";

/**
 * 項目は「やめる」と「続ける」の2つに固定する（Strategy Q75、Scope 10章）。
 * 新しい記録はこの項目IDで書く。第2版の記録（パン・お菓子・利用者が足した項目）も、種類で見分けて数える。
 */
export const QUIT_ID = "quit";
export const KEEP_ID = "exercise";

/** 画面のラベル（Structure 12章）。 */
export const LABEL: Record<HabitKind | "stool", string> = { reduce: "やめる", keep: "続ける", stool: "便" };

/** 第2版の項目（`items` コレクション）のうち、続けたいことの項目ID。読めないときも初期の運動は続けるに数える。 */
export function keepIdsOf(items: readonly { id: string; kind: HabitKind }[]): Set<string> {
  return new Set([KEEP_ID, ...items.filter((i) => i.kind === "keep").map((i) => i.id)]);
}

/** 記録の種類。続けたいことの項目でなければ、やめる（第2版の減らしたいもの）とみなす。 */
export function kindOfMark(mark: Mark, keepIds: ReadonlySet<string>): HabitKind {
  return keepIds.has(mark.itemId) ? "keep" : "reduce";
}

/** 日付ごと・種類ごとの記録。 */
export type ByDay = Map<DateKey, Record<HabitKind, Mark[]>>;

/** 記録を日付ごと・種類ごとにまとめる。 */
export function marksByDay(marks: readonly Mark[], keepIds: ReadonlySet<string>): ByDay {
  const out: ByDay = new Map();
  for (const m of marks) {
    const day = out.get(m.date) ?? { reduce: [], keep: [] };
    day[kindOfMark(m, keepIds)].push(m);
    out.set(m.date, day);
  }
  return out;
}

/** 食べた日（やめるの記録がある日）と、運動した日（続けるの記録がある日）の集合。数字の計算に渡す。 */
export function daySets(byDay: ByDay): { eaten: Set<DateKey>; done: Set<DateKey> } {
  const eaten = new Set<DateKey>();
  const done = new Set<DateKey>();
  for (const [d, day] of byDay) {
    if (day.reduce.length) eaten.add(d);
    if (day.keep.length) done.add(d);
  }
  return { eaten, done };
}

/**
 * 日の状態。食べなかった日は起点日以降の過去の日だけ。今日は途中として塗らない（Structure Q66）。
 * 読み込み中は、食べなかった日を塗らない。
 */
export function dayState(
  byDay: ByDay,
  date: DateKey,
  today: DateKey,
  startDate: DateKey,
  loading: boolean,
): { eaten: boolean; done: boolean; clean: boolean } {
  const day = byDay.get(date);
  const eaten = (day?.reduce.length ?? 0) > 0;
  const done = (day?.keep.length ?? 0) > 0;
  const clean = !loading && !eaten && date >= startDate && date < today;
  return { eaten, done, clean };
}

/** 記録の文書ID。日付と項目から決め、同じ日の同じ項目を1件にする（06-tech Q72）。 */
export function markId(date: DateKey, itemId: string): string {
  return `${date}_${itemId}`;
}

/**
 * 初版の食事記録の引き継ぎ（Scope F-16、06-tech 10章）。
 * パンのカテゴリを含む日を「パン」、お菓子グループのカテゴリを含む日を「お菓子」の記録にする（どちらも、やめるとして数える）。
 * 起点日は食事記録の最も古い日。食事記録がなければ null。
 */
export function marksFromMeals(
  meals: { date: DateKey; categoryIds: string[] }[],
  breadIds: ReadonlySet<string>,
  sweetsIds: ReadonlySet<string>,
): { marks: Mark[]; startDate: DateKey | null } {
  const ids = new Map<string, Mark>();
  let startDate: DateKey | null = null;
  for (const m of meals) {
    if (startDate === null || m.date < startDate) startDate = m.date;
    for (const c of m.categoryIds) {
      const itemId = breadIds.has(c) ? "bread" : sweetsIds.has(c) ? "sweets" : null;
      if (itemId) ids.set(markId(m.date, itemId), { date: m.date, itemId });
    }
  }
  return { marks: [...ids.values()].sort((a, b) => (a.date < b.date ? -1 : 1)), startDate };
}
