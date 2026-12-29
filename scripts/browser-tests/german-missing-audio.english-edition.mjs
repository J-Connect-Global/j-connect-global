import { expect, test } from '@playwright/test';
import { openRoute } from './support.mjs';

for (const language of ['ja', 'en']) {
  test(`German audio missing recording: recoverable feedback (${language})`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('jconnect_cookie_consent', 'denied');
      window.jconnectTestSpeech = [];
      window.jconnectTestSpeechFails = true;
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class {
        constructor(text) { this.text = text; }
      }});
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        getVoices: () => [], cancel: () => {},
        speak: utterance => {
          window.jconnectTestSpeech.push(utterance.text);
          setTimeout(() => window.jconnectTestSpeechFails ? utterance.onerror?.({ error: 'voice-unavailable' }) : utterance.onend?.(), 0);
        }
      }});
    });
    // Reproduce a missing recording even when real catalogue coverage changes.
    await page.route('**/assets/audio/de/catalog.js*', route => route.fulfill({ contentType: 'application/javascript', body: 'window.JCGermanClips = {};' }));
    await openRoute(page, `/germany/${language}/learn-german/telephone-phrases/`);
    const phrase = 'Können Sie den Namen bitte noch einmal sagen?';
    const cell = page.locator('td.learn-de-cell').filter({ hasText: phrase }).first();
    const play = cell.getByRole('button', { name: language === 'ja' ? 'ドイツ語を聞く' : 'Listen in German', exact: true });
    await expect(play).toBeVisible();
    await play.click();
    const status = page.locator('.learn-action-status');
    await expect(status).toContainText(language === 'ja' ? 'この例文の録音音声はまだありません。端末のドイツ語読み上げ音声を有効にして再試行してください。' : 'This example does not have a recording yet. Enable German text-to-speech on your device and try again.');
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => window.jconnectTestSpeech)).toEqual([phrase]);
    await page.evaluate(() => { window.jconnectTestSpeechFails = false; });
    await play.click();
    await expect.poll(() => page.evaluate(() => window.jconnectTestSpeech.length)).toBe(2);
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await expect(status).toBeHidden();
  });
}

for (const language of ['ja', 'en']) {
  test(`German template time ranges use device speech (${language})`, async ({ page }) => {
    await page.addInitScript(() => {
      window.jconnectTestSpeech = [];
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class {
        constructor(text) { this.text = text; }
      }});
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        getVoices: () => [], cancel: () => {},
        speak: utterance => { window.jconnectTestSpeech.push(utterance.text); utterance.onend?.(); }
      }});
    });
    await page.route('**/assets/audio/de/catalog.js*', route => route.fulfill({ contentType: 'application/javascript', body: 'window.JCGermanClips = {};' }));
    for (const slug of ['landlord-housing-email-phrases', 'kita-school-inquiry-phrases']) {
      await openRoute(page, `/germany/${language}/learn-german/${slug}/`);
      const mail = page.locator('[data-learn-mail]').filter({ hasText: 'von [Uhrzeit] bis [Uhrzeit]' });
      const example = mail.locator('[data-learn-device-speech]');
      await expect(example).toHaveAttribute('data-learn-spoken', /von 10 Uhr bis 14 Uhr/);
      await mail.getByRole('button', { name: language === 'ja' ? 'ドイツ語を聞く' : 'Listen in German', exact: true }).click();
      await expect.poll(() => page.evaluate(() => window.jconnectTestSpeech.length)).toBe(1);
      expect(await page.evaluate(() => window.jconnectTestSpeech[0])).toContain('von 10 Uhr bis 14 Uhr');
      await expect(mail).toContainText('von [Uhrzeit] bis [Uhrzeit]');
    }
  });
}
