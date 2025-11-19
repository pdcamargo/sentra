import { test } from "sentra";

test.describe("Form Tests", () => {
  test("should have issue title input", async ({ page, expect }) => {
    await page.goTo("/");
    const titleInput = page.getByLabel("Issue Title");
    await expect(titleInput).toBeVisible();
  });

  test("should not have description input", async ({ page, expect }) => {
    await page.goTo("/");
    const descInput = page.getByLabel("Description");
    await expect(descInput).not.toBeVisible();
  });

  test("should be able to type in title field", async ({ page, expect }) => {
    await page.goTo("/");
    await page.getByLabel("Issue Title").type("My test title");
    // Just verify we can type in the field
    await expect(page.getByLabel("Issue Title")).toBeVisible();
  });

  test("should be able to type in description field", async ({ page, expect }) => {
    await page.goTo("/");
    await page.getByLabel("Description").type("My test description");
    // Just verify we can type in the field
    await expect(page.getByLabel("Description")).toBeVisible();
  });
});
