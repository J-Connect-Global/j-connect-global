import { expect, test } from "@playwright/test";
import { assertNoHorizontalOverflow, openRoute } from "./support.mjs";

const englishRoute = "/germany/en/learn-german/flashcards/";
const japaneseRoute = "/germany/ja/learn-german/flashcards/";
const englishDeck = "a1-life-basics-en";
const originalDeck = "a1-life-basics";
const practicalDeck = "a1-practical-50-en";
const decksPath = "/assets/data/learn-german/flashcards/decks-en.json";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jconnect_cookie_consent", "denied"));
});

async function startOrderedSession(page, direction, label) {
  const radio = page.getByRole("radio", { name: label, exact: true });
  await expect(radio).toHaveValue(direction);
  await radio.check();
  await page.locator('input[name="session-order"][value="ordered"]').check();
  await page.locator("#flashcardsStart").click();
  await expect(page.locator("#flashcardsStudy")).toBeVisible();
}

test("the English A1 core picker opens a separate 180-card deck and switches to its Japanese source", async ({ page }) => {
  await openRoute(page, englishRoute);
  const picker = page.locator("#flashcardsDeckPickerGrid");
  await expect(picker.locator(`a[href="?deck=${practicalDeck}"]`)).toBeVisible();
  await picker.locator(`a[href="?deck=${englishDeck}"]`).click();
  await expect(page).toHaveURL(url => url.pathname === englishRoute && url.searchParams.get("deck") === englishDeck);
  await expect(page.locator("#flashcardsSetup")).toBeVisible();

  const deckResponse = await page.request.get(decksPath);
  expect(deckResponse.ok()).toBe(true);
  const { decks } = await deckResponse.json();
  const core = decks.find(deck => deck.deck_id === englishDeck);
  const source = decks.find(deck => deck.deck_id === originalDeck);
  const practical = decks.find(deck => deck.deck_id === practicalDeck);
  expect(core.card_ids).toHaveLength(180);
  expect(core.card_ids[0]).toBe("a1-0053");
  expect(core.card_ids).toContain("a1-0113");
  expect(core.card_ids.indexOf("a1-0121")).toBeGreaterThanOrEqual(60);
  expect(core.card_ids.indexOf("a1-0154")).toBeGreaterThanOrEqual(90);
  expect(core.card_ids.indexOf("a1-0192")).toBeGreaterThanOrEqual(120);
  expect(core.card_ids.indexOf("a1-0228")).toBeGreaterThanOrEqual(150);
  expect(source.card_ids).toHaveLength(650);
  expect(practical.card_ids).toHaveLength(50);
  expect(core.card_ids.filter(id => practical.card_ids.includes(id))).toEqual([]);

  await startOrderedSession(page, "de-ja", "German → English");
  await expect(page.locator("#flashcardsDirectionLabel")).toHaveText("German → English");
  await expect(page.locator("#flashcardPrompt")).toHaveText("Guten Morgen");
  await expect(page.locator("#flashcardPrompt")).toHaveAttribute("lang", "de");
  await page.locator("#flashcardFlipControl").click();
  await expect(page.locator("#flashcardAnswer")).toHaveText(/good morning/i);
  await expect(page.locator("#flashcardAnswer")).toHaveAttribute("lang", "en");
  await expect(page.locator("#flashcardExampleDe")).toHaveText("Guten Morgen! Wie geht es Ihnen?");
  await expect(page.locator("#flashcardExampleJa")).toContainText(/how are you/i);
  await expect(page.locator("#flashcardExampleJa")).toHaveAttribute("lang", "en");
  await assertNoHorizontalOverflow(page);

  const [navigation] = await Promise.all([
    page.waitForRequest(request => request.isNavigationRequest() && new URL(request.url()).pathname === japaneseRoute),
    page.locator("a[data-edition]").click()
  ]);
  expect(new URL(navigation.url()).searchParams.get("deck")).toBe(originalDeck);
  await expect(page).toHaveURL(url => url.pathname === japaneseRoute && url.searchParams.get("deck") === originalDeck);
  await expect(page.locator("#flashcardsSetup")).toBeVisible();
  await expect(page.locator("#flashcardsError")).toBeHidden();
});

test("the English A1 core deck opens directly and switches the prompt language in reverse study", async ({ page }) => {
  await openRoute(page, englishRoute + "?deck=" + englishDeck);
  await startOrderedSession(page, "ja-de", "English → German");
  await expect(page.locator("#flashcardsDirectionLabel")).toHaveText("English → German");
  await expect(page.locator("#flashcardPrompt")).toHaveText(/good morning/i);
  await expect(page.locator("#flashcardPrompt")).toHaveAttribute("lang", "en");
  await page.locator("#flashcardFlipControl").click();
  await expect(page.locator("#flashcardAnswer")).toHaveText("Guten Morgen");
  await expect(page.locator("#flashcardAnswer")).toHaveAttribute("lang", "de");
});

test("the English A1 inventory shows all reviewed cards and finds an English gloss", async ({ page }) => {
  await openRoute(page, englishRoute + "?deck=" + englishDeck);
  const inventory = page.locator("#flashcardsInventory");
  await expect(inventory).toBeVisible();
  await expect(inventory.getByRole("columnheader", { name: /Back \(English\)/ })).toBeVisible();
  const rows = inventory.locator("#flashcardsInventoryBody tr");
  await expect(rows).toHaveCount(50);
  const beverage = rows.locator('[data-inventory-save="a1-0121"]');
  const daughter = rows.locator('[data-inventory-save="a1-0191"]');
  const previousLastCard = rows.locator('[data-inventory-save="a1-0227"]');
  const lastCard = rows.locator('[data-inventory-save="a1-0265"]');
  await expect(beverage).toHaveCount(0);
  await inventory.locator("#flashcardsInventoryNext").click();
  await expect(rows).toHaveCount(50);
  await expect(beverage).toBeVisible();
  await expect(daughter).toHaveCount(0);
  await expect(previousLastCard).toHaveCount(0);
  await inventory.locator("#flashcardsInventoryNext").click();
  await expect(rows).toHaveCount(50);
  await expect(daughter).toBeVisible();
  await expect(previousLastCard).toBeVisible();
  await expect(lastCard).toHaveCount(0);
  await inventory.locator("#flashcardsInventoryNext").click();
  await expect(rows).toHaveCount(30);
  await expect(lastCard).toBeVisible();
  await expect(inventory.locator("#flashcardsInventoryNext")).toBeDisabled();
  await inventory.locator("#flashcardsInventoryPageSize").selectOption("all");
  await expect(rows).toHaveCount(180);

  await inventory.locator("#flashcardsInventorySearch").fill("evening gathering");
  await expect(rows).toHaveCount(1);
  const german = rows.getByText("der Abend", { exact: true });
  const english = rows.getByText(/evening gathering/i);
  await expect(german).toBeVisible();
  await expect(english).toBeVisible();
  expect(await german.evaluate(word => word.closest("[lang]")?.lang)).toBe("de");
  expect(await english.evaluate(word => word.closest("[lang]")?.lang)).toBe("en");

  await inventory.locator("#flashcardsInventorySearch").clear();
  await inventory.locator("#flashcardsInventoryPageSize").selectOption("50");
  await expect(rows).toHaveCount(50);
  const breakfast = rows.locator('[data-inventory-save="a1-0113"]');
  await expect(breakfast).toHaveCount(0);
  await inventory.locator("#flashcardsInventorySearch").fill("breakfast");
  await expect(rows).toHaveCount(1);
  await expect(breakfast).toBeVisible();
  await expect(rows.getByText("das Frühstück", { exact: true })).toBeVisible();
  await expect(rows.getByText("breakfast", { exact: true })).toHaveAttribute("lang", "en");

  await inventory.locator("#flashcardsInventorySearch").fill("beverage");
  await expect(rows).toHaveCount(1);
  await expect(beverage).toBeVisible();
  await expect(rows.getByText("das Getränk", { exact: true })).toBeVisible();
  await expect(rows.getByText(/beverage/i)).toHaveAttribute("lang", "en");

  const fastener = rows.locator('[data-inventory-save="a1-0154"]');
  await expect(fastener).toHaveCount(0);
  await inventory.locator("#flashcardsInventorySearch").fill("fastener");
  await expect(rows).toHaveCount(1);
  await expect(fastener).toBeVisible();
  await expect(rows.getByText("die Mutter", { exact: true })).toBeVisible();
  await expect(rows.getByText(/fastener/i)).toHaveAttribute("lang", "en");

  const restroom = rows.locator('[data-inventory-save="a1-0192"]');
  await expect(restroom).toHaveCount(0);
  await inventory.locator("#flashcardsInventorySearch").fill("restroom");
  await expect(rows).toHaveCount(1);
  await expect(restroom).toBeVisible();
  await expect(rows.getByText("die Toilette", { exact: true })).toBeVisible();
  await expect(rows.getByText("restroom, toilet", { exact: true })).toHaveAttribute("lang", "en");

  const memorize = rows.locator('[data-inventory-save="a1-0228"]');
  await expect(memorize).toHaveCount(0);
  await inventory.locator("#flashcardsInventorySearch").fill("memorize");
  await expect(rows).toHaveCount(1);
  await expect(memorize).toBeVisible();
  await expect(rows.getByText("lernen", { exact: true })).toBeVisible();
  await expect(rows.getByText("to learn, to study, to memorize", { exact: true })).toHaveAttribute("lang", "en");
});
