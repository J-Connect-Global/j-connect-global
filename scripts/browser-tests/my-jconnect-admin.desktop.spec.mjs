import { expect, test } from '@playwright/test';

const provider = 'https://jbexprjfnwubwcfrtefn.supabase.co';
const sampleEmail = '<img src=x>@example.invalid';
const account = {
  email: sampleEmail, created_at: '2026-12-01T10:00:00Z', last_sign_in_at: null
};
const token = {
  access_token: 'synthetic-browser-test-token', refresh_token: 'synthetic-refresh-token',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: {id: 'admin-fixture', role: 'authenticated'}
};

async function configure(page, baseURL, signedIn = true) {
  await page.route('**/assets/data/my-sync.json', route => route.fulfill({
    json: {url: provider, publishableKey: 'sb_publishable_testonly'}
  }));
  if (signedIn) await page.addInitScript(session => localStorage.setItem('jcr-auth-v1', JSON.stringify(session)), token);
  return {
    'access-control-allow-origin': new URL(baseURL).origin,
    'access-control-allow-headers': '*',
    'cache-control': 'private, no-store'
  };
}

test('admin has no tracking, uses POST and removes account data on session revocation', async ({page, baseURL}) => {
  const headers = await configure(page, baseURL);
  let denied = false;
  const unexpected = [];
  const base = new URL(baseURL).origin;
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin !== base && url.origin !== provider) unexpected.push(request.url());
  });
  await page.route(provider + '/rest/v1/rpc/**', async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({headers});
    expect(request.method()).toBe('POST');
    expect(request.headers().authorization).toBe('Bearer ' + token.access_token);
    if (denied) return route.fulfill({headers, status: 403, json: {code: '42501'}});
    if (request.url().endsWith('my_jconnect_admin_overview')) {
      return route.fulfill({headers, json: {account_total: 26, trend: [{month: '2026-12', count: 26}],
        analytics_enabled: true, ranking: [{canonical_path: '/germany/ja/living/germany-bread-guide/',
          title: 'ドイツのパン図鑑', minimum: 5}]}});
    }
    const {email_query, page_offset} = request.postDataJSON();
    return route.fulfill({headers, json: {
      accounts: email_query ? [] : page_offset ? [{...account, email: 'last@example.invalid'}] : [account],
      has_more: !email_query && !page_offset
    }});
  });
  await page.goto('/admin/');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await expect(page.getByText(sampleEmail, {exact: true})).toBeVisible();
  await expect(page.locator('tbody img')).toHaveCount(0);
  await expect(page.getByText('5〜9アカウント')).toBeVisible();
  await page.getByRole('button', {name: '次へ'}).click();
  await expect(page.getByText('last@example.invalid')).toBeVisible();
  await page.getByRole('button', {name: '前へ'}).click();
  await expect(page.getByText(sampleEmail, {exact: true})).toBeVisible();
  await page.getByLabel('メールアドレスで絞り込む').fill('anonymous@example.invalid');
  await page.getByRole('button', {name: '検索'}).click();
  await expect(page.getByText('該当する登録者はいません。')).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  await expect(page.locator('tbody')).toBeEmpty();
  denied = true;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#access-status')).toContainText('管理者権限のある有効なセッション');
  await expect(page.locator('#trend')).toBeEmpty();
  expect(unexpected).toEqual([]);
});

test('signed-out visitor sees no admin data and sends no RPC', async ({page, baseURL}) => {
  await configure(page, baseURL, false);
  const calls = [];
  page.on('request', request => {
    if (request.url().startsWith(provider)) calls.push(request.url());
  });
  await page.goto('/admin/');
  await expect(page.locator('#access-status')).toContainText('ログインしてください');
  await expect(page.locator('#dashboard')).toBeHidden();
  expect(calls).toEqual([]);
});

test('English consent requires a separate affirmative action and can be withdrawn', async ({page, baseURL}) => {
  const headers = await configure(page, baseURL);
  const decisions = [];
  let consented = false;
  await page.route(provider + '/rest/v1/rpc/my_jconnect_save_analytics_consent', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({headers});
    const {decision, policy} = route.request().postDataJSON();
    if (decision !== null) {
      decisions.push(decision);
      if (decision) expect(policy).toBe('save-analytics-v1');
      consented = decision;
    }
    return route.fulfill({headers, json: {enabled: true, consented}});
  });
  await page.goto('/assets/my-jconnect-analytics.html?lang=en');
  const checkbox = page.getByRole('checkbox', {name: 'I agree to saved article analytics'});
  const agree = page.getByRole('button', {name: 'Save consent'});
  await expect(checkbox).toBeVisible();
  await expect(checkbox).not.toBeChecked();
  await expect(agree).toBeDisabled();
  expect(decisions).toEqual([]);
  await checkbox.check();
  await agree.click();
  await page.getByRole('button', {name: 'Withdraw consent'}).click();
  await expect(checkbox).not.toBeChecked();
  await expect(agree).toBeDisabled();
  expect(decisions).toEqual([true, false]);
});
