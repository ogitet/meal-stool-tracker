import { addDays, endOfMonth, startOfMonth, subMonths } from "date-fns";
import { fromKey, toKey } from "./date";
import type { DateKey } from "./types";

/**
 * やめる・続けるの数字（Scope 10章 F-14）。
 * 引数の days は、食べた日（やめる）または運動した日（続ける）の集合。
 */

function prevKey(key: DateKey): DateKey {
  return toKey(addDays(fromKey(key), -1));
}

/** start から end まで（両端を含む）の日付。start が end より後なら空。 */
function eachKey(start: DateKey, end: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let d = fromKey(start); toKey(d) <= end; d = addDays(d, 1)) out.push(toKey(d));
  return out;
}

/** 期間内（両端を含む）に入る日の数。 */
export function countBetween(days: ReadonlySet<DateKey>, start: DateKey, end: DateKey): number {
  let n = 0;
  for (const d of days) if (d >= start && d <= end) n += 1;
  return n;
}

/** 今月1日から今日までの日数（今月の食べた日数・やった日数）。 */
export function countThisMonth(days: ReadonlySet<DateKey>, today: DateKey): number {
  return countBetween(days, toKey(startOfMonth(fromKey(today))), today);
}

/**
 * 先月1日から、先月の同じ日までの日数（Scope 第2版 Q54）。先月に同じ日がなければ先月末まで。
 */
export function countLastMonthSoFar(days: ReadonlySet<DateKey>, today: DateKey): number {
  const t = fromKey(today);
  const last = subMonths(t, 1);
  const end = Math.min(t.getDate(), endOfMonth(last).getDate());
  const endKey = toKey(new Date(last.getFullYear(), last.getMonth(), end));
  return countBetween(days, toKey(startOfMonth(last)), endKey);
}

/**
 * 食べずに続いた日数（Scope 第2版 F-14、Q55）。最後に食べた日の翌日から今日まで（今日を含む）。
 * 今日食べていれば0。起点日以降に一度も食べていなければ、起点日から数える。
 */
export function cleanStreak(eaten: ReadonlySet<DateKey>, start: DateKey, today: DateKey): number {
  let n = 0;
  for (let d = today; d >= start && !eaten.has(d); d = prevKey(d)) n += 1;
  return n;
}

/** 起点日から今日までで、最も長かった、食べずに続いた日数（今続いている分を含む）。 */
export function bestCleanStreak(eaten: ReadonlySet<DateKey>, start: DateKey, today: DateKey): number {
  let best = 0;
  let run = 0;
  for (const d of eachKey(start, today)) {
    run = eaten.has(d) ? 0 : run + 1;
    best = Math.max(best, run);
  }
  return best;
}

/**
 * 続けたいことの連続日数（Scope 第2版 F-14、Q55）。今日まだやっていなければ、昨日までで数える。
 */
export function doneStreak(done: ReadonlySet<DateKey>, today: DateKey): number {
  let d = done.has(today) ? today : prevKey(today);
  let n = 0;
  while (done.has(d)) {
    n += 1;
    d = prevKey(d);
  }
  return n;
}

/** 最も長かった、やった日の連続日数。 */
export function bestDoneStreak(done: ReadonlySet<DateKey>): number {
  let best = 0;
  for (const d of done) {
    // 連続の始まりの日からだけ数える
    if (done.has(prevKey(d))) continue;
    let n = 0;
    for (let x = d; done.has(x); x = toKey(addDays(fromKey(x), 1))) n += 1;
    best = Math.max(best, n);
  }
  return best;
}

/** 期間内（両端を含む）で、起点日以降の食べなかった日の数。 */
function countCleanBetween(eaten: ReadonlySet<DateKey>, start: DateKey, from: DateKey, to: DateKey): number {
  return eachKey(from < start ? start : from, to).filter((d) => !eaten.has(d)).length;
}

/**
 * 今月の食べなかった日の数（Scope 10章）。今月1日から昨日まで。今日は途中なので数えない。
 */
export function cleanThisMonth(eaten: ReadonlySet<DateKey>, start: DateKey, today: DateKey): number {
  const t = fromKey(today);
  if (t.getDate() === 1) return 0;
  return countCleanBetween(eaten, start, toKey(startOfMonth(t)), prevKey(today));
}

/**
 * 先月1日から、先月の同じ日（昨日の日付）までの食べなかった日の数（Scope 10章）。
 * 先月に同じ日がなければ先月末まで。今日が1日なら、今月と同じく 0。
 */
export function cleanLastMonthSoFar(eaten: ReadonlySet<DateKey>, start: DateKey, today: DateKey): number {
  const t = fromKey(today);
  if (t.getDate() === 1) return 0;
  const last = subMonths(t, 1);
  const end = Math.min(t.getDate() - 1, endOfMonth(last).getDate());
  return countCleanBetween(
    eaten,
    start,
    toKey(startOfMonth(last)),
    toKey(new Date(last.getFullYear(), last.getMonth(), end)),
  );
}

/** 先月の同じころとの差の表記。「+9」「−2」「±0」。 */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0";
}

/** 記録のリングに出す数字（Strategy Q76）。 */
export interface HabitStats {
  /** 連続日数 */
  streak: number;
  /** 最長の連続日数 */
  best: number;
  /** 今月の良い日数（食べなかった日・運動した日） */
  month: number;
  /** 今月の良い日数と、先月の同じころとの差 */
  diff: number;
}

/** やめるの数字。良い日は食べなかった日。 */
export function quitStats(eaten: ReadonlySet<DateKey>, start: DateKey, today: DateKey): HabitStats {
  const month = cleanThisMonth(eaten, start, today);
  return {
    streak: cleanStreak(eaten, start, today),
    best: bestCleanStreak(eaten, start, today),
    month,
    diff: month - cleanLastMonthSoFar(eaten, start, today),
  };
}

/** 続けるの数字。良い日は運動した日。 */
export function keepStats(done: ReadonlySet<DateKey>, today: DateKey): HabitStats {
  const month = countThisMonth(done, today);
  return {
    streak: doneStreak(done, today),
    best: bestDoneStreak(done),
    month,
    diff: month - countLastMonthSoFar(done, today),
  };
}
