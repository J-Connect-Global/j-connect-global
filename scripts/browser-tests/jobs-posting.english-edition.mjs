import { expect, test } from '@playwright/test';

test('English employer form localizes rejected submissions', async ({ page }) => {
  const rateLimitError = '短時間に複数回送信されています。しばらくしてから再度お試しください。';
  const failures = [
    { code: 'APPLY_METHOD_EMAIL', error: '応募方法にメールアドレスは記載できません。応募フォームのURLや応募手順をご記入ください。', message: 'Provide an application URL or instructions. Application email addresses cannot be published.' },
    { code: 'RATE_LIMITED', error: rateLimitError, message: 'You’ve submitted several requests in a short time. Please wait a while and try again.' },
    { code: 'JOB_STORAGE_FAILED', error: '求人掲載依頼を保存できませんでした。時間をおいて再度お試しください。', message: 'We could not save your job posting request. Please try again later.' },
    { code: 'UNKNOWN_ERROR', error: '予期しない障害です。', message: 'We could not submit your listing. Please try again later.' }
  ];
  const responses = [
    ...failures.map(({ code, error }) => ({ ok: false, code, error })),
    { ok: true, success: true, status: 'pending' },
    { ok: false, code: 'RATE_LIMITED', error: rateLimitError }
  ];
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('https://script.google.com/**', route => {
    const request = route.request();
    expect(request.method()).toBe('POST');
    expect(request.postData()).toContain('submitJobPosting');
    expect(request.postData()).toContain('正社員 / Full-time');
    expect(request.postData()).toContain('https://example.com/apply');
    return route.fulfill({ json: responses.shift(), headers: { 'access-control-allow-origin': '*' } });
  });

  async function completePostingForm() {
    const entries = {
      company_name: 'Example GmbH',
      contact_name: 'Form Test',
      contact_email: 'test@example.com',
      position_title: 'Test Role',
      city: 'Berlin',
      apply_method: 'https://example.com/apply',
      summary: 'Review public listings.',
      job_details: 'Review the published directory.',
      requirements: 'Able to work with a team.'
    };
    for (const [id, value] of Object.entries(entries)) await page.locator('#' + id).fill(value);
    await page.locator('#employment_type').selectOption({ value: '正社員 / Full-time' });
  }

  const status = page.locator('#formStatus');
  const submit = page.locator('#submitButton');
  await page.goto('/germany/en/jobs/posting/');
  await completePostingForm();
  for (const { message } of failures) {
    await submit.click();
    await expect(status).toHaveText(message);
    await expect(page.locator('#position_title')).toHaveValue('Test Role');
    await expect(submit).toHaveText('Submit free job listing');
    await expect(submit).toBeEnabled();
  }
  await submit.click();
  await expect(status).toHaveText('We received your free pilot listing. We will review it and contact you if necessary. Submission does not guarantee publication.');
  await expect(page.locator('#position_title')).toHaveValue('');

  await page.goto('/germany/ja/jobs/posting/');
  await completePostingForm();
  await submit.click();
  await expect(status).toHaveText(rateLimitError);
  expect(responses).toHaveLength(0);
});
