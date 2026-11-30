import { describe, expect, test } from "vite-plus/test";
import {
  bestCleanStreak,
  cleanLastMonthSoFar,
  cleanThisMonth,
  bestDoneStreak,
  cleanStreak,
  countLastMonthSoFar,
  countThisMonth,
  doneStreak,
  keepStats,
  quitStats,
  signed,
} from "./habits";

const set = (...days: string[]) => new Set(days);

describe("月の日数", () => {
  const days = set("2026-10-01", "2026-10-26", "2026-10-27", "2026-11-01", "2026-11-26", "2026-11-27");

  test("今月は1日から今日まで", () => {
    expect(countThisMonth(days, "2026-11-26")).toBe(2);
  });

  test("先月は同じ日まで", () => {
    expect(countLastMonthSoFar(days, "2026-11-26")).toBe(2);
  });

  test("先月に同じ日がなければ先月末まで", () => {
    expect(countLastMonthSoFar(set("2026-02-28", "2026-03-01"), "2026-03-31")).toBe(1);
  });

  test("1月は前年の12月と比べる", () => {
    expect(countLastMonthSoFar(set("2025-12-05", "2025-12-20"), "2027-01-10")).toBe(0);
    expect(countLastMonthSoFar(set("2026-12-05", "2026-12-20"), "2027-01-10")).toBe(1);
  });
});

describe("食べずに続いた日数", () => {
  const start = "2026-11-01";

  test("最後に食べた日の翌日から今日まで（今日を含む）", () => {
    expect(cleanStreak(set("2026-11-20"), start, "2026-11-26")).toBe(6);
  });

  test("今日食べたら0", () => {
    expect(cleanStreak(set("2026-11-26"), start, "2026-11-26")).toBe(0);
  });

  test("一度も食べていなければ起点日から数える", () => {
    expect(cleanStreak(set(), start, "2026-11-10")).toBe(10);
    expect(cleanStreak(set("2026-10-20"), start, "2026-11-10")).toBe(10);
  });

  test("自己ベストは今続いている分を含む", () => {
    expect(bestCleanStreak(set("2026-11-03", "2026-11-05"), start, "2026-11-12")).toBe(7);
    expect(bestCleanStreak(set("2026-11-12"), start, "2026-11-14")).toBe(11);
  });
});

describe("続けたいことの連続日数", () => {
  test("今日やっていれば今日まで", () => {
    expect(doneStreak(set("2026-11-24", "2026-11-25", "2026-11-26"), "2026-11-26")).toBe(3);
  });

  test("今日まだなら昨日までで数え、途切れとしない", () => {
    expect(doneStreak(set("2026-11-24", "2026-11-25"), "2026-11-26")).toBe(2);
  });

  test("昨日もやっていなければ0", () => {
    expect(doneStreak(set("2026-11-23"), "2026-11-26")).toBe(0);
  });

  test("自己ベスト", () => {
    expect(bestDoneStreak(set("2026-10-30", "2026-10-31", "2026-11-01", "2026-11-05"))).toBe(3);
    expect(bestDoneStreak(set())).toBe(0);
  });
});

describe("今月の食べなかった日", () => {
  const eaten = set("2026-10-05", "2026-10-20", "2026-11-02", "2026-11-27");

  test("今月1日から昨日まで。今日は数えない", () => {
    // 11/1〜11/28 の28日から、食べた2日を引く
    expect(cleanThisMonth(eaten, "2026-10-01", "2026-11-29")).toBe(26);
  });

  test("先月は1日から、先月の同じ日（昨日の日付）まで", () => {
    // 10/1〜10/28 の28日から、食べた2日を引く
    expect(cleanLastMonthSoFar(eaten, "2026-10-01", "2026-11-29")).toBe(26);
  });

  test("起点日より前の日は数えない", () => {
    expect(cleanLastMonthSoFar(eaten, "2026-10-21", "2026-11-29")).toBe(8);
    expect(cleanThisMonth(eaten, "2026-11-20", "2026-11-29")).toBe(8);
  });

  test("今日が1日なら、今月も先月も0", () => {
    expect(cleanThisMonth(eaten, "2026-10-01", "2026-12-01")).toBe(0);
    expect(cleanLastMonthSoFar(eaten, "2026-10-01", "2026-12-01")).toBe(0);
  });

  test("先月に同じ日がなければ先月末まで", () => {
    // 3/31 の昨日は 3/30。2月は28日まで
    expect(cleanLastMonthSoFar(set(), "2026-01-01", "2026-03-31")).toBe(28);
  });
});

describe("差の表記", () => {
  test("増えたら +、減ったら −（全角でなくマイナス記号）、同じなら ±0", () => {
    expect(signed(9)).toBe("+9");
    expect(signed(-2)).toBe("−2");
    expect(signed(0)).toBe("±0");
  });
});

describe("リングの数字", () => {
  test("やめるは、食べなかった日を数える", () => {
    // 起点 10/1。食べたのは 10/5 と 11/20
    const eaten = set("2026-10-05", "2026-11-20");
    expect(quitStats(eaten, "2026-10-01", "2026-11-25")).toEqual({
      streak: 5, // 11/21〜11/25
      best: 45, // 10/6〜11/19
      month: 23, // 11/1〜11/24 の24日から 11/20 を引く
      diff: 23 - 23, // 10/1〜10/24 の24日から 10/5 を引く
    });
  });

  test("続けるは、運動した日を数える", () => {
    const done = set("2026-10-01", "2026-10-02", "2026-10-03", "2026-11-24", "2026-11-25");
    expect(keepStats(done, "2026-11-25")).toEqual({ streak: 2, best: 3, month: 2, diff: 2 - 3 });
  });
});
