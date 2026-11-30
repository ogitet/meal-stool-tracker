import { describe, expect, test } from "vite-plus/test";
import { daySets, dayState, keepIdsOf, kindOfMark, marksByDay, marksFromMeals } from "./items";

describe("記録の種類", () => {
  const keep = keepIdsOf([
    { id: "bread", kind: "reduce" },
    { id: "stretch", kind: "keep" },
  ]);

  test("運動と、第2版で続けたいことにした項目は続ける", () => {
    expect(kindOfMark({ date: "2026-11-01", itemId: "exercise" }, keep)).toBe("keep");
    expect(kindOfMark({ date: "2026-11-01", itemId: "stretch" }, keep)).toBe("keep");
  });

  test("それ以外（やめる、パン、お菓子、足した項目）はやめる", () => {
    for (const itemId of ["quit", "bread", "sweets", "ramen"]) {
      expect(kindOfMark({ date: "2026-11-01", itemId }, keep)).toBe("reduce");
    }
  });

  test("項目を読めなくても、運動は続けるに数える", () => {
    expect(kindOfMark({ date: "2026-11-01", itemId: "exercise" }, keepIdsOf([]))).toBe("keep");
  });

  test("日付ごと・種類ごとにまとめる", () => {
    const day = marksByDay(
      [
        { date: "2026-11-02", itemId: "bread" },
        { date: "2026-11-02", itemId: "sweets" },
        { date: "2026-11-02", itemId: "exercise" },
        { date: "2026-11-03", itemId: "quit" },
      ],
      keep,
    );
    expect(day.get("2026-11-02")?.reduce.map((m) => m.itemId)).toEqual(["bread", "sweets"]);
    expect(day.get("2026-11-02")?.keep.map((m) => m.itemId)).toEqual(["exercise"]);
    expect(day.get("2026-11-03")?.keep).toEqual([]);
  });
});

describe("初版の食事記録の引き継ぎ", () => {
  const bread = new Set(["staple_bread"]);
  const sweets = new Set(["sweets_choco", "sweets_sweetbread"]);

  test("パンとお菓子グループを含む日を、1日1件ずつ記録にする", () => {
    const r = marksFromMeals(
      [
        { date: "2026-11-12", categoryIds: ["staple_bread", "protein_egg"] },
        { date: "2026-11-12", categoryIds: ["staple_bread", "sweets_choco"] },
        { date: "2026-11-10", categoryIds: ["staple_rice"] },
        { date: "2026-11-11", categoryIds: ["sweets_sweetbread", "sweets_choco"] },
      ],
      bread,
      sweets,
    );
    expect(r.startDate).toBe("2026-11-10");
    expect(r.marks).toEqual([
      { date: "2026-11-11", itemId: "sweets" },
      { date: "2026-11-12", itemId: "bread" },
      { date: "2026-11-12", itemId: "sweets" },
    ]);
  });

  test("食事記録がなければ起点日はない", () => {
    expect(marksFromMeals([], bread, sweets)).toEqual({ marks: [], startDate: null });
  });
});

describe("日ごとの集合と状態", () => {
  const byDay = marksByDay(
    [
      { date: "2026-11-01", itemId: "quit" },
      { date: "2026-11-01", itemId: "exercise" },
      { date: "2026-11-02", itemId: "bread" },
      { date: "2026-11-03", itemId: "exercise" },
    ],
    keepIdsOf([]),
  );

  test("食べた日と運動した日に分ける", () => {
    expect(daySets(byDay)).toEqual({
      eaten: new Set(["2026-11-01", "2026-11-02"]),
      done: new Set(["2026-11-01", "2026-11-03"]),
    });
  });

  test("食べなかった日は、起点日以降の今日より前の日だけ", () => {
    expect(dayState(byDay, "2026-11-03", "2026-11-05", "2026-11-01", false)).toEqual({
      eaten: false,
      done: true,
      clean: true,
    });
    // 今日は途中なので塗らない
    expect(dayState(byDay, "2026-11-05", "2026-11-05", "2026-11-01", false).clean).toBe(false);
    // 起点日より前
    expect(dayState(byDay, "2026-10-31", "2026-11-05", "2026-11-01", false).clean).toBe(false);
    // 読み込み中
    expect(dayState(byDay, "2026-11-03", "2026-11-05", "2026-11-01", true).clean).toBe(false);
  });

  test("食べた日は食べなかった日にしない", () => {
    expect(dayState(byDay, "2026-11-02", "2026-11-05", "2026-11-01", false)).toEqual({
      eaten: true,
      done: false,
      clean: false,
    });
  });
});
