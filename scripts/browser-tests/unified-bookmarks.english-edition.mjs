import { expect, test } from '@playwright/test';
import { activeJobs, fixtureCommunityPost, fixtureCommunityDetailPath } from './support.mjs';

const root = '/germany/ja/';
const catalogues = [
  ['events/', '#newsGrid [data-news-card]'],
  ['living/', '[data-living-results] [data-living-card]'],
  ['learn-german/#phrase-library', '#learningArticleGrid [data-learn-article-card]']
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('**/assets/data/my-sync.json', route => route.fulfill({ json:{} }));
});

test('legacy directory saves and article stars appear in five My J-Connect sections', async ({page}) => {
  test.setTimeout(60_000);
  const postId = fixtureCommunityPost.id;
  const job = activeJobs[0];
  await page.addInitScript(({postId, jobId}) => {
    if (localStorage.getItem('test-seeded-directory-bookmarks')) return;
    localStorage.setItem('ngg-community-saved-posts', JSON.stringify([postId]));
    localStorage.setItem('jconnect:germany:jobs:saved', JSON.stringify([jobId]));
    localStorage.setItem('test-seeded-directory-bookmarks', 'true');
  }, {postId, jobId:job.id});

  for (const [route, cardSelector] of catalogues) {
    await page.goto(root + route);
    const card = page.locator(cardSelector + ':visible').first();
    const star = card.locator('[data-jcr-bookmark]');
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed','true');
    await expect(star.locator('.jcr-bookmark-icon')).toHaveCSS('color','rgb(227, 163, 43)');
    expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe(root + route);
  }

  await page.goto(root + 'my/');
  const groups = page.locator('[data-jcr-saved] .jcr-bookmark-section');
  await expect(groups).toHaveCount(5);
  await expect(page.locator('[data-jcr-task-form], [data-jcr-tasks]')).toHaveCount(0);
  await expect(page.locator('#bookmarks-community + .jcr-saved-row a')).toHaveAttribute('href', fixtureCommunityDetailPath);
  await expect(page.locator('#bookmarks-jobs + .jcr-saved-row a')).toHaveText(job.position_title);
  await page.locator('[data-jcr-saved-sections] [data-section=jobs]').click();
  await expect(groups).toHaveCount(1);
  await expect(groups.locator('h3')).toContainText('ドイツの求人');
  await page.getByRole('searchbox', {name:'ブックマークを検索'}).fill('missing-bookmark');
  await expect(groups).toHaveCount(0);
  await page.getByRole('searchbox', {name:'ブックマークを検索'}).clear();
  await groups.getByRole('button').click();
  await expect(page.locator('[data-jcr-saved-sections] [data-section=jobs]')).toHaveText('ドイツの求人 0');

  await page.goto('/germany/en/my/');
  await expect(groups).toHaveCount(4);
  await expect(page.locator('#bookmarks-community + .jcr-saved-row a')).toHaveText(fixtureCommunityPost.title);
  await page.goto(root + 'jobs/');
  await expect(page.locator('#savedOnlyBtn')).toHaveCount(0);
  await expect(page.locator(`[data-id="${job.id}"] .save-button`).first()).toHaveAttribute('aria-pressed','false');
});

test('photos and summaries open article detail and the three catalogues share controls', async ({page}) => {
  test.setTimeout(70_000);
  const controls = [], widths = [];
  for (const [route, cardSelector] of catalogues) {
    await page.goto(root + route);
    const toolbar = page.locator('.news-list-toolbar:visible');
    const card = page.locator(cardSelector + ':visible').first();
    const link = card.locator('h3 a, a.life-card-link');
    const href = await link.getAttribute('href');
    await expect(toolbar.locator('.news-list-count')).toBeVisible();
    const views = toolbar.getByRole('group');
    controls.push((await views.boundingBox()).width);
    for (const [index, selector] of [[1,'.card-media img'],[1,'p'],[0,'.card-media img']]) {
      await views.getByRole('button').nth(index).click();
      if (index === 0) widths.push((await card.boundingBox()).width);
      const target = card.locator(selector).first();
      await target.scrollIntoViewIfNeeded();
      const box = await target.boundingBox();
      // The stretched title link covers the photo and copy, leaving the star separate.
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page).toHaveURL(url => url.pathname === href);
      await page.goto(root + route);
    }
  }
  expect(Math.max(...controls) - Math.min(...controls)).toBeLessThan(1);
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
});
