import { anchorOf, cell, collectPageErrors, expectPath, ringNumber, ringStats, swipe, expect, test } from "./helpers";

// 例データに左右されないよう、月は固定の日付で確かめる（2026-11-11 は水曜）
const NOV = "/?d=2026-11-11";

test.describe("スワイプ", () => {
  test("左に払うと次の月、右に払うと前の月", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(NOV);
    await swipe(page, [300, 400], [120, 400]);
    await expect.poll(() => anchorOf(page)).toBe("2026-12-11");
    await expect(page.locator(".pager.from-r")).toBeVisible(); // 右から入る
    await expect(page.locator(".rng")).toHaveAccessibleName("2026年12月");

    await swipe(page, [80, 400], [280, 400]);
    await expect(page.locator(".rng")).toHaveAccessibleName("2026年11月");
    await expect(page.locator(".pager.from-l")).toBeVisible(); // 左から入る
    expect(errors).toEqual([]);
  });

  test("短い払いと縦の動きでは送らない", async ({ page }) => {
    await page.goto(NOV);
    await swipe(page, [250, 400], [215, 400]); // 35px：しきい値（60px）未満
    await swipe(page, [200, 300], [205, 520]); // 縦
    expect(anchorOf(page)).toBe("2026-11-11");
    await expect(page.locator(".sheet")).toHaveCount(0); // 日付を開いていない
    await expect(page.locator(".track")).not.toHaveAttribute("style", /transform/);
  });

  test("続けて素早く払っても、払った回数だけ進む", async ({ page }) => {
    await page.goto(NOV);
    await expect(page.locator(".rng")).toHaveAccessibleName("2026年11月");
    // 再描画を待たずに3回払う
    await Promise.all([1, 2, 3].map(() => swipe(page, [80, 400], [280, 400])));
    await expect(page.locator(".rng")).toHaveAccessibleName("2026年8月");
  });

  test("払った直後に日付を開かない。普通のタップでは開く", async ({ page }) => {
    await page.goto("/?d=2026-10-07"); // 過去の月（すべての日を開ける）
    const first = cell(page, "10月6日");
    const box = (await first.boundingBox())!;
    const y = box.y + box.height / 2;

    await swipe(page, [box.x + 300, y], [box.x + 40, y]);
    await expect.poll(() => anchorOf(page)).toBe("2026-11-07");
    await expect(page.locator(".sheet")).toHaveCount(0);

    await cell(page, "11月4日").click();
    await expect(page.getByRole("dialog")).toHaveAccessibleName("11月4日（水）");
  });
});

test.describe("月の表示", () => {
  test("矢印で前後の月へ、「今日」で今日を含む月へ戻る", async ({ page }) => {
    await page.goto(NOV);
    await page.getByRole("button", { name: "次の月" }).click();
    await expect.poll(() => anchorOf(page)).toBe("2026-12-11");
    await page.getByRole("button", { name: "前の月" }).click();
    await page.getByRole("button", { name: "前の月" }).click();
    await expect.poll(() => anchorOf(page)).toBe("2026-10-11");

    await page.getByRole("button", { name: "今日", exact: true }).click();
    await expect(page.locator(".mc.today")).toBeVisible();
  });

  test("月曜から始まる6週分で、前後の月の日は出さない。レポートから戻っても同じ月", async ({ page }) => {
    await page.goto("/?d=2026-10-05");
    await expect(page.locator(".mc")).toHaveCount(42);
    await expect(page.locator(".mc.om")).toHaveCount(11);
    await expect(page.locator(".mc.om")).toHaveText(Array(11).fill(""));
    await expect(page.locator(".mwd span")).toHaveText(["月", "火", "水", "木", "金", "土", "日"]);

    await page.getByRole("button", { name: "レポート" }).click();
    await expectPath(page, "/report");
    await page.getByRole("button", { name: "カレンダーに戻る" }).click();
    await expectPath(page, "/");
    expect(anchorOf(page)).toBe("2026-10-05");
  });

  test("未来の日は選択できない", async ({ page }) => {
    await page.goto(NOV);
    for (const el of await page.locator(".mc.future").all()) await expect(el).toBeDisabled();
    await expect(page.locator(".mc.today")).toBeEnabled();
  });

  test("食べなかった日を塗り、運動した日に輪を付ける。食べた日は薄い丸", async ({ page }) => {
    await page.goto(NOV);
    // 例データの記録は第2版の項目（パン・お菓子）のまま。どちらも「食べた」として読み替える
    await expect(cell(page, "11月9日")).toHaveAccessibleName("11月9日 食べた 運動した 便3回");
    await expect(cell(page, "11月9日")).toHaveClass(/eaten/);
    await expect(cell(page, "11月9日")).not.toHaveClass(/clean/);
    await expect(cell(page, "11月10日")).toHaveAccessibleName("11月10日 食べなかった 運動した 便1回");
    await expect(cell(page, "11月10日")).toHaveClass(/clean/);
    await expect(cell(page, "11月10日")).toHaveClass(/done/);
    await expect(cell(page, "11月10日").locator(".mm .mk")).toHaveCount(1);
    // 今日は途中として塗らない（Structure Q66）
    await expect(page.locator(".mc.today")).not.toHaveClass(/clean/);
  });

  test("起点日より前の日は塗らない", async ({ page }) => {
    await page.goto("/?d=2026-09-16");
    await expect(cell(page, "9月15日")).not.toHaveClass(/clean/);
    await expect(cell(page, "9月16日")).toHaveClass(/clean/);
  });

  test("リングの数字は、別の月を見ていても今日の時点のまま", async ({ page }) => {
    await page.goto(NOV);
    // やめる：連続2日、最長10日、今月（1日〜昨日）8日、先月の同じころとの差
    await expect(ringNumber(page, "quit")).toHaveText("2");
    await expect(ringStats(page, "quit")).toHaveText(["10", "8", "+3"]);
    // 続ける：連続6日、最長12日、今月9日、先月の同じころとの差
    await expect(ringNumber(page, "keep")).toHaveText("6");
    await expect(ringStats(page, "keep")).toHaveText(["12", "9", "+5"]);
    // 便：今日1回、今月の回数
    await expect(ringNumber(page, "stool")).toHaveText("1");
    await expect(ringStats(page, "stool")).toHaveText(["14"]);

    await page.getByRole("button", { name: "前の月" }).click();
    await expect(ringNumber(page, "quit")).toHaveText("2");
  });
});

test.describe("開いたまま日付が変わったとき", () => {
  test("画面に戻ると、今日の強調が新しい日付に移る", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-11T23:50:00+09:00"));
    await page.goto("/");
    await expect(page.locator(".mc.today .dd")).toHaveText("11");
    await page.clock.setFixedTime(new Date("2026-11-12T08:00:00+09:00"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.locator(".mc.today .dd")).toHaveText("12");
  });
});
