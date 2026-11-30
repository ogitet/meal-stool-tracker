import { collectPageErrors, expect, expectPath, test } from "./helpers";

// 今日は 2026-11-11（helpers.ts の NOW）。例データの記録は第2版の項目のまま、やめる・続けるとして数える
test.describe("レポート（Scope F-18）", () => {
  test("カレンダーから開き、月タブで今月の数字を示す", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto("/");
    await page.getByRole("button", { name: "レポート" }).click();
    await expectPath(page, "/report");
    await expect(page.getByRole("button", { name: "月", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".rp-nav .rng")).toHaveAccessibleName("2026年11月");

    // 食べなかった日：11/1〜11/10 のうち8日（11/5・11/9 に食べた）。10月の同じころ（1〜10日）は5日。最長は11/1〜4 の4日
    await expect(page.getByRole("region", { name: "食べなかった日" }).locator(".sr")).toHaveText(
      "食べなかった日 8日（10日のうち）。先月より+3日、最長4日",
    );
    await expect(page.getByRole("img", { name: /^食べた日の曜日/ })).toHaveAccessibleName(
      "食べた日の曜日。月曜1日、火曜0日、水曜0日、木曜1日、金曜0日、土曜0日、日曜0日",
    );
    // 運動した日：11/1〜11/11 のうち9日。最長は 11/5〜11/10 の6日
    await expect(page.getByRole("region", { name: "運動した日" }).locator(".sr")).toHaveText(
      "運動した日 9日（11日のうち）。先月より+5日、最長6日",
    );
    await expect(page.getByRole("button", { name: "次の月" })).toBeDisabled();
    expect(errors).toEqual([]);
  });

  test("半年タブに切り替えると、表示中の月までの6か月を示し、今月に「途中」と添える", async ({ page }) => {
    await page.goto("/report");
    await page.getByRole("button", { name: "半年" }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("tab")).toBe("half");
    await expect(page.locator(".rp-nav .rng")).toHaveAccessibleName("2026年11月までの6か月");
    // 起点日（9/16）より前の月は記録なし
    await expect(page.getByRole("img", { name: /^食べなかった日。/ })).toHaveAccessibleName(
      "食べなかった日。6月は記録なし、7月は記録なし、8月は記録なし、9月9日、10月21日、11月8日（途中）",
    );
    await expect(page.locator(".rp-months small").first()).toHaveText("途中");
  });

  test("前の月へ送ると、その月を表示し、カレンダーへ戻れる", async ({ page }) => {
    await page.goto("/report");
    await page.getByRole("button", { name: "前の月" }).click();
    await expect(page.locator(".rp-nav .rng")).toHaveAccessibleName("2026年10月");
    await expect(page.getByRole("button", { name: "次の月" })).toBeEnabled();
    await page.getByRole("button", { name: "カレンダーに戻る" }).click();
    await expectPath(page, "/");
  });
});
