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

/** 記録を日付ごと・種類ごとにまとめる。 */
export function marksByDay(
  marks: readonly Mark[],
  keepIds: ReadonlySet<string>,
): Map<DateKey, Record<HabitKind, Mark[]>> {
  const out = new Map<DateKey, Record<HabitKind, Mark[]>>();
  for (const m of marks) {
    const day = out.get(m.date) ?? { reduce: [], keep: [] };
    day[kindOfMark(m, keepIds)].push(m);
    out.set(m.date, day);
  }
  return out;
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
