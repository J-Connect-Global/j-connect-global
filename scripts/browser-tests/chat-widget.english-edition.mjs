import { expect, test } from '@playwright/test';

const article = '/germany/en/living/duesseldorf-weekend-trips/';
const question = 'What are some beginner-friendly destinations for strollers?';

test('English chat suggests an article FAQ and sends its matching section', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('jcChatWidgetState', 'open');
    localStorage.setItem('jcChatWidgetConsent', 'yes');
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    window.chatRequests = [];
    window.JCAI = {
      searchArticles: async () => [],
      post: async (action, fields) => {
        window.chatRequests.push({ action, ...fields });
        return { ok: true, result: { answer: 'Here are some destinations to try.' } };
      }
    };
  });
  await page.goto(article);

  const card = page.locator('.jcw-article-help');
  const questions = card.locator('.jcw-article-question');
  await expect(questions).toHaveCount(3);
  await expect(questions.filter({ hasText: /frequently asked questions/i })).toHaveCount(0);
  const faq = card.getByRole('button', { name: question, exact: true });
  await expect(faq).toBeVisible();
  expect(await page.evaluate(() => window.chatRequests)).toHaveLength(0);

  await faq.click();
  await expect(page.locator('.jcw-prose')).toContainText('Here are some destinations to try.');
  const [request] = await page.evaluate(() => window.chatRequests);
  expect(request.action).toBe('chat');
  expect(request.question).toContain(question);
  expect(request.sources[0].url).toBe(article);
  expect(request.sources[0].text).toContain('For a short train trip try Venlo; by car, Zollverein in Essen has wide outdoor spaces.');
  expect(request.sources[0].text).toContain('At castles with stairs or cobbles, check the approach and interior separately and ask the venue about stroller storage.');
});

test('English chat keeps questions and topic prompts punctuated naturally', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('jcChatWidgetState', 'open');
    localStorage.setItem('jconnect_cookie_consent', 'denied');
  });
  await page.goto('/germany/en/living/permanent-residence-germany/');

  const card = page.locator('.jcw-article-help');
  await expect(card.getByRole('button', { name: 'Tell me about “One spouse does not have B1 German.”', exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Does the time I spent visiting Japan count?', exact: true })).toBeVisible();
});
