import { test } from "sentra";

test.describe("Navigation Tests", () => {
  test("should have correct page title", async ({ page, expect }) => {
    await page.goTo("/");
    const title = await page.evaluate(() => document.title);
    expect(title).toBeTruthy();
  });

  test("should load page within timeout", async ({ page, expect }) => {
    const startTime = Date.now();
    await page.goTo("/");
    const loadTime = Date.now() - startTime;
    expect(loadTime).toBeLessThan(5000);
  });
});
