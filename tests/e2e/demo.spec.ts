import { test, expect } from "@playwright/test";

const base = "http://localhost:3000";

test.describe("MES happy path", () => {
  test("SN200 → Load → Start Test → PASS → يظهر في Dashboard و Traceability", async ({ page }) => {
    // افتح التيرمينال
    await page.goto(`${base}/mes/terminal`);

    // اكتب سيريال وحمّل التعليمات
    await page.getByLabel("Serial Number").fill("SN200-3935");
    await page.getByRole("button", { name: "Load Instructions" }).click();
    await expect(page.getByText("Digital Work Instruction")).toBeVisible();
    // Ensure at least one instruction item rendered before enabling Start
    await expect(page.locator('ol li').first()).toBeVisible({ timeout: 10000 });

    // شغّل التيست (ديمو) وانتظر يكمل
    const startBtn = page.getByRole("button", { name: "Start Test (Demo)" });
    await expect(startBtn).toBeEnabled({ timeout: 15000 });
    await startBtn.click();
    await expect(page.getByText("Testing…")).toBeVisible();
    await page.waitForTimeout(3500); // مدة الديمو 3 ثواني

    // سجّل PASS
    await page.getByRole("button", { name: "✅ Pass" }).click();
    await expect(page.getByRole("dialog").getByText("Result Recorded")).toBeVisible();
    await expect(page.getByRole("dialog").getByText(/SN200-3935/)).toBeVisible();
    await page.getByRole("button", { name: "New Serial" }).click();

    // Dashboard يبين آخر نتيجة
    await page.goto(base);
    await page.getByRole("button", { name: "All" }).click();
    await expect(page.getByTestId("results-table")).toBeVisible();
    await expect(page.getByTestId("result-row-SN200-3935").first()).toContainText("PASS", { timeout: 10000 });

    // Traceability فيها نفس السيريال
    await page.goto(`${base}/traceability`);
    await expect(page.getByText("SN200-3935")).toBeVisible();
    // افتح في التيرمينال من التايملاين
    await page.getByRole("button", { name: /Open in Terminal/i }).first().click();
    await expect(page).toHaveURL(/\/mes\/terminal\?serial=SN200-3935/);
  });
});

test.describe("FAIL path", () => {
  test("SN300 → Load → Start Test → FAIL → يظهر كـ FAIL في اللوحات", async ({ page }) => {
    await page.goto(`${base}/mes/terminal`);
    await page.getByLabel("Serial Number").fill("SN300-8888");
    await page.getByRole("button", { name: "Load Instructions" }).click();
    await expect(page.getByText("Digital Work Instruction")).toBeVisible();
    await expect(page.locator('ol li').first()).toBeVisible({ timeout: 10000 });

    const startBtn = page.getByRole("button", { name: "Start Test (Demo)" });
    await expect(startBtn).toBeEnabled({ timeout: 15000 });
    await startBtn.click();
    await expect(page.getByText("Testing…")).toBeVisible();
    await page.waitForTimeout(3500);

    await page.getByRole("button", { name: "❌ Fail" }).click();
    await expect(page.getByRole("dialog").getByText("Result Recorded")).toBeVisible();
    await page.getByRole("button", { name: "New Serial" }).click();

    // Dashboard
    await page.goto(base);
    await page.getByRole("button", { name: "All" }).click();
    await expect(page.getByTestId("results-table")).toBeVisible();
    await expect(page.getByTestId("result-row-SN300-8888").first()).toContainText("FAIL", { timeout: 10000 });

    // Traceability
    await page.goto(`${base}/traceability`);
    await expect(page.getByText("SN300-8888")).toBeVisible();
  });
});