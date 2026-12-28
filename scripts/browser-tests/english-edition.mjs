import { expect, test } from '@playwright/test';

test('English contact localizes submission errors and preserves the Japanese form response', async ({page}) => {
  const rateLimitError = '短時間に複数回送信されています。しばらくしてから再度お試しください。';
  let expectedSiteLanguage = 'en';
  const responses = [
    {ok:false, code:'RATE_LIMITED', error:rateLimitError},
    {ok:false, code:'INVALID_EMAIL', error:'メールアドレスをご確認ください。'},
    {ok:false, code:'EMAIL_DELIVERY_FAILED', error:'送信を完了できませんでした。時間をおいて再度お試しください。'},
    {ok:true},
    {ok:false, code:'RATE_LIMITED', error:rateLimitError}
  ];
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('https://script.google.com/**', route => {
    const request = route.request();
    const body = request.postData();
    expect(request.method()).toBe('POST');
    expect(body).toContain('submitContact');
    expect(body).toContain('一般のお問い合わせ');
    expect(body).toContain(`name="site_language"\r\n\r\n${expectedSiteLanguage}\r\n`);
    return route.fulfill({ json: responses.shift(), headers: {'access-control-allow-origin':'*'} });
  });

  async function completeContactForm() {
    await page.locator('#name').fill('Contact test');
    await page.locator('#email').fill('contact-test@example.com');
    await page.locator('#type').selectOption({value:'一般のお問い合わせ'});
    await page.locator('#subject').fill('Contact form test');
    await page.locator('#message').fill('This message stays inside the test.');
  }

  const status = page.locator('#formStatus');
  const submit = page.locator('#submitButton');
  await page.goto('/germany/en/contact/');
  await completeContactForm();
  for (const message of [
    'Too many messages were submitted in a short time. Please wait a while and try again.',
    'Please check your email address.',
    'Your message could not be sent. Please try again later.'
  ]) {
    await submit.click();
    await expect(status).toHaveText(message);
    await expect(submit).toHaveText('Send message');
    await expect(submit).toBeEnabled();
  }
  await submit.click();
  await expect(status).toHaveText('Your message has been sent. Thank you for getting in touch.');
  await expect(page.locator('#message')).toHaveValue('');

  expectedSiteLanguage = 'ja';
  await page.goto('/germany/ja/contact/');
  await completeContactForm();
  await submit.click();
  await expect(status).toHaveText(rateLimitError);
  expect(responses).toHaveLength(0);
});

test('English conversation variants keep the German audio text and switch to reviewed English translations', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.goto('/germany/en/learn-german/appointment-phrase/');
  const dialogue = page.locator('[data-learn-variant-key]').first();
  await expect(dialogue.locator('[data-learn-variant="1"]')).toContainText('Discuss available appointment times');
  const request = page.waitForRequest(url => url.url().includes('/assets/data/learn-german/conversation-variants-en.json'));
  await dialogue.locator('[data-learn-variant="1"]').click();
  await request;
  await expect(dialogue.locator('.learn-dialogue-german').first()).toHaveText('Guten Tag. Haben Sie diese Woche noch einen Termin zum Haareschneiden?');
  await expect(dialogue.locator('[data-learn-translation]').first()).toHaveText('Hello. Do you have a haircut appointment available this week?');
  await dialogue.locator('[data-learn-variant="2"]').click();
  await expect(dialogue.locator('[data-learn-translation]').first()).toHaveText('Salon Linden, good morning.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/germany/en/learn-german/conversations/');
  const search = page.locator('[data-conversation-search]');
  await expect(search).toBeEnabled();
  await search.fill('I’d like to book a haircut. Do you have any availability on Thursday?');
  await expect(page.locator('[data-conversation-id]:visible')).toHaveCount(1);
  await expect(page.locator('[data-conversation-id]:visible')).toContainText('Book a haircut');
  await search.fill('Hello. Do you have a haircut appointment available this week?');
  await expect(page.locator('[data-conversation-id]:visible')).toHaveCount(1);
  await expect(page.locator('[data-conversation-id]:visible')).toContainText('Book a haircut');
});

test('Appointment email disclosures use the edition language around German examples', async ({page, baseURL}) => {
  const siteOrigin = new URL(baseURL).origin;
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route(url => url.origin !== siteOrigin, route => route.abort());

  for (const [locale, label] of [['en', 'Show the spoken example'], ['ja', '読み上げ例を見る']]) {
    await page.goto(`/germany/${locale}/learn-german/appointment-phrase/`);
    const template = page.locator('[data-learn-mail]').first();
    const summary = template.locator('.learn-spoken-example summary');
    const german = template.locator('.learn-spoken-example p');
    await expect(summary).toHaveText(label);
    expect(await summary.evaluate(element => element.closest('[lang]').lang)).toBe(locale);
    await summary.press('Enter');
    await expect(german).toBeVisible();
    await expect(german).toHaveAttribute('lang', 'de');
    await expect(german).toContainText('Guten Tag, ich möchte gern einen Termin für eine Beratung vereinbaren.');
  }
});

test('Flashcard study localizes categories and marks the German and Japanese examples', async ({page, baseURL}) => {
  const siteOrigin = new URL(baseURL).origin;
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route(url => url.origin !== siteOrigin, route => route.abort());
  await page.route('**/cards-a1.json', async route => {
    const response = await route.fetch();
    const deck = await response.json();
    const reference = deck.cards.find(card => card.card_id === 'a1-002');
    reference.example_de = '';
    reference.example_ja = '';
    await route.fulfill({ response, json: deck });
  });

  for (const [locale, word] of [['en', 'Word'], ['ja', '単語']]) {
    await page.goto(`/germany/${locale}/learn-german/flashcards/?deck=a1-life-basics`);
    await page.locator('#flashcardsStart').click();
    await expect(page.locator('#flashcardPrompt')).toHaveAttribute('lang', 'de');
    await expect(page.locator('#flashcardBasisSummary')).toContainText(word);
    await page.locator('#flashcardFlipControl').press('Enter');
    await expect(page.locator('#flashcardAnswer')).toHaveAttribute('lang', 'ja');
    const exampleDe = page.locator('#flashcardExampleDe');
    const exampleJa = page.locator('#flashcardExampleJa');
    await expect(exampleDe).toHaveAttribute('lang', 'de');
    await expect(exampleJa).toHaveAttribute('lang', 'ja');
    await expect(exampleDe).toHaveText('Ich habe morgen einen Termin beim Arzt.');
    await expect(exampleJa).toHaveText('明日は医師の予約があります。');
    await page.locator('#flashcardsDetailsToggle').click();
    await expect(page.locator('#flashcardPartOfSpeech')).toHaveText(word);
    await expect(page.locator('#flashcardGrammar')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('#flashcardUsageNote')).toHaveAttribute('lang', 'ja');
    const nextCard = page.locator('#flashcardsNext');
    await nextCard.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await nextCard.click();
    await page.locator('#flashcardFlipControl').press('Enter');
    await expect(exampleDe).toHaveAttribute('lang', locale);
    await expect(exampleJa).toHaveAttribute('lang', locale);
  }
});

test('Flashcard inventory localizes the category and retains original vocabulary', async ({page, baseURL}) => {
  const siteOrigin = new URL(baseURL).origin;
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route(url => url.origin !== siteOrigin, route => route.abort());

  for (const [locale, word] of [['en', 'Word'], ['ja', '単語']]) {
    await page.goto(`/germany/${locale}/learn-german/flashcards/?deck=a1-life-basics`);
    const row = page.locator('#flashcardsInventoryBody tr').filter({ has: page.getByText('der Termin', { exact: true }) });
    await expect(row.locator('[data-inventory-save]')).toHaveAttribute('data-inventory-save', 'a1-001');
    expect(await row.locator('.flashcards-inventory-subtext').first().textContent()).toBe(word);
    await expect(row.getByText('予約、約束の日時', { exact: true })).toBeVisible();
  }
});

import { existsSync } from 'node:fs';
import { activeCommunityPosts } from './support.mjs';

const reviewedCommunityPost = activeCommunityPosts.find(post =>
  existsSync(new URL('../../content/english/community/posts/' + post.post_id + '.json', import.meta.url)));

test('English Community preserves original post text, filters and saves by unchanged IDs', async ({page}) => {
  const postId = reviewedCommunityPost.post_id;
  const title = reviewedCommunityPost.title;
  const expected = reviewedCommunityPost.detail_url.replace('/ja/', '/en/');
  const future = {post_id:'post-english-live-fixture', title:'詳細を見る', body:'投稿者の原文', price:'無料', category1:'質問', category2:'生活一般', country:'ドイツ', city:'デュッセルドルフ周辺', status:'active', created_at:'2026-12-03T08:30:00Z'};
  let liveItems = [...activeCommunityPosts, future];
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('https://script.google.com/**', route => route.fulfill({json:{ok:true,items:liveItems},headers:{'access-control-allow-origin':'*'}}));
  await page.goto('/germany/en/community/');
  await expect(page.locator('#resultText')).toHaveText('Showing ' + liveItems.length + ' of ' + liveItems.length + ' posts');
  const card = page.locator('[data-post-id="' + postId + '"]');
  await expect(card.locator('.card-title')).toHaveText(title);
  await expect(card.locator('.card-link')).toHaveAttribute('href', new RegExp(expected + '$'));
  const futureCard = page.locator('[data-post-id="' + future.post_id + '"]');
  await expect(futureCard.locator('.card-title')).toHaveText(future.title);
  await expect(futureCard.locator('.card-price')).toHaveText(future.price);
  await expect(futureCard.locator('.card-link')).toHaveAttribute('href', /\/germany\/en\/community\/post\/\?id=post-english-live-fixture$/);
  await futureCard.locator('.card-title').click();
  const preview = page.getByRole('dialog', {name:'Post details'});
  await expect(preview.locator('#detailTitle')).toHaveText(future.title);
  await expect(preview.getByRole('link', {name:'Open full post in a new tab'})).toHaveAttribute('href', /post-english-live-fixture$/);
  await expect(page).toHaveURL(/\/germany\/en\/community\/#post-/);
  await page.goBack();
  await expect(preview).toBeHidden();
  await page.locator('#communitySearch').fill(title);
  await expect(page.locator('#cards .jc-result-card')).toHaveCount(1);
  await card.getByRole('button', {name:'Save post'}).click();
  await expect(card.getByRole('button', {name:'Remove from saved posts'})).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jconnectLivingSavedArticles'))))
    .toContain('/germany/ja/community/post/?id=' + postId);
  await page.locator('#clearSearch').click();
  await expect(page.locator('#searchSuggestions [data-filter="savedOnly"]')).toHaveCount(0);
  const filterToggle = page.locator('aside.filter-bar .jc-filter-toggle');
  if (await filterToggle.isVisible() && await filterToggle.getAttribute('aria-expanded') === 'false') {
    await expect(filterToggle).toContainText('Show filters');
    await filterToggle.click();
  }
  await page.locator('.header-subnav').getByRole('link',{ name:'Questions', exact:true }).click();
  await expect(page.locator('.header-subnav a[aria-current]')).toHaveText('Questions');
  await expect(page.locator('#activeFilters')).toHaveCount(0);
  await page.locator('#countryFilter').selectOption({label:'Germany'});
  await expect(page.locator('#countryFilter')).toHaveValue('ドイツ');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  liveItems = liveItems.map(post => post.post_id === postId ? {...post, title:'更新された原文', body:'新しい本文'} : post);
  await page.reload();
  await expect(page.locator('.header-subnav a[aria-current]')).toHaveText('Questions');
  await expect(page.locator('#activeFilters')).toHaveCount(0);
  await page.locator('#quickClearFilters').click();
  await expect(card.locator('.card-title')).toHaveText('更新された原文');
  await expect(card.locator('.card-link')).toHaveAttribute('href', new RegExp('/germany/en/community/post/\\?id=' + postId + '$'));
  await expect(card.getByRole('button', {name:'Remove from saved posts'})).toHaveAttribute('aria-pressed','true');
});

test('English Community translates the missing-title label while preserving the original title', async ({page}) => {
  const items = [
    {post_id:'community-no-title', status:'active'},
    {post_id:'community-original-title', title:'タイトル未設定', status:'active'}
  ];
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('**/assets/data/community/posts.json', route => route.fulfill({json:{ok:true,items}}));
  await page.route('https://script.google.com/**', route => route.fulfill({json:{ok:true,items},headers:{'access-control-allow-origin':'*'}}));
  const untitled = page.locator('#cards [data-post-id="community-no-title"]');
  const original = page.locator('#cards [data-post-id="community-original-title"]');
  await page.goto('/germany/en/community/');
  await expect(untitled.locator('.card-title')).toHaveText('Untitled post');
  await expect(untitled.getByRole('link', {name:'Open details for: Untitled post'})).toBeVisible();
  await expect(original.locator('.card-title')).toHaveText(items[1].title);
  await page.goto('/germany/ja/community/');
  await expect(untitled.locator('.card-title')).toHaveText(items[1].title);
});

test.describe('English Community publication dates outside Berlin', () => {
  test.use({ timezoneId: 'Asia/Tokyo' });

  test('keeps the published Berlin calendar day when the listing refreshes', async ({page}) => {
    const datedPosts = [
      {post_id:'winter-community-fixture', title:'Winter post', published_at:'2026-11-07T21:18:10.415Z', day:'2026.11.07'},
      {post_id:'summer-community-fixture', title:'Summer post', published_at:'2026-07-04T15:53:13.853Z', day:'2026.07.04'}
    ];
    const items = datedPosts.map(({day, ...post}) => ({...post, status:'active'}));
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    await page.route('**/assets/data/community/posts.json', route => route.fulfill({json:{ok:true,items}}));
    await page.route('https://script.google.com/**', route => route.fulfill({json:{ok:true,items},headers:{'access-control-allow-origin':'*'}}));
    await page.goto('/germany/en/community/');
    for (const {post_id, day} of datedPosts) {
      const card = page.locator('#cards [data-post-id="' + post_id + '"]');
      await expect(card).toBeVisible();
      await expect(card.locator('.card-meta')).toHaveText(day);
    }
  });
});

test('English generated Community detail preserves the complete original post and metadata', async ({page}) => {
  const post = reviewedCommunityPost;
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.goto(post.detail_url.replace('/ja/', '/en/'));
  await expect(page.locator('main h1')).toHaveText(post.title);
  expect(await page.locator('.public-detail-copy').first().textContent()).toBe(post.body);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', post.title + ' | J-Connect Germany');
  await expect(page.getByRole('heading', {name:'Post', exact:true})).toBeVisible();
  await expect(page.getByRole('link', {name:'Report this post'})).toBeVisible();
});

test('English Community photo controls label the action and preserve the original description', async ({page}) => {
  const post = activeCommunityPosts.find(item => item.image_alt && (item.image_urls?.length || item.image_url));
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.goto(post.detail_url.replace('/ja/', '/en/'));
  const button = page.locator('[data-lightbox-open]').first();
  const originalAlt = await button.locator('img').getAttribute('alt');
  expect(originalAlt).toContain(post.image_alt);
  await expect(button).toHaveAccessibleName('Enlarge photo ' + originalAlt);
});

test('English Community replies preserve the selected excerpt and localize server errors', async ({page}) => {
  const post = reviewedCommunityPost;
  const reply = {id:'reply-english-fixture', post_id:post.post_id, number:3, nickname:'はな',
    body:'返信の $& 原文です。', published_at:'2026-12-03T08:30:00Z'};
  const publicContact = '公開返信にはメールアドレスや個人用リンクを記載しないでください。';
  const unknownError = 'サーバーからの未登録メッセージ';
  const actions = [];
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('https://script.google.com/**', route => {
    const values = new URLSearchParams(route.request().postData() || '');
    const action = values.get('action');
    let response = {ok:false, code:'UNRECOGNIZED_ERROR', error:unknownError};
    if (action === 'communityMessagingStatus') {
      response = {ok:true, messaging_version:'fixture', public_replies:true, private_conversations:true, inline_replies:true, instant_publish:true};
    } else if (action === 'communityPublicReplies') {
      response = {ok:true, replies:[reply]};
    } else if (action === 'communityCreateReply') {
      actions.push({action, replyTo:values.get('reply_to')});
      response = {ok:false, code:'PUBLIC_CONTACT', error:publicContact};
    } else if (action === 'communityReport') {
      actions.push({action});
    }
    return route.fulfill({json:response, headers:{'access-control-allow-origin':'*'}});
  });

  const card = page.locator('#reply-' + reply.id);
  const composer = page.locator('[data-cm-form]');
  await page.goto(post.detail_url.replace('/ja/', '/en/'));
  await expect(composer.getByLabel('Nickname',{exact:true})).toBeEnabled();
  await card.getByRole('button', {name:'Reply',exact:true}).click();
  await expect(composer.getByLabel('Reply to',{exact:true})).toHaveValue('#3 はな · “返信の $& 原文です。”');
  await expect(card.locator('.cm-body')).toHaveText(reply.body);
  await composer.getByLabel('Nickname',{exact:true}).fill('Reply fixture');
  await composer.getByLabel('Notification email address (hidden from the other person)').fill('test@example.invalid');
  await composer.getByLabel('Message',{exact:true}).fill('Reply test message.');
  await composer.getByLabel('Deletion password (at least 8 characters)').fill('fixture-password');
  await composer.getByRole('checkbox').check();
  await composer.getByRole('button',{name:'Send',exact:true}).click();
  await expect(composer.locator('[data-compose-status]')).toHaveText('Remove email addresses and private links before posting a public reply.');
  await expect(composer.getByLabel('Message',{exact:true})).toHaveValue('Reply test message.');

  await card.getByRole('button',{name:'Report',exact:true}).click();
  await card.getByLabel('Reason for reporting').fill('Test report.');
  await card.getByRole('button',{name:'Submit report'}).click();
  await expect(card.locator('[data-report-form] [role="status"]')).toHaveText('This feature is currently unavailable.');
  await expect(card.getByRole('button',{name:'Submit report'})).toBeEnabled();

  await page.goto(post.detail_url);
  await expect(composer.getByLabel('ニックネーム',{exact:true})).toBeEnabled();
  await card.getByRole('button',{name:'返信する',exact:true}).click();
  await expect(composer.getByLabel('返信先',{exact:true})).toHaveValue('#3 はな「返信の $& 原文です。」');
  await card.getByRole('button',{name:'通報',exact:true}).click();
  await card.getByLabel('通報理由').fill('通報テスト。');
  await card.getByRole('button',{name:'通報を送信'}).click();
  await expect(card.locator('[data-report-form] [role="status"]')).toHaveText(unknownError);
  expect(actions).toEqual([{action:'communityCreateReply',replyTo:reply.id},{action:'communityReport'},{action:'communityReport'}]);
});

test('English Community return links use reviewed public post routes and retain the original fallback', async ({page}) => {
  const postId = reviewedCommunityPost.post_id;
  const expected = reviewedCommunityPost.detail_url.replace('/ja/', '/en/');
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.goto('/germany/en/community/report/?post_id=' + encodeURIComponent(postId));
  await expect(page.locator('#targetPostUrl')).toHaveAttribute('href', 'https://j-connect-global.com' + expected);
  for (const [route, link] of [['report/complete', '#reportedPostLink'], ['contact/complete', '#contactedPostLink']]) {
    await page.goto('/germany/en/community/' + route + '/?post_id=' + encodeURIComponent(postId));
    await expect(page.locator(link)).toHaveAttribute('href', expected);
    await page.goto('/germany/en/community/' + route + '/?post_id=future-post-fixture');
    await expect(page.locator(link)).toHaveAttribute('href', '/germany/en/community/post/?id=future-post-fixture');
  }
});

test('English post completion displays the submitted content and preserves the private management link', async ({page}) => {
  const postId = reviewedCommunityPost.post_id;
  const expected = reviewedCommunityPost.detail_url.replace('/ja/', '/en/');
  const fixture = {
    responsePostId:postId, category1:'質問', category2:'生活一般', country:'ドイツ',
    city:'デュッセルドルフ周辺', title:'投稿の題名', body:'投稿の本文', price:'10 €',
    date_label:'希望期限', date_value:'2026-12-10', submittedAt:'2026-12-03T08:30:00Z',
    nickname:'Fixture author', manageUrl:'/germany/ja/community/manage/?post=' + postId + '&token=local-fixture',
    publicUrl:reviewedCommunityPost.detail_url, contact_email_private:'private-fixture@example.invalid'
  };
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => {window.copiedFixture = text;}}});
  });
  await page.goto('/germany/en/community/complete/');
  await expect(page.locator('#submissionSummary')).toContainText('The temporary submission summary is no longer available.');
  await page.evaluate(snapshot => sessionStorage.setItem('jconnectCommunityLastSubmission', JSON.stringify(snapshot)), fixture);
  await page.reload();
  await expect(page.locator('main h1')).toHaveText('Your post has been published');
  for (const text of ['Questions','Everyday life','Germany','Düsseldorf area','Preferred deadline','2026-12-10','投稿の題名','投稿の本文','10 €']) {
    await expect(page.locator('#submissionSummary')).toContainText(text);
  }
  await expect(page.locator('#submissionSummary')).not.toContainText(fixture.contact_email_private);
  const manage = fixture.manageUrl.replace('/ja/', '/en/');
  await expect(page.getByLabel('Management link')).toHaveValue(manage);
  await expect(page.getByRole('link', {name:'Manage your post'})).toHaveAttribute('href', manage);
  await expect(page.getByRole('link', {name:'Open public post'})).toHaveAttribute('href', expected);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
  await page.getByRole('button', {name:'Copy', exact:true}).click();
  await expect(page.getByRole('button', {name:'Copied', exact:true})).toBeVisible();
  expect(await page.evaluate(() => window.copiedFixture)).toBe(manage);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/germany/en/community/thanks/');
  await expect(page.locator('main h1')).toHaveText('Your submission is complete');
  await expect(page.locator('main').getByRole('link', {name:'Back to the community board'})).toHaveAttribute('href', '/germany/en/community/');
});

test('English Community report preserves the selected post and API values through error and confirmation', async ({page}) => {
  const postId = 'post-english-report-fixture';
  const reportUrl = '/germany/en/community/report/';
  const deliveryFailure = {ok:false, code:'EMAIL_DELIVERY_FAILED', error:'送信を完了できませんでした。時間をおいて再度お試しください。'};
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('**/assets/data/community/posts.json', route => route.fulfill({
    json: {items: [{post_id: postId, title: 'Original post title', country: 'Germany', city: 'Düsseldorf'}]}
  }));
  let submissions = 0;
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  await page.route('https://script.google.com/**', async route => {
    const request = route.request();
    const body = request.postData() || '';
    expect(request.method()).toBe('POST');
    expect(body).toContain('submitReport');
    expect(body).toContain(postId);
    expect(body).toContain('スパム');
    submissions++;
    if (submissions === 1) {
      await waiting;
      return route.fulfill({json:{ok:false, code:'RATE_LIMITED', error:'日本語のサーバーメッセージ'}, headers:{'access-control-allow-origin':'*'}});
    }
    return route.fulfill({json:submissions === 3 ? {ok:true} : deliveryFailure, headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto(reportUrl);
  const submit = page.getByRole('button', {name:'Submit report'});
  await expect(page.locator('#reportTargetStatus')).toContainText('No post was selected');
  await expect(submit).toBeDisabled();
  await page.goto(reportUrl + '?post_id=' + postId);
  await expect(page.locator('#targetPostTitle')).toHaveText('Original post title');
  await expect(page.locator('#targetPostId')).toHaveText(postId);
  await expect(page.locator('#reportTargetStatus')).toHaveText('Your report will be submitted for this post.');
  await expect(page.getByRole('link', {name:'日本語', exact:true})).toHaveAttribute('href', new RegExp('/germany/ja/community/report/\\?post_id=' + postId + '$'));
  await page.getByLabel('Reason').selectOption({label:'Spam'});
  await expect(page.getByLabel('Reason')).toHaveValue('スパム');
  await submit.click();
  await expect(page.locator('#reportFormStatus')).toHaveText('Submitting…');
  await expect(submit).toBeDisabled();
  release();
  await expect(page.locator('#reportFormStatus')).toContainText('Please wait a while and try again');
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.locator('#reportFormStatus')).toHaveText("We couldn't submit your report. Please try again later.");
  await expect(submit).toBeEnabled();
  await expect(page.getByLabel('Reason')).toHaveValue('スパム');
  await submit.click();
  await expect(page).toHaveURL(url => url.pathname === reportUrl + 'complete/' && url.searchParams.get('post_id') === postId);
  await expect(page.locator('main h1')).toHaveText('We have received your report');
  await expect(page.locator('#reportedPostLink')).toHaveAttribute('href', new RegExp('id=' + postId + '$'));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.goto('/germany/ja/community/report/?post_id=' + postId);
  await page.getByLabel('理由', {exact:true}).selectOption({label:'スパム'});
  await page.locator('#reportForm button[type="submit"]').click();
  await expect(page.locator('#reportFormStatus')).toHaveText(deliveryFailure.error);
  expect(submissions).toBe(4);
});

test('English Community management shows verification, save and status transitions without changing post data', async ({page}) => {
  const postId = 'post-english-manage-fixture';
  const token = 'browser-fixture-only';
  const manageUrl = '/germany/en/community/manage/';
  const params = '?post=' + postId + '&token=' + token;
  const post = {post_id:postId, title:'投稿の題名', body:'投稿の本文', status:'active', country:'Germany'};
  const actions = [];
  let failVerification = true;
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('https://script.google.com/**', async route => {
    const request = route.request();
    expect(request.method()).toBe('POST');
    const values = new URLSearchParams(request.postData());
    expect(values.get('post_id')).toBe(postId);
    expect(values.get('token')).toBe(token);
    const action = values.get('action');
    actions.push(action);
    let data;
    if (action === 'verifyManageAccess' && failVerification) {
      data = {ok:false, error:'投稿ID、または管理用リンクを確認してください。'};
    } else if (action === 'updatePost') {
      expect(values.get('title')).toBe('投稿の題名');
      expect(values.get('body')).toBe('Edited in the browser fixture');
      post.body = values.get('body');
      data = {ok:true, post};
    } else if (action === 'closePost' || action === 'reopenPost' || action === 'deletePost') {
      post.status = {closePost:'closed', reopenPost:'active', deletePost:'hidden'}[action];
      data = {ok:true};
    } else {
      data = {ok:true, post};
    }
    return route.fulfill({json:data, headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto(manageUrl);
  await page.getByLabel('Post ID').fill(postId);
  await page.getByRole('button', {name:'Open post'}).click();
  await expect(page.locator('#authMessage')).toContainText('Your management token is required');
  expect(actions).toEqual([]);
  await page.goto(manageUrl + params);
  await expect(page.locator('#authMessage')).toHaveText('Please check your post ID and management link.');
  failVerification = false;
  await page.getByRole('button', {name:'Open post'}).click();
  await expect(page.locator('#authMessage')).toHaveText('Your post is open for editing.');
  await expect(page.getByLabel('Title', {exact:true})).toHaveValue('投稿の題名');
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
  await expect(page.locator('link[rel="canonical"]')).not.toHaveAttribute('href', new RegExp(token));
  await page.getByRole('link', {name:'日本語', exact:true}).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/community/manage/' && url.search === params);
  await page.getByRole('link', {name:'English', exact:true}).click();
  await expect(page).toHaveURL(url => url.pathname === manageUrl && url.search === params);
  await expect(page.locator('#authMessage')).toHaveText('Your post is open for editing.');
  await page.getByLabel('Post text', {exact:true}).fill('Edited in the browser fixture');
  await page.getByRole('button', {name:'Save changes'}).click();
  await expect(page.locator('#editMessage')).toHaveText('Your changes have been saved.');
  page.once('dialog', async dialog => {expect(dialog.message()).toBe('Close this post?'); await dialog.accept();});
  await page.getByRole('button', {name:'Close post', exact:true}).click();
  await expect(page.locator('#statusBadge')).toHaveText('Closed');
  await expect(page.locator('#editMessage')).toHaveText('Your post has been closed.');
  page.once('dialog', async dialog => {expect(dialog.message()).toBe('Reopen this post?'); await dialog.accept();});
  await page.getByRole('button', {name:'Reopen post'}).click();
  await expect(page.locator('#statusBadge')).toHaveText('Open');
  page.once('dialog', async dialog => {expect(dialog.message()).toContain('Hide this post from public view?'); await dialog.accept();});
  await page.getByRole('button', {name:'Hide post from public view'}).click();
  await expect(page.locator('#statusBadge')).toHaveText('Not public');
  await expect(page.locator('#editMessage')).toHaveText('Your post is no longer public.');
  await expect(page.getByRole('button', {name:'Save changes'})).toBeDisabled();
  await expect(page.locator('#publicLink')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('English cultural event guides retain dates, German venue names, image credits and the paired anchor', async ({page}) => {
  await page.goto('/germany/en/events/japan-day-duesseldorf/#main-content');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('main h1')).toContainText('Düsseldorf Japan Day');
  await expect(page.locator('main')).toContainText('Saturday, 22 May 2027');
  await expect(page.locator('main')).toContainText('Rheinterrasse and Rheinpark');
  await expect(page.locator('main')).toContainText('15,000 Japanese people');
  for (const credit of ['Anil Öztas', 'Sven Volkens', 'Kürschner', 'CC BY-SA 4.0', 'CC0 1.0']) {
    await expect(page.locator('main')).toContainText(credit);
  }
  await expect(page.locator('main')).toContainText('Golden fireworks over the Rhine at Düsseldorf Japan Day on 17 May 2014.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/germany/en/events/tag-des-offenen-denkmals-2026-guide/#main-content');
  await expect(page.locator('main h1')).toContainText('Open Monument Day 2026');
  await expect(page.locator('main')).toContainText('Sunday, 13 September');
  await expect(page.locator('main')).toContainText('NetzWERKE: Denkmale & Infrastruktur');
  await expect(page.locator('main')).toContainText('self-guided exploration');
  await expect(page.locator('main')).toContainText('not a photograph or recreation');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', {name:'日本語', exact:true}).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/events/tag-des-offenen-denkmals-2026-guide/' && url.hash === '#main-content');
});

test('a shared English article opens in a fresh browser and switches back to the same section', async ({ browser, page }) => {
  const slug = 'events/aachen-christmas-market-2026-guide/';
  const original = '/germany/ja/' + slug;
  const edition = '/germany/en/' + slug;
  await page.goto(original + '?ref=family#main-content');
  await page.getByRole('button', { name: '拒否する' }).click();
  const link = page.getByRole('link', { name: 'English', exact: true });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(page).toHaveURL(url => url.pathname === edition && url.search === '?ref=family' && url.hash === '#main-content');
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(canonical).toBe('https://j-connect-global.com' + edition);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);

  const recipient = await browser.newContext({ locale: 'ja-JP', viewport: page.viewportSize() });
  try {
    const shared = await recipient.newPage();
    await shared.goto(new URL(new URL(canonical).pathname, page.url()).href);
    await expect(shared.locator('html')).toHaveAttribute('lang', 'en');
    await expect(shared.getByRole('heading', { level: 1 })).toHaveText('Aachen Christmas Market: complete guide');
    await expect(shared.locator('.article-edition')).toHaveText('December 2026 edition');
    await shared.getByRole('button', { name: 'Decline' }).click();
    const back = shared.getByRole('link', { name: '日本語', exact: true });
    await expect(back).toBeInViewport();
    const schedule = shared.getByRole('tablist', { name: 'Schedule display' });
    await expect(schedule.getByRole('tab', { name: 'Timeline' })).toHaveAttribute('aria-selected', 'true');
    await schedule.getByRole('tab', { name: 'Table' }).click();
    const hours = shared.locator('.market-city-hours');
    await expect(hours).toBeVisible();
    const extendedHours = hours.locator('li').filter({ has: shared.locator('time[datetime="2026-12-12"]') });
    await expect(extendedHours).toHaveCount(3);
    for (const exception of await extendedHours.all()) {
      await expect(exception).toContainText('Special hours');
      await expect(exception).toContainText('11:00–22:00');
    }
    await back.click();
    await expect(shared).toHaveURL(url => url.pathname === original);
    await expect(shared.locator('html')).toHaveAttribute('lang', 'ja');
  } finally {
    await recipient.close();
  }
});

test('English Home preserves original public cards and the mobile menu stays within the viewport', async ({ page }) => {
  // Test the generated detail URL against posts present at build time.
  // A later post has a different URL until the next publication.
  await page.route(url => url.searchParams.get('action') === 'getPosts', route => route.fulfill({
    json:{ok:true,items:activeCommunityPosts},headers:{'access-control-allow-origin':'*'}
  }));
  await page.goto('/germany/en/');
  await page.getByRole('button', { name: 'Decline' }).click();
  for (const section of ['#homeJobsMini', '#homeJobsCards']) {
    const job = page.locator(`${section} [data-job-id="a"]`);
    await expect(job).toContainText('会計アシスタント（Japanese Desk）');
    await expect(job).not.toHaveAttribute('data-public-snapshot-item', 'jobs');
    await expect(job).toContainText('41,000–48,000 EUR (check the listing for the pay period)');
    await expect(job).toHaveAttribute('href', /\/germany\/en\/jobs\/a\/$/);
  }
  for (const section of ['#homeCommunityMini', '#homeCommunityCards']) {
    const post = page.locator(`${section} a[data-post-id]`).first();
    await expect(post).not.toHaveAttribute('data-public-snapshot-item', 'community');
    // The live feed may replace the first card between two Playwright reads.
    // Inspect its title and alternative text together on the same DOM node.
    await expect.poll(() => post.evaluate(card => {
      const title = card.querySelector('strong')?.innerText;
      const alt = card.querySelector('img')?.getAttribute('alt');
      return !card.hasAttribute('data-public-snapshot-item') && !!title && alt === 'Image for ' + title;
    })).toBe(true);
    await expect(post).toHaveAttribute('href', /\/germany\/en\/community\/posts\//);
  }
  const menu = page.locator('.site-header .header-category-trigger');
  await expect(menu).toBeInViewport({ratio: 1});
  await menu.click();
  await page.locator('.category-dropdown').getByRole('link', {name:'About J-Connect'}).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/en/about/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('English Home links a new post by ID before its detail page is generated', async ({page})=>{
  const id='post_home-live-only';
  const fresh={...activeCommunityPosts[0],id,post_id:id,detail_url:undefined,
    title:'同期前の新しい投稿', published_at:'2099-01-01T12:00:00Z',
    created_at:'2099-01-01T12:00:00Z', updated_at:'2099-01-01T12:00:00Z'};
  await page.route(url=>url.searchParams.get('action')==='getPosts',route=>route.fulfill({
    json:{ok:true,items:[fresh,...activeCommunityPosts]},headers:{'access-control-allow-origin':'*'}
  }));
  await page.goto('/germany/en/');
  for(const area of ['#homeCommunityMini','#homeCommunityCards']){
    const card=page.locator(area+' a[data-post-id="'+id+'"]');
    await expect(card.locator('strong')).toHaveText(fresh.title);
    await expect(card.locator('img')).toHaveAttribute('alt','Image for '+fresh.title);
    await expect(card).toHaveAttribute('href',/\/germany\/en\/community\/\?id=post_home-live-only$/);
  }
});

test.describe('English homepage Community dates in another time zone', () => {
  test.use({ timezoneId: 'Asia/Tokyo' });

  test('keeps the Berlin posting date and localizes the category when the cards refresh', async ({ page }) => {
    let postId;
    await page.route(url => url.searchParams.get('action') === 'getPosts', route => route.abort());
    await page.route('**/assets/data/community/posts.json', async route => {
      const response = await route.fetch();
      const data = await response.json();
      const post = data.items[0];
      postId = post.id;
      post.published_at = '2026-07-07T21:30:00Z';
      post.category1 = '質問';
      post.title = '質問';
      await route.fulfill({ json: { ...data, items: [post] } });
    });
    await page.goto('/germany/en/');
    await expect.poll(() => postId).toBeTruthy();
    const mini = page.locator('#homeCommunityMini a[data-post-id="' + postId + '"]');
    const card = page.locator('#homeCommunityCards a[data-post-id="' + postId + '"]');
    await expect(mini).not.toHaveAttribute('data-public-snapshot-item', 'community');
    await expect(mini.locator('.portal3-community-meta > em')).toHaveText('Questions');
    await expect(card.locator('.portal3-card-badges > em')).toHaveText('Questions');
    await expect(mini.locator('strong')).toHaveText('質問');
    await expect(card.locator('strong')).toHaveText('質問');
    await expect(mini.locator('.portal3-community-date')).toContainText('7 Jul');
    await expect(card).toContainText('7 Jul 2026');
  });
});

test('a generated vacancy switches to the English version of that employer’s listing', async ({ page }) => {
  await page.goto('/germany/ja/jobs/b/');
  await page.getByRole('button', { name: '拒否する' }).click();
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/en/jobs/b/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('物流オペレーション担当');
  await expect(page.locator('.public-detail-facts')).toContainText('Pay: 48,000–60,000 EUR (check the listing for the pay period)');
  await expect(page.getByRole('link', { name: '日本語', exact: true })).toHaveAttribute('href', /\/germany\/ja\/jobs\/b\/$/);
});

test('English search keeps the query in the browser and opens the corresponding English article', async ({page}) => {
  const marker = 'private-test-8e534';
  const leaks = [];
  page.on('request', request => {
    const transmitted = [request.url().split('#')[0], request.postData(), ...Object.values(request.headers())];
    if (transmitted.some(value => value?.includes(marker))) leaks.push(request.method());
  });
  await page.goto('/germany/en/search/');
  await page.getByRole('button', {name:'Decline'}).click();
  const input = page.locator('#searchInput');
  await input.fill(marker);
  await input.press('Enter');
  await expect(page.locator('#searchMeta')).toContainText('No results');
  expect(new URL(page.url()).search).toBe('');
  await input.fill('Stuttgart Christmas Market');
  await input.press('Enter');
  const stuttgart = page.locator('#searchResults a[href="/germany/en/events/stuttgart-christmas-market-2026-guide/"]');
  await expect(stuttgart.locator('.search-image-credit')).toHaveText(
    'in.Stuttgart official press gallery / in.Stuttgart / Thomas Niedermüller / Official press photograph (editorial use only)'
  );
  await input.fill('Cologne Marathon');
  await input.press('Enter');
  const results = page.locator('#searchResults');
  await results.getByRole('button', {name: 'Compact list'}).click();
  await results.locator('a[href="/germany/en/events/cologne-marathon-2026-guide/"]').click();
  await expect(page.locator('h1')).toContainText('Cologne Marathon 2026');
  await expect(page.locator('main')).toContainText('3.061 million');
  expect(leaks).toEqual([]);
});

test('English search matches article headings without indexing the contents sidebar', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route(/^https:\/\//, route => route.abort());
  const search = '/germany/en/search/#q=';
  const resultPanel = page.locator('#searchResults');
  await page.goto(search + encodeURIComponent('Article details'));
  await expect(page.locator('#searchMeta')).toHaveText(/^(?:Results for|No results for) “Article details”/);
  await expect(resultPanel.locator('a[href="/germany/en/living/health-insurance-guide/"]')).toHaveCount(0);

  await page.goto(search + 'milling');
  const title = 'German Bread Guide: How to Identify, Taste and Enjoy 12 Common Types';
  const result = resultPanel.getByRole('link', {name:title, exact:true});
  await expect(result.locator('.result-kicker')).toHaveText('Living in Germany');
  await expect(result.locator('.result-desc')).toContainText('From Brötchen to Pumpernickel, compare 12 German breads in photos.');
  await expect(result).toHaveAttribute('href', '/germany/en/living/germany-bread-guide/');
  await result.click();
  await expect(page.getByRole('heading', {level:1})).toHaveText(title);
  await expect(page.getByRole('heading', {name:'Reading the shelf: grains, milling and baking', exact:true})).toBeVisible();
});

test('English search keeps the category overview after clearing a pending query', async ({page}) => {
  const { promise: release, resolve } = Promise.withResolvers();
  await page.route('**/assets/data/search-index-en.json', async route => {
    await release;
    await route.fulfill({
      json: [{url:'/germany/en/events/', title:'Christmas markets', category:'Events'}]
    });
  });
  await page.goto('/germany/en/search/#q=Christmas');
  await page.getByRole('button', {name:'Decline'}).click();
  const status = page.locator('#searchMeta');
  await expect(status).toHaveText('Searching for “Christmas”…');
  const input = page.locator('#searchInput');
  await input.clear();
  await input.press('Enter');
  await expect(status).toHaveText('Browse by category or enter a search term.');

  resolve();
  await page.evaluate(async () => {
    await searchIndexPromise;
    await new Promise(resolve => requestAnimationFrame(resolve));
  });
  await expect(status).toHaveText('Browse by category or enter a search term.');
  await expect(page.locator('#searchResults').getByRole('link', {name:'Events'})).toBeVisible();
});

test('English Jobs keeps keyboard focus on the selected region filter', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('**/assets/data/jobs/jobs.json', route => route.fulfill({
    json: {items:[
      {id:'berlin-focus-job', status:'active', region:'Berlin', position_title:'会計担当'},
      {id:'hamburg-focus-job', status:'active', region:'Hamburg', position_title:'倉庫担当'}
    ]}
  }));
  await page.goto('/germany/en/jobs/');
  const filtersToggle = page.locator('#jobsFilters .jc-filter-toggle');
  if (await filtersToggle.isVisible() && await filtersToggle.getAttribute('aria-expanded') === 'false') {
    await filtersToggle.click();
  }
  const regions = page.locator('#jobsRegion');
  await expect(regions).toHaveAccessibleName('Location');
  await expect(regions.locator('option[value="Berlin"]')).toBeAttached();
  await regions.focus();
  await regions.press('ArrowDown');
  await expect(regions).toHaveValue('Berlin');
  await expect(regions).toBeFocused();
  const cards = page.locator('#cards .jobs-card');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('会計担当');
});

test('Vacancy lookup keeps the requested language and section when opening the generated record', async ({page}) => {
  for (const locale of ['en', 'ja']) {
    await page.goto('/germany/' + locale + '/jobs/detail/?id=b#job-safety-title');
    await expect(page).toHaveURL('/germany/' + locale + '/jobs/b/#job-safety-title');
    await expect(page.locator('main h1')).toHaveText('物流オペレーション担当');
    await expect(page.locator('#job-safety-title')).toBeVisible();
  }
});

test('English vacancy lookup distinguishes missing, unknown, and closed vacancies', async ({page}) => {
  await page.route('**/assets/data/jobs/jobs.json', route => route.fulfill({
    json: {items: [{id: 'closed-fixture', status: 'active', expires_at: '2020-01-01'}]}
  }));
  for (const [query, name, kind] of [
    ['', 'No vacancy selected', 'invalid'],
    ['?id=no-such-vacancy', 'Vacancy not found', 'invalid'],
    ['?id=closed-fixture', 'This vacancy is no longer available', 'inactive']
  ]) {
    await page.goto('/germany/en/jobs/detail/' + query);
    const state = page.locator('#jobDetail [role="status"]');
    await expect(state.getByRole('heading', {name, level: 1})).toBeVisible();
    await expect(state.locator('[data-state-kind]')).toHaveAttribute('data-state-kind', kind);
    await expect(state.getByRole('link', {name: 'Browse vacancies'})).toHaveAttribute('href', '/germany/en/jobs/');
    await expect(state.getByRole('link', {name: 'Contact us'})).toHaveAttribute('href', '/germany/en/contact/');
  }
});

test('English vacancy lookup retries a failed request and keeps the vacancy link', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('**/assets/data/jobs/jobs.json', route => route.fulfill({status: 503}), {times: 1});
  await page.goto('/germany/en/jobs/detail/?id=b#job-safety-title', {waitUntil: 'domcontentloaded'});
  const state = page.locator('#jobDetail [role="status"]');
  await expect(state.getByRole('heading', {name: 'Could not load vacancy details', level: 1})).toBeVisible();
  await expect(state.getByRole('link', {name: 'Contact us'})).toHaveAttribute('href', '/germany/en/contact/');
  await expect(page.locator('#jobDetail')).toHaveAttribute('aria-busy', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await state.getByRole('button', {name: 'Try again'}).click();
  await expect(page).toHaveURL('/germany/en/jobs/b/#job-safety-title');
  await expect(page.locator('main h1')).toHaveText('物流オペレーション担当');
});

test('English seasonal and food columns preserve terminology and a sample vacancy remains non-indexable', async ({page}) => {
  await page.goto('/germany/en/events/columns/barbara-branches-germany/');
  await page.getByRole('button', {name: 'Decline'}).click();
  await expect(page.locator('main h1')).toContainText('St Barbara’s branches');
  await expect(page.locator('main')).toContainText('Forsythia');
  await expect(page.locator('main')).toContainText('Flowering quince');
  await expect(page.getByRole('cell', {name:'Forsythia', exact:true})).toHaveAttribute('data-label', await page.locator('th').first().innerText());
  await expect(page.locator('main')).toContainText('CC BY-SA 4.0');
  await page.getByRole('link', {name: '日本語', exact: true}).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/events/columns/barbara-branches-germany/');

  await page.goto('/germany/en/events/columns/german-bread-culture/');
  await expect(page.locator('main')).toContainText('Tecklenburg');
  await expect(page.locator('main')).toContainText('German Commission for UNESCO');
  await expect(page.locator('main')).toContainText('Leonhard Lenz');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.goto('/germany/en/jobs/sales-assistant-japanese-duesseldorf/');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('main')).toContainText('Example listing – unverified');
  await expect(page.locator('main')).toContainText('Japanese and English; German is an advantage');
  await expect(page.locator('main')).toContainText('No application contact is provided for this example');
});

test('English woodland article preserves image provenance, dates and the corresponding section', async ({ page }) => {
  await page.goto('/germany/en/events/columns/germany-autumn-forest-walk/#写真の出典');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('main h1')).toContainText('Walking the same German woodland path through autumn');
  const edition = page.locator('.article-header--standard .article-edition');
  await expect(edition).toBeVisible();
  await expect(edition).toHaveText('Updated 2026-12');
  await expect(edition.locator('time')).toHaveAttribute('datetime', '2026-12-26');
  await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute('content', '2026-12-26');
  await expect(page.locator('.article-freshness, .article-ai-notice')).toHaveCount(0);
  await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute('content', '2026-09-18');
  const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(schemas.join('')).toMatch(/"datePublished"\s*:\s*"2026-09-18"/);
  await expect(page.locator('.article-header--standard .article-ai-link')).toBeVisible();
  await expect(page.locator('main')).toContainText('Düppeler Forst');
  await expect(page.locator('main')).toContainText('Baumberge');
  await expect(page.locator('main')).toContainText('Gehrden');
  await expect(page.locator('main')).toContainText('Alexander Grams');
  await expect(page.locator('main')).toContainText('ArtJanny');
  await expect(page.locator('main')).toContainText('Axel Hindemith');
  await expect(page.locator('main')).toContainText('CC BY-SA 4.0');
  await expect(page.locator('main')).toContainText('CC BY 3.0');
  await expect(page.locator('main')).toContainText('cannot tell you whether one is edible');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: '日本語', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/events/columns/germany-autumn-forest-walk/' && decodeURIComponent(url.hash) === '#写真の出典');
});

test('English family and healthcare routes preserve medical boundaries, attribution and paired navigation', async ({ page }) => {
  await page.goto('/germany/en/living/routes/health/#main-content');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('main h1')).toHaveText('Illness, injuries and healthcare procedures');
  await expect(page.locator('main')).toContainText('call 112');
  await expect(page.locator('main')).toContainText('116117 (available in German)');
  await expect(page.locator('main figcaption')).toHaveText('AI-generated illustration');
  await expect(page.getByRole('link', { name: '日本語', exact: true })).toHaveAttribute('href', /\/germany\/ja\/living\/routes\/health\/#main-content$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/germany/en/living/routes/family/#main-content');
  await expect(page.locator('main h1')).toHaveText('Family and childcare procedures');
  await expect(page.locator('main')).toContainText('Follow the individual advice from your hospital or midwife');
  await expect(page.locator('main figcaption')).toHaveText('AI-generated illustration');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: '日本語', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/living/routes/family/' && url.hash === '#main-content');
});

test('English news cards use the visible English heading as their keyboard link name', async ({ page }) => {
  await page.goto('/germany/en/events/?section=news#news');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('#newsGrid')).toHaveClass(/is-list-view/);
  await expect(page.locator('#newsGrid')).not.toHaveClass(/is-compact-view/);
  const firstCard = page.locator('#newsGrid [data-news-card]').first();
  const title = await firstCard.getByRole('heading', { level: 3 }).innerText();
  const destination = await firstCard.locator('a[href]').getAttribute('href');
  const japaneseTitle = await firstCard.getAttribute('data-title');
  expect(japaneseTitle).toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
  for (const keyword of [title, japaneseTitle]) {
    await page.locator('#newsSearch').fill(keyword);
    await expect(firstCard).toBeVisible();
  }
  const link = firstCard.getByRole('link', { name: title, exact: true });
  await expect(link).toBeVisible();
  await link.press('Enter');
  await expect(page).toHaveURL(url => url.pathname === destination);
});

test('English travel filters retain English counts, location names, image credits and the paired query', async ({ page }) => {
  await page.goto('/germany/en/living/travel/family/?theme=nature#main-content');
  await page.getByRole('button', { name: 'Decline' }).click();
  const count = page.locator('[data-destination-count]');
  await expect(count).toHaveText('1 result');
  await expect(page.locator('[data-destination]:visible')).toHaveCount(1);
  await page.locator('select[name="region"]').selectOption('europe');
  await expect(count).toHaveText('0 results');
  await expect(page.getByText('No destinations match your filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear all filters' }).click();
  await expect(count).toHaveText('3 results');
  await expect(page.locator('[data-destination]:visible')).toHaveCount(3);
  await page.getByText('Image credits and usage terms').click();
  await expect(page.locator('#edition-credits')).toContainText('Aquazoo Löbbecke Museum');
  await expect(page.locator('#edition-credits')).toContainText('Not a photograph of the actual location');
  await page.locator('select[name="theme"]').selectOption('nature');
  await page.getByRole('link', { name: '日本語', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/germany/ja/living/travel/family/' && url.searchParams.get('theme') === 'nature');
  await expect(page.locator('[data-destination-count]')).toHaveText('1件');
});

test('German news practice keeps the source in German and all feed states in English', async ({page}) => {
  const url = '/germany/en/learn-german/german-news-reading-guide/';
  const feed = '**/assets/data/news.json';
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  await page.route(feed, async route => {
    await waiting;
    await route.fulfill({json: [{language: 'de', url: 'https://www.dw.com/de/', title: 'Nachrichten auf Deutsch', source_name: 'Deutsche Welle'}]});
  });
  await page.goto(url, {waitUntil: 'domcontentloaded'});
  const panel = page.locator('[data-german-news-list]');
  try {
    await expect(panel).toContainText('Loading German news articles');
  } finally {
    release();
  }
  await expect(panel.getByRole('link')).toContainText('Nachrichten auf Deutsch');
  await expect(panel).toContainText('Read on the publisher’s website');
  await expect(panel).toContainText('Use this article to practise reading German.');
  await expect(page.locator('main')).toContainText('Die Stadt teilte mit, dass die Straße bis Freitag gesperrt bleibt.');
  await page.unroute(feed);
  await page.route(feed, route => route.fulfill({json: []}));
  await page.reload();
  await expect(panel).toContainText('No German news articles are available');
  await page.unroute(feed);
  await page.route(feed, route => route.fulfill({status: 503, body: ''}));
  await page.reload();
  await expect(panel).toContainText('German news articles could not be loaded');
});

test('English Community post form localizes current submission errors', async ({page}) => {
  const rateLimitError = '短時間に複数回送信されています。しばらくしてから再度お試しください。';
  const responses = [
    {ok:false, error:'未入力の必須項目があります。未入力の項目: 本文', missing_fields:['body', '内部項目'], missing_labels:['本文']},
    {ok:false, code:'RATE_LIMITED', error:rateLimitError},
    {ok:false, error:'送信を完了できませんでした。時間をおいて再度お試しください。'},
    {ok:false, code:'RATE_LIMITED', error:rateLimitError}
  ];
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  await page.route('https://script.google.com/**', route => {
    const request = route.request();
    expect(request.method()).toBe('POST');
    const values = new URLSearchParams(request.postData());
    expect(values.get('action')).toBe('submitPost');
    expect(values.get('category1')).toBe('質問');
    expect(values.get('body')).toBe('投稿の内容はそのまま残ります。');
    return route.fulfill({ json: responses.shift(), headers: {'access-control-allow-origin':'*'} });
  });

  async function completePost() {
    await page.locator('#category1').selectOption({value:'質問'});
    await page.locator('#category2').selectOption({value:'生活一般'});
    await page.locator('#title').fill('Community post test');
    await page.locator('#body').fill('投稿の内容はそのまま残ります。');
    await page.locator('#contact_email_private').fill('post-test@example.com');
    await page.locator('#agreement').check();
  }

  const status = page.locator('#messageBox');
  const submit = page.locator('#submitButton');
  await page.goto('/germany/en/community/post/');
  await completePost();
  await submit.click();
  await expect(status).toContainText('Some required fields are missing.');
  await expect(status).toContainText('Missing fields: Description');
  await expect(status).not.toContainText('内部項目');
  await expect(page.locator('#body')).toHaveAttribute('aria-invalid', 'true');
  await submit.click();
  await expect(status).toHaveText('Too many posts were submitted in a short time. Please wait a while and try again.');
  await expect(submit).toHaveText('Submit post');
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(status).toHaveText('Your post could not be sent. Please try again later.');
  await expect(page.locator('#body')).toHaveValue('投稿の内容はそのまま残ります。');

  await page.goto('/germany/ja/community/post/');
  await completePost();
  await submit.click();
  await expect(status).toHaveText(rateLimitError);
  expect(responses).toHaveLength(0);
});

test('community post sharing retains the public ID and drops private parameters', async ({page}) => {
  // Exercise the query-based post URL without contacting the live Community service.
  await page.route('**/germany/en/community/post/', route => route.fulfill({
    contentType: 'text/html',
    body: '<html lang="en"><main><article class="article-content"><header class="article-header"><h1>Community listing</h1></header></article></main><script src="/assets/js/site-identity.js"></script><script src="/assets/js/social-share.js"></script></html>'
  }));
  await page.goto('/germany/en/community/post/');
  await page.evaluate(() => {
    history.replaceState(null, '', '?id=public-example&token=private-test#draft');
    Object.defineProperty(navigator, 'share', {configurable: true, value: undefined});
  });
  await page.locator('[data-share-trigger]').click();
  const link = page.locator('[data-share-service="facebook"]');
  const shared = new URL(new URL(await link.getAttribute('href')).searchParams.get('u'));
  expect(shared.pathname).toBe('/germany/en/community/post/');
  expect(shared.search).toBe('?id=public-example');
  expect(shared.hash).toBe('');
});

test('reviewed guides preserve the example salary, German dialogue and Hamburg map credit', async ({page}) => {
  await page.goto('/germany/en/jobs/accounting-staff-munich/');
  await page.getByRole('button', {name: 'Decline'}).click();
  await expect(page.locator('main')).toContainText('€40,000–48,000 per year');
  await expect(page.locator('main')).toContainText('Example listing – unverified');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await page.goto('/germany/en/learn-german/b1-daily-life-german-route/');
  await expect(page.locator('main')).toContainText('Könnten wir einen neuen Termin vereinbaren?');
  await expect(page.getByRole('link', {name:'official Goethe-Institut practice materials'})).toHaveAttribute('href', /goethe\.de\//);
  await page.goto('/germany/en/living/london-weekend-trip/');
  await page.locator('main a[href="/germany/en/living/hamburg-weekend-trip/"]:visible').first().click();
  await expect(page.locator('main h1')).toContainText('Two days in Hamburg');
  await expect(page.locator('main')).toContainText('© OpenStreetMap contributors');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});


function catalogueRows(sources) {
  expect(sources.length).toBeGreaterThan(0);
  expect(sources.length).toBeLessThanOrEqual(4);
  const rows = sources.flatMap(source => {
    expect(new URL(source.url, 'https://j-connect-global.com').pathname).toMatch(/^\/germany\/(ja|en)\/$/);
    expect(source.text.length).toBeLessThanOrEqual(6700);
    return source.text.split('\n');
  });
  const ids = rows.map(row => Number(row.split('\t')[0]));
  expect(ids).toEqual(Array.from({length: rows.length}, (_, i) => i + 1));
  expect(rows.length).toBeGreaterThan(250);
  return rows;
}
function catalogueId(sources, pattern) {
  const row = catalogueRows(sources).find(row => pattern.test(row));
  expect(row, String(pattern)).toBeTruthy();
  return Number(row.split('\t')[0]);
}
const birdTitle = /ドイツ・NRWで出会う野鳥|Birds of North Rhine-Westphalia/;
const healthTitle = /ドイツの健康保険の選び方|Choosing health insurance in Germany/;

test('housing questions in either language return the English rental guide and cite it', async ({page}) => {
  const guide = '/germany/en/living/rent-apartment-germany/';
  const japanese = 'ドイツの賃貸住宅を探すときに注意することは？';
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    localStorage.setItem('jcChatWidgetConsent', 'yes');
  });
  const calls = [];
  await page.route('https://script.google.com/**', async route => {
    if (route.request().method() !== 'POST') return route.abort();
    const form = await new Response(route.request().postDataBuffer(), {
      headers: {'Content-Type': route.request().headers()['content-type']}
    }).formData();
    calls.push({locale: form.get('locale'), question: form.get('question'), sources: JSON.parse(form.get('sources'))});
    const result = form.get('question').includes('[JCONNECT_ARTICLE_SELECTION]')
      ? {answer: JSON.stringify([catalogueId(JSON.parse(form.get('sources')), /Renting a home in Germany|ドイツの賃貸・家探し/)]), sources: []}
      : {answer:'Check the total rent and deposit.',sources:[{url:guide}]};
    await route.fulfill({json:{ok:true,result}});
  });
  await page.goto('/germany/en/');
  const search = page.locator('[data-jc-ai-search]');
  for (const [i, query] of ['What should I check before renting an apartment in Germany?', japanese].entries()) {
    if (i === 0) await search.getByRole('button', {name:'Finding a home'}).click();
    else {
      await search.getByRole('textbox').fill(query);
      await search.locator('button[type=submit]').click();
    }
    await expect(search.getByRole('textbox')).toHaveValue(query);
    await expect(search.locator('.jcr-answer-text')).toHaveText('Check the total rent and deposit.');
    await expect(search.locator('.jcr-result').first().locator('.jcr-cited')).toBeVisible();
    await expect(search.locator('.jcr-result-title').first()).toHaveAttribute('href',guide);
    expect(calls[i * 2].question).toContain('[JCONNECT_ARTICLE_SELECTION]');
    expect(calls[i * 2].locale).toBe('en');
    catalogueId(calls[i * 2].sources, /Renting a home in Germany|ドイツの賃貸・家探し/);
    expect(calls[i * 2 + 1].locale).toBe('en');
    expect(calls[i * 2 + 1].sources[0].url).toBe('https://j-connect-global.com'+guide);
    expect(calls[i * 2 + 1].sources[0].text.length).toBeGreaterThan(100);
  }
  await search.locator('a[href*="/search/#q="]').click();
  await expect(page.locator('#searchInput')).toHaveValue(japanese);
  await expect(page.locator('#searchResults a').filter({hasText:/Renting a home in Germany/i}).first()).toHaveAttribute('href',guide);
});

test.describe('English My J-Connect sync copy', () => {
  test.use({serviceWorkers: 'block'});

  test('English My J-Connect explains bookmark sync and the retry after a usage limit', async ({page}) => {
    const provider = 'https://jctesting.supabase.co';
    await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
    await page.route('**/assets/data/my-sync.json', route => route.fulfill({
      json: {url: provider, publishableKey: 'sb_publishable_testonly'}
    }));
    await page.route('**/assets/js/vendor/supabase-*/supabase.js', route => route.fulfill({
      contentType: 'application/javascript',
      body: `
        const session = {user: {id: 'sync-copy-fixture'}, access_token: 'fixture'};
        window.supabase = {createClient: () => ({auth: {
          onAuthStateChange: callback => callback('INITIAL_SESSION', session),
          getSession: async () => ({data: {session}})
        }})};
      `
    }));
    await page.route(provider + '/**', route => {
      const request = route.request();
      expect(new URL(request.url()).pathname).toBe('/rest/v1/rpc/my_jconnect_sync');
      const headers = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'};
      return route.fulfill({status: request.method() === 'OPTIONS' ? 204 : 429, headers});
    });

    await page.goto('/germany/en/my/');
    await page.getByRole('button', {name: 'Profile · sign in', exact: true}).click();
    await page.getByRole('button', {name: 'Sign in / create account', exact: true}).click();
    await expect.soft(page.locator('[data-account-info]')).toHaveText(
      'Sign in to sync your bookmarks across devices. The first account you use for sync will import the data already saved in this browser.',
      {timeout: 3000}
    );
    await expect(page.getByRole('link', {name: 'How we use your data'})).toHaveAttribute('href', '/germany/en/privacy/#my-sync');

    // Restore a fixture session without invoking a sign-in flow.
    await page.evaluate(() => localStorage.setItem('jcr:owner', 'sync-copy-fixture'));
    await page.reload();
    await page.getByRole('button', {name: 'Profile · signed in', exact: true}).click();
    await page.getByRole('button', {name: 'Profile settings', exact: true}).click();
    await expect(page.locator('[data-jcr-account] [role=status]')).toHaveText(
      'The sync service has reached its usage limit. Your changes are saved on this device. We’ll try syncing them again later.',
      {timeout: 3000}
    );
  });
});

test('English My J-Connect displays bookmarks and preserves legacy checklist data', async ({page}) => {
  await page.route('**/assets/data/my-sync.json', route => route.fulfill({json: {}}));
  await page.addInitScript(() => {
    localStorage.setItem('jconnect_cookie_consent', 'denied');
    localStorage.setItem('jconnectMyTasksV1', JSON.stringify([{id:'existing',title:'Book an appointment',done:false,due:'',url:''}]));
  });
  await page.goto('/germany/en/my/');
  await expect(page.getByRole('heading', {name:'Bookmarks',exact:true})).toBeVisible();
  await expect(page.locator('[data-jcr-task-form], [data-jcr-tasks]')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jconnectMyTasksV1'))[0].title)).toBe('Book an appointment');
});

test('Daily heating costs news is listed with the expected bilingual article and photos', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('jconnect_cookie_consent', 'denied'));
  const titles = {"ja":"ドイツの暖房費、2027年に何が変わる？ 賃貸の請求書で見るべき3つの数字","en":"Heating costs in Germany in 2027: three figures renters can check"};
  for (const locale of ['ja', 'en']) {
    const events = '/germany/' + locale + '/events/';
    const article = events + 'news/germany-heating-costs-renters-2027-outlook/';
    await page.goto(events + '?section=news#news');
    const newsLink = page.locator('#newsGrid a[href="' + article + '"]');
    await expect(newsLink).toHaveCount(1);
    // Mobile lists reveal 12 cards at a time; follow the real pagination control.
    const showMore = page.locator('#newsGrid + .jc-show-more');
    const cardCount = await page.locator('#newsGrid > [data-news-card]').count();
    for (let attempt = 0; attempt < cardCount && !(await newsLink.isVisible()); attempt++) {
      await expect(showMore).toBeVisible();
      await showMore.click();
    }
    await expect(newsLink).toBeVisible();
    await newsLink.click();
    await expect(page).toHaveURL(url => url.pathname === article);
    await expect(page.getByRole('heading', { level: 1, name: titles[locale] })).toBeVisible();
    await expect(page.locator('.article-body table')).toHaveCount(2);
    await expect(page.locator('.article-body table').last()).toContainText('€1,200');
    await expect(page.locator('.article-editorial-photo-gallery')).toHaveCount(3);
    const photos = page.locator('.article-hero-media img, .article-editorial-photo-gallery img');
    await expect(photos).toHaveCount(8);
    for (const photo of await photos.all()) {
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(() => photo.evaluate(image => image.complete && image.naturalWidth > 0 && !!image.alt && !image.classList.contains('is-fallback-image'))).toBe(true);
    }
    const imageLinks = await page.locator('.article-body .article-inline-image-zoom').evaluateAll(links => links.map(link => link.href));
    expect(imageLinks).toHaveLength(7);
    for (const url of imageLinks) {
      const response = await page.request.get(url);
      expect(response.ok()).toBe(true);
      expect(response.headers()['content-type']).toMatch(/^image\//);
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
