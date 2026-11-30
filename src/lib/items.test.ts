import { describe, expect, test } from "vite-plus/test";
import { keepIdsOf, kindOfMark, marksByDay, marksFromMeals } from "./items";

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
