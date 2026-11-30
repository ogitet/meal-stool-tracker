import { addDays, endOfMonth, startOfMonth, subMonths } from "date-fns";
import { SHAPES } from "./constants";
import { fromKey, toKey } from "./date";
import type { DateKey, Shape } from "./types";

/**
 * レポートの数字（Scope 11章 F-18）。月タブは表示中の月、半年タブは表示中の月までの6か月。
 * 食べなかった日は、起点日以降で昨日まで（今日は途中なので数えない）。運動した日は今日まで。
 */

export interface HabitMonth {
  /** 良い方の日数（食べなかった日・運動した日） */
  days: number;
  /** 数えた日数（月の日数。今月なら経過した日数） */
  of: number;
  /** 先月の同じころ（過去の月なら先月まるごと）との差 */
  diff: number;
  /** この月の中で最も長く続いた日数 */
  best: number;
  /** 曜日ごとの日数（月曜〜日曜）。やめるは食べた日、続けるは運動した日 */
  byWeekday: number[];
}

export interface StoolMonth {
  count: number;
  days: number;
  /** 形ごとの回数（硬い・普通・柔らかい・下痢の順） */
  shapes: number[];
}

export interface HalfMonth {
  /** 月の初日 */
  month: DateKey;
  clean: number;
  done: number;
  /** 今日を含む月（途中） */
  partial: boolean;
  /** 起点日より前で、数える日がない月 */
  empty: boolean;
  shapes: number[];
}

function prev(key: DateKey): DateKey {
  return toKey(addDays(fromKey(key), -1));
}

function keys(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let d = fromKey(from); toKey(d) <= to; d = addDays(d, 1)) out.push(toKey(d));
  return out;
}

const later = (a: DateKey, b: DateKey) => (a > b ? a : b);
const earlier = (a: DateKey, b: DateKey) => (a < b ? a : b);

/** 月の範囲。今日を含む月なら、やめるは昨日まで、続けるは今日まで。未来の月は空。 */
function ranges(month: Date, start: DateKey, today: DateKey) {
  const first = toKey(startOfMonth(month));
  const last = toKey(endOfMonth(month));
  const from = later(first, start);
  return {
    first,
    last,
    partial: first <= today && today <= last,
    reduce: { from, to: earlier(last, prev(today)) },
    keep: { from, to: earlier(last, today) },
  };
}

/** 比べる先月の範囲。今月は先月の同じ日まで、過去の月は先月まるごと。 */
function lastMonthRange(month: Date, to: DateKey, partial: boolean, start: DateKey) {
  const last = subMonths(startOfMonth(month), 1);
  const end = partial ? Math.min(fromKey(to).getDate(), endOfMonth(last).getDate()) : endOfMonth(last).getDate();
  const first = toKey(last);
  return { from: later(first, start), to: toKey(new Date(last.getFullYear(), last.getMonth(), end)) };
}

function longest(days: DateKey[], ok: (d: DateKey) => boolean): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = ok(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** 月曜を 0 とした曜日。 */
function weekdayIndex(key: DateKey): number {
  return (fromKey(key).getDay() + 6) % 7;
}

function byWeekday(days: Iterable<DateKey>, from: DateKey, to: DateKey): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const d of days) if (d >= from && d <= to) out[weekdayIndex(d)]! += 1;
  return out;
}

/** やめるの月（食べなかった日）。曜日ごとの数は、食べた日を数える。 */
export function quitMonth(eaten: ReadonlySet<DateKey>, start: DateKey, today: DateKey, month: Date): HabitMonth {
  const r = ranges(month, start, today);
  const days = keys(r.reduce.from, r.reduce.to);
  const clean = days.filter((d) => !eaten.has(d)).length;
  const lm = r.reduce.to >= r.reduce.from ? lastMonthRange(month, r.reduce.to, r.partial, start) : null;
  const lastClean = lm ? keys(lm.from, lm.to).filter((d) => !eaten.has(d)).length : 0;
  return {
    days: clean,
    of: days.length,
    diff: clean - lastClean,
    best: longest(days, (d) => !eaten.has(d)),
    byWeekday: byWeekday(eaten, r.first, earlier(r.last, today)),
  };
}

/** 続けるの月（運動した日）。 */
export function keepMonth(done: ReadonlySet<DateKey>, start: DateKey, today: DateKey, month: Date): HabitMonth {
  const r = ranges(month, start, today);
  const days = keys(r.keep.from, r.keep.to);
  const count = days.filter((d) => done.has(d)).length;
  const lm = r.keep.to >= r.keep.from ? lastMonthRange(month, r.keep.to, r.partial, start) : null;
  const lastCount = lm ? keys(lm.from, lm.to).filter((d) => done.has(d)).length : 0;
  return {
    days: count,
    of: days.length,
    diff: count - lastCount,
    best: longest(days, (d) => done.has(d)),
    byWeekday: byWeekday(done, r.first, r.keep.to),
  };
}

/** 便の月。 */
export function stoolMonth(stools: readonly { date: DateKey; shape: Shape }[], month: Date): StoolMonth {
  const first = toKey(startOfMonth(month));
  const last = toKey(endOfMonth(month));
  const inMonth = stools.filter((s) => s.date >= first && s.date <= last);
  return {
    count: inMonth.length,
    days: new Set(inMonth.map((s) => s.date)).size,
    shapes: SHAPES.map((shape) => inMonth.filter((s) => s.shape === shape).length),
  };
}

/** 表示中の月までの6か月（古い順）。 */
export function halfYear(
  eaten: ReadonlySet<DateKey>,
  done: ReadonlySet<DateKey>,
  stools: readonly { date: DateKey; shape: Shape }[],
  start: DateKey,
  today: DateKey,
  month: Date,
): HalfMonth[] {
  return [5, 4, 3, 2, 1, 0].map((n) => {
    const m = subMonths(startOfMonth(month), n);
    const keep = keepMonth(done, start, today, m);
    return {
      month: toKey(m),
      clean: quitMonth(eaten, start, today, m).days,
      done: keep.days,
      empty: keep.of === 0,
      partial: ranges(m, start, today).partial,
      shapes: stoolMonth(stools, m).shapes,
    };
  });
}

/** 半年の最初の日（便を読む範囲）。 */
export function halfYearStart(month: Date): DateKey {
  return toKey(subMonths(startOfMonth(month), 5));
}
