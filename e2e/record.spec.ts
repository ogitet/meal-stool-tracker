import {
  cell,
  collectPageErrors,
  dateKey,
  expectPath,
  ring,
  ringNumber,
  ringStats,
  saveButton,
  toast,
  expect,
  test,
} from "./helpers";

const today = dateKey();

test.describe("やめる（Scope F-12）", () => {
  test("リングを1回押すと今日の「食べた」を記録し、知らせから取り消せる", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto("/");
    const quit = ring(page, "quit");
    await expect(quit).toHaveAttribute("aria-pressed", "false");
    await expect(quit).toHaveClass(/\bon\b/);
    await quit.click();

    await expect(quit).toHaveAttribute("aria-pressed", "true");
    await expect(quit).not.toHaveClass(/\bon\b/);
    await expect(ringNumber(page, "quit")).toHaveText("0");
    await expect(page.locator(".mc.today")).toHaveClass(/eaten/);
    await expect(toast(page)).toContainText("記録しました");

    await toast(page).getByRole("button", { name: "取り消す" }).click();
    await expect(quit).toHaveAttribute("aria-pressed", "false");
    await expect(ringNumber(page, "quit")).toHaveText("2");
    await expect(page.locator(".mc.today")).not.toHaveClass(/eaten/);
    expect(errors).toEqual([]);
  });

  test("記録した後にもう一度押すと取り消し、知らせから元に戻せる", async ({ page }) => {
    await page.goto("/");
    const quit = ring(page, "quit");
    await quit.click();
    await quit.click();
    await expect(toast(page)).toContainText("取り消しました");
    await expect(page.locator(".mc.today")).not.toHaveClass(/eaten/);

    await toast(page).getByRole("button", { name: "元に戻す" }).click();
    await expect(page.locator(".mc.today")).toHaveClass(/eaten/);
  });
});

test.describe("続ける（Scope F-13）", () => {
  test("1回押すと記録し、外側の輪が付く。もう一度押すと取り消す", async ({ page }) => {
    await page.goto("/");
    const keep = ring(page, "keep");
    await expect(keep).toHaveAttribute("aria-pressed", "false");
    await keep.click();
    await expect(keep).toHaveAttribute("aria-pressed", "true");
    await expect(keep).toHaveClass(/\bon\b/);
    await expect(page.locator(".mc.today")).toHaveClass(/done/);
    await expect(ringNumber(page, "keep")).toHaveText("7");
    await expect(ringStats(page, "keep")).toHaveText(["12", "10", "+6"]);

    await keep.click();
    await expect(keep).toHaveAttribute("aria-pressed", "false");
    await expect(ringNumber(page, "keep")).toHaveText("6");
  });

  test("開いたまま日付が変わっても、押した時点の日付で記録する", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-11T23:50:00+09:00"));
    await page.goto("/");
    await page.clock.setFixedTime(new Date("2026-11-12T00:10:00+09:00"));
    await ring(page, "keep").click();
    await expect(cell(page, "11月12日")).toHaveClass(/done/);
    await expect(cell(page, "11月11日")).not.toHaveClass(/done/);
  });
});

test.describe("日別シート（Scope F-05）", () => {
  test("過去の日に記録・取り消しでき、食べなかった日の塗りが変わる", async ({ page }) => {
    await page.goto("/");
    const day = cell(page, "11月10日");
    await expect(day).toHaveClass(/clean/);
    await day.click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toHaveAccessibleName("11月10日（火）");
    await expect(sheet.getByRole("button", { name: "運動した" })).toHaveAttribute("aria-pressed", "true");

    const ate = sheet.getByRole("button", { name: "食べた" });
    await expect(ate).toHaveAttribute("aria-pressed", "false");
    await ate.click();
    await expect(sheet).toBeVisible(); // 開いたまま
    await expect(ate).toHaveAttribute("aria-pressed", "true");
    await expect(day).not.toHaveClass(/clean/);
    await expect(day).toHaveClass(/eaten/);
    await expect(ringNumber(page, "quit")).toHaveText("1");

    await ate.click();
    await expect(day).toHaveClass(/clean/);
    await page.keyboard.press("Escape");
    await expect(page.locator(".sheet")).toHaveCount(0);
  });

  test("第2版の記録（パンとお菓子の両方）がある日も、1回の取り消しで食べなかった日に戻る", async ({ page }) => {
    await page.goto("/");
    const day = cell(page, "11月9日");
    await day.click();
    await page.getByRole("dialog").getByRole("button", { name: "食べた" }).click();
    await expect(day).toHaveClass(/clean/);
    await expect(ringNumber(page, "quit")).toHaveText("6");

    await toast(page).getByRole("button", { name: "元に戻す" }).click();
    await expect(day).toHaveClass(/eaten/);
  });
});

test.describe("便（Scope F-03）", () => {
  test("便を記録すると、今日のマスにマークが増える", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto("/");
    const marks = page.locator(".mc.today .mm .mk");
    await expect(marks).toHaveCount(1);

    await ring(page, "stool").click();
    await expectPath(page, "/stool/new");
    // 初めから 形状:普通・量:普通・排便感:すっきり を選んだ状態で開く
    await expect(page.locator(".chip.shape", { hasText: "普通" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("group", { name: "量" }).getByRole("button", { name: "普通" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByRole("group", { name: "排便感" }).getByRole("button", { name: "すっきり" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(saveButton(page)).toBeEnabled();
    await page.locator(".chip.shape", { hasText: "柔らかい" }).click();
    await page.locator(".seg button", { hasText: /^少$/ }).click();
    await saveButton(page).click();

    await expectPath(page, "/");
    await expect(toast(page)).toHaveText("記録しました");
    await expect(marks).toHaveCount(2);
    await expect(ringNumber(page, "stool")).toHaveText("2");
    expect(errors).toEqual([]);
  });

  test("日別シートから便を編集すると、シートを閉じた状態のカレンダーに戻る", async ({ page }) => {
    await page.goto("/");
    await page.locator(".mc.today").click();
    await page.locator(".dstools button").first().click();
    await expect(page.locator("#stool-date")).toHaveValue(today);
    await page.locator("#stool-time").fill("06:45");
    await saveButton(page).click();
    await expectPath(page, "/");
    await expect(page.locator(".sheet")).toHaveCount(0);
    await page.locator(".mc.today").click();
    await expect(page.locator(".dstools .tm").first()).toHaveText("06:45");
  });

  test("便の編集で日付を空にしても、ヘッダーの日付は崩れず、保存はできない", async ({ page }) => {
    await page.goto("/");
    await page.locator(".mc.today").click();
    await page.locator(".dstools button").first().click();
    await page.locator("#stool-date").fill("");
    await expect(page.locator(".hd .dtt .sr")).toHaveText("11月11日 水曜日");
    await saveButton(page).click();
    await expect(page.locator(".msg")).toHaveText("日時の形式が正しくありません");
  });

  test("削除の確認はキーボードで操作でき、Esc でやめられる", async ({ page }) => {
    await page.goto("/");
    await page.locator(".mc.today").click();
    await page.locator(".dstools button").first().click();
    await page.locator(".hd .lnk", { hasText: "削除" }).click();
    const cancel = page.locator(".sheet .btn.plain");
    const confirm = page.locator(".sheet .btn.del");
    await expect(cancel).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(confirm).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(cancel).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator(".sheet")).toHaveCount(0);
    await expect(page.locator(".chip.shape[aria-pressed='true']")).toHaveCount(1);
  });

  test("便を削除すると、マスのマークが減る", async ({ page }) => {
    await page.goto("/");
    await page.locator(".mc.today").click();
    await page.locator(".dstools button").first().click();
    await page.locator(".hd .lnk", { hasText: "削除" }).click();
    await page.locator(".sheet .btn.del").click();
    await expectPath(page, "/");
    await expect(page.locator(".mc.today .mm .mk")).toHaveCount(0);
  });

  test("未来の日の便は開けない", async ({ page }) => {
    await page.goto(`/stool/new?date=${dateKey(1)}`);
    await expectPath(page, "/");
  });

  test("開いたまま日付が変わっても、便は保存した時点の日付と時刻で記録する", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-11T23:59:00+09:00"));
    await page.goto("/");
    await ring(page, "stool").click();
    await page.locator(".chip.shape", { hasText: "普通" }).click();
    await page.clock.setFixedTime(new Date("2026-11-12T00:01:00+09:00"));
    await saveButton(page).click();

    await expectPath(page, "/");
    await cell(page, "11月12日").click();
    await expect(page.locator(".dstools .tm")).toHaveText(["00:01"]);
  });
});
