import { expect, test } from "@playwright/test";
import { assertNoHorizontalOverflow, openRoute } from "./support.mjs";

const englishRoute = "/germany/en/learn-german/flashcards/";
const japaneseRoute = "/germany/ja/learn-german/flashcards/";
const englishDeck = "a1-practical-50-en";
const originalDeck = "a1-practical-50";
const englishSidecar = "**/assets/data/learn-german/flashcards/cards-en-a1-practical-50.json";
const germanExample = "Ich habe morgen einen Termin beim Arzt.";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jconnect_cookie_consent", "denied"));
});

async function startOrderedSession(page, direction, name) {
  const radio = page.getByRole("radio", { name, exact: true });
  await expect(radio).toHaveValue(direction);
  await radio.check();
  await page.locator('input[name="session-order"][value="ordered"]').check();
  await page.locator("#flashcardsStart").click();
  await expect(page.locator("#flashcardsStudy")).toBeVisible();
}

test("the English practical deck shows reviewed content and keeps the original German example", async ({ page }) => {
  await openRoute(page, englishRoute + "?deck=" + englishDeck);
  await startOrderedSession(page, "de-ja", "German → English");

  await expect(page.locator("#flashcardsDirectionLabel")).toHaveText("German → English");
  await expect(page.locator(".edition-link[data-edition]")).toHaveAttribute(
    "href", /\/germany\/ja\/learn-german\/flashcards\/\?deck=a1-practical-50$/
  );
  await expect(page.locator("#flashcardPrompt")).toHaveText("der Termin");
  await expect(page.locator("#flashcardPrompt")).toHaveAttribute("lang", "de");
  const flip = page.locator("#flashcardFlipControl");
  await flip.click();
  await expect(flip).toHaveAccessibleName(/Back: .*appointment/i);
  await expect(page.locator("#flashcardAnswer")).toBeVisible();
  await expect(page.locator("#flashcardAnswer")).toContainText(/appointment/i);
  await expect(page.locator("#flashcardAnswer")).toHaveAttribute("lang", "en");
  await expect(page.locator("#flashcardExampleDe")).toHaveText(germanExample);
  await expect(page.locator("#flashcardExampleDe")).toHaveAttribute("lang", "de");
  await expect(page.locator("#flashcardExampleJa")).toContainText(/appointment.*tomorrow|tomorrow.*appointment/i);
  await expect(page.locator("#flashcardExampleJa")).toHaveAttribute("lang", "en");
  await page.locator("#flashcardsDetailsToggle").click();
  await expect(page.locator("#flashcardGrammar")).toContainText(/plural.*Termine/i);
  await expect(page.locator("#flashcardGrammar")).toHaveAttribute("lang", "en");
  await expect(page.locator("#flashcardUsageNote")).toContainText("einen Termin vereinbaren");
  await expect(page.locator("#flashcardUsageNote")).toHaveAttribute("lang", "en");
  await assertNoHorizontalOverflow(page);

  await page.locator('[data-rating="known"]').click();
  await expect(page.locator("#flashcardsPosition")).toHaveText("2 / 10");
  await expect.poll(() => page.evaluate(async ({ englishDeck, originalDeck }) => {
    const storage = window.JConnectFlashcardStorage;
    return {
      cardRating: (await storage.getProgress("a1-001"))?.last_result,
      englishSession: (await storage.getSession(englishDeck))?.selected_direction,
      originalSessionExists: Boolean(await storage.getSession(originalDeck))
    };
  }, { englishDeck, originalDeck })).toEqual({
    cardRating: "known",
    englishSession: "de-ja",
    originalSessionExists: false
  });
  const [navigation] = await Promise.all([
    page.waitForRequest(request => request.isNavigationRequest() && new URL(request.url()).pathname === japaneseRoute),
    page.locator("a[data-edition]").click()
  ]);
  expect(new URL(navigation.url()).searchParams.get("deck")).toBe(originalDeck);
  await expect(page).toHaveURL(url => url.pathname === japaneseRoute && url.searchParams.get("deck") === originalDeck);
  await expect(page.locator("#flashcardsSetup")).toBeVisible();
  await expect(page.locator("#flashcardsError")).toBeHidden();
});

test("the English practical deck can be studied in the reverse direction", async ({ page }) => {
  await openRoute(page, englishRoute + "?deck=" + englishDeck);
  await startOrderedSession(page, "ja-de", "English → German");

  await expect(page.locator("#flashcardsDirectionLabel")).toHaveText("English → German");
  await expect(page.locator("#flashcardPrompt")).toContainText(/appointment/i);
  await expect(page.locator("#flashcardPrompt")).toHaveAttribute("lang", "en");
  await expect(page.locator("#flashcardFlipControl")).toHaveAccessibleName(/Front: .*appointment/i);
  await page.locator("#flashcardFlipControl").click();
  await expect(page.locator("#flashcardAnswer")).toHaveText("der Termin");
  await expect(page.locator("#flashcardAnswer")).toHaveAttribute("lang", "de");
});

test("the existing Japanese practical deck retains its content in both editions", async ({ page }) => {
  for (const [route, inputLabel, direction] of [
    [englishRoute, "German → Japanese", "German → Japanese"],
    [japaneseRoute, "独→日", "ドイツ語 → 日本語"]
  ]) {
    await openRoute(page, route + "?deck=" + originalDeck);
    await startOrderedSession(page, "de-ja", inputLabel);
    await expect(page.locator("#flashcardsDirectionLabel")).toHaveText(direction);
    await expect(page.locator("#flashcardPrompt")).toHaveText("der Termin");
    await page.locator("#flashcardFlipControl").click();
    await expect(page.locator("#flashcardAnswer")).toHaveText("予約、約束の日時");
    await expect(page.locator("#flashcardAnswer")).toHaveAttribute("lang", "ja");
    await expect(page.locator("#flashcardExampleJa")).toHaveText("明日は医師の予約があります。");
    await expect(page.locator("#flashcardExampleJa")).toHaveAttribute("lang", "ja");
  }
});

test("an incomplete English card feed shows the deck error", async ({ page }) => {
  await page.route(englishSidecar, async route => {
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    const data = await response.json();
    expect(data.cards).toHaveProperty("a1-050");
    delete data.cards["a1-050"];
    await route.fulfill({ response, json: data });
  });
  await openRoute(page, englishRoute + "?deck=" + englishDeck);
  await expect(page.locator("#flashcardsError")).toContainText("Couldn’t load this deck.");
  await expect(page.locator("#flashcardsSetup")).toBeHidden();
  await expect(page.locator("#flashcardsStudy")).toBeHidden();
});

test("the original deck can still open when the English card feed is unavailable", async ({ page }) => {
  await page.route(englishSidecar, route => route.fulfill({ status: 503 }));
  await openRoute(page, englishRoute + "?deck=" + englishDeck);
  await expect(page.locator("#flashcardsError")).toContainText("Couldn’t load this deck.");
  await expect(page.locator("#flashcardsSetup")).toBeHidden();

  await openRoute(page, englishRoute + "?deck=" + originalDeck);
  await startOrderedSession(page, "de-ja", "German → Japanese");
  await page.locator("#flashcardFlipControl").click();
  await expect(page.locator("#flashcardAnswer")).toHaveText("予約、約束の日時");
});
