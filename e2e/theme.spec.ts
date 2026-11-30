import { expect, test } from "./helpers";

// 配色は、選ぶまでは端末の設定に従い、ツールバーのボタンで明るい／暗いを切り替えられる（Scope Q77）。
// 地の色、リングの台の色、ブラウザーの枠の色（theme-color）で確かめる
const LIGHT = { ground: "rgb(255, 255, 255)", dock: "rgb(246, 244, 241)", themeColor: "#FFFFFF" };
const DARK = { ground: "rgb(18, 17, 16)", dock: "rgb(29, 27, 25)", themeColor: "#121110" };

for (const [colorScheme, c] of [
  ["light", LIGHT],
  ["dark", DARK],
] as const) {
  test.describe(`端末の設定（${colorScheme}）`, () => {
    test.use({ colorScheme });

    test("選ぶまでは端末の設定に合わせた色で表示する", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".screen")).toHaveCSS("background-color", c.ground);
      await expect(page.locator(".dock")).toHaveCSS("background-color", c.dock);
      await expect(page.locator(`meta[name="theme-color"][media*="${colorScheme}"]`)).toHaveAttribute(
        "content",
        c.themeColor,
      );
    });
  });
}

test.describe("配色の切り替え", () => {
  test.use({ colorScheme: "light" });

  test("ボタンで暗い配色にすると、読み直しても保たれ、もう一度押すと明るい配色に戻る", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "暗い配色にする" }).click();
    await expect(page.locator(".screen")).toHaveCSS("background-color", DARK.ground);
    for (const meta of await page.locator('meta[name="theme-color"]').all()) {
      await expect(meta).toHaveAttribute("content", DARK.themeColor);
    }

    await page.reload();
    await expect(page.locator(".screen")).toHaveCSS("background-color", DARK.ground);
    await page.getByRole("button", { name: "明るい配色にする" }).click();
    await expect(page.locator(".screen")).toHaveCSS("background-color", LIGHT.ground);
  });
});
