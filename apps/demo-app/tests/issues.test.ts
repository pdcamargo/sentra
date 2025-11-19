import { test } from "sentra";

test.beforeAll(async () => {
  console.log("Starting test suite...");
});

test("should display welcome message", async ({ page, expect }) => {
  await page.goTo("/");

  await expect(page.getByText("Welcome back!")).toBeVisible();
});

test("should create a new issue", async ({ page, expect }) => {
  await page.goTo("/");

  // Fill in the form
  await page.getByLabel("Issue Title").type("Test Issue");
  await page.getByLabel("Description").type("This is a test issue description");

  // Submit the form programmatically to ensure the submit event fires
  await page.query("form").submit();

  // Give the DOM a moment to update
  await page.delay(200);

  // Check if the issue was added to the array and rendered
  const result = await page.evaluate<{
    issueCount: number;
    title: string | null;
    description: string | null;
    html: string;
  }>(() => {
    const issueCards = document.querySelectorAll(".issue");
    const issueCount = issueCards.length;
    const firstIssueTitle =
      issueCards[0]?.querySelector("h3")?.textContent || null;
    const firstIssueDesc =
      issueCards[0]?.querySelectorAll("p")[0]?.textContent || null;

    return {
      issueCount,
      title: firstIssueTitle,
      description: firstIssueDesc,
      html:
        document.querySelector("#issuesList")?.innerHTML || "no issues list",
    };
  });

  // Debug output
  console.log("[TEST DEBUG] Result:", result);

  expect(result.issueCount).toBeGreaterThan(0);
  expect(result.title).toBe("Test Issue");
  expect(result.description).toBe("This is a test issue description");
});

test("last created issue should be first in the list", async ({ page, expect }) => {
  await page.goTo("/");

  // Create first issue
  await page.getByLabel("Issue Title").type("First Issue");
  await page.getByLabel("Description").type("First description");

  // Submit first issue programmatically
  await page.query("form").submit();

  // Create second issue
  await page.getByLabel("Issue Title").type("Second Issue");
  await page.getByLabel("Description").type("Second description");

  // Submit second issue programmatically
  await page.query("form").submit();

  // Wait for DOM to update
  await page.delay(100);

  // Verify second issue is first in the list
  const issues = page.queryAll(".issue h3");

  expect(await issues.at(0).textContent()).toBe("Second Issue");
  expect(await issues.at(1).textContent()).toBe("First Issue");
});

test.afterAll(async () => {
  console.log("Test suite completed!");
});
