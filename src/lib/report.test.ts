import { describe, expect, test } from "vite-plus/test";
import { fromKey } from "./date";
import { halfYear, halfYearStart, keepMonth, quitMonth, stoolMonth } from "./report";

// 例データ（src/demo/store.ts）と同じ形。今日は 2026-11-29（日）、起点日は 10/4
const TODAY = "2026-11-29";
const START = "2026-10-04";
const NOV = fromKey("2026-11-15");
const OCT = fromKey("2026-10-15");
const eaten = new Set([
  ...[5, 8, 10, 13, 16, 17, 19, 22, 23, 26, 27, 29, 31].map((d) => `2026-10-${String(d).padStart(2, "0")}`),
  ...[2, 6, 12, 23, 27].map((d) => `2026-11-${String(d).padStart(2, "0")}`),
]);

describe("やめる（月タブ）", () => {
  test("今月は昨日までの食べなかった日。先月の同じ日までと比べる", () => {
    const m = quitMonth(eaten, START, TODAY, NOV);
    expect(m).toMatchObject({ days: 23, of: 28, diff: 9, best: 10 });
  });

  test("曜日ごとの数は、食べた日を数える（月曜始まり）", () => {
    // 11/2 月、11/6 金、11/12 木、11/23 月、11/27 金
    expect(quitMonth(eaten, START, TODAY, NOV).byWeekday).toEqual([2, 0, 0, 1, 2, 0, 0]);
  });

  test("過去の月は月末まで数え、先月まるごとと比べる。起点日より前は数えない", () => {
    // 10/4〜10/31 の28日のうち、食べた13日を引く。9月は起点日より前なので 0
    expect(quitMonth(eaten, START, TODAY, OCT)).toMatchObject({ days: 15, of: 28, diff: 15 });
  });

  test("未来の月は空", () => {
    expect(quitMonth(eaten, START, TODAY, fromKey("2026-12-10"))).toMatchObject({ days: 0, of: 0, diff: 0, best: 0 });
  });
});

describe("続ける（月タブ）", () => {
  const done = new Set(["2026-10-27", "2026-11-01", "2026-11-02", "2026-11-03", "2026-11-28", "2026-11-29"]);

  test("今月は今日まで数え、先月の同じ日までと比べる", () => {
    const m = keepMonth(done, START, TODAY, NOV);
    expect(m).toMatchObject({ days: 5, of: 29, diff: 4, best: 3 });
    // 11/1 日、11/2 月、11/3 火、11/28 土、11/29 日
    expect(m.byWeekday).toEqual([1, 1, 0, 0, 0, 1, 2]);
  });
});

describe("便", () => {
  test("回数、記録した日数、形ごとの回数", () => {
    const s = stoolMonth(
      [
        { date: "2026-11-01", shape: "normal" },
        { date: "2026-11-01", shape: "soft" },
        { date: "2026-11-03", shape: "hard" },
        { date: "2026-10-31", shape: "diarrhea" },
      ],
      NOV,
    );
    expect(s).toEqual({ count: 3, days: 2, shapes: [1, 1, 1, 0] });
  });
});

describe("半年タブ", () => {
  test("表示中の月までの6か月を古い順に。今日を含む月は途中", () => {
    const h = halfYear(eaten, new Set(), [], START, TODAY, NOV);
    expect(h.map((m) => m.month)).toEqual([
      "2026-06-01",
      "2026-07-01",
      "2026-08-01",
      "2026-09-01",
      "2026-10-01",
      "2026-11-01",
    ]);
    expect(h.map((m) => m.clean)).toEqual([0, 0, 0, 0, 15, 23]);
    expect(h.map((m) => m.partial)).toEqual([false, false, false, false, false, true]);
    expect(h.map((m) => m.empty)).toEqual([true, true, true, true, false, false]);
    expect(halfYearStart(NOV)).toBe("2026-06-01");
  });
});
