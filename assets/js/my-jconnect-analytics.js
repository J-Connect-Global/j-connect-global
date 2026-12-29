import { connectAccount } from './my-jconnect-private.js';

const english = new URLSearchParams(location.search).get('lang') === 'en';
const t = (ja, en) => english ? en : ja;
const byId = id => document.getElementById(id);
const status = byId('consent-status');
const form = byId('consent-form');
const check = byId('consent-check');
const agree = byId('agree');
const withdraw = byId('withdraw');
const title = t('保存記事の集計設定', 'Saved article analytics settings');
const version = 'save-analytics-v1';
if (english) {
  document.documentElement.lang = 'en';
  document.title = title + ' | My J-Connect';
  document.querySelector('h1').textContent = title;
  document.querySelector('p[lang=ja]').hidden = true;
  document.querySelector('p[lang=en]').hidden = false;
  byId('back').href = '/germany/en/my/';
  byId('privacy').href = '/germany/en/privacy/#save-analytics';
  byId('privacy').textContent = 'Privacy notice';
  byId('consent-label').textContent = 'I agree to saved article analytics';
  agree.textContent = 'Save consent';
  withdraw.textContent = 'Withdraw consent';
}
let account;
let pending;

function resetControls() {
  pending?.abort();
  pending = null;
  form.hidden = withdraw.hidden = true;
  check.checked = false;
  agree.disabled = true;
}

async function update(decision = null) {
  resetControls();
  status.textContent = t('同意状況を確認しています…', 'Checking your consent…');
  const controller = new AbortController();
  pending = controller;
  try {
    const { data: { session }, error } = await account.auth.getSession();
    if (controller.signal.aborted) return;
    if (error || !session) {
      status.textContent = t('My J-Connectでログインしてください。', 'Please sign in to My J-Connect.');
      return;
    }
    const result = await account.rpc(session, 'my_jconnect_save_analytics_consent', {
      decision, policy: decision === true ? version : null
    }, AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]));
    if (controller.signal.aborted) return;
    form.hidden = result.consented || !result.enabled;
    withdraw.hidden = !result.consented;
    if (result.consented) status.textContent = t('保存記事の集計に同意しています。', 'You have agreed to saved article analytics.');
    else if (!result.enabled) status.textContent = t('保存記事の集計は現在無効です。', 'Saved article analytics is currently disabled.');
    else status.textContent = t('保存記事の集計には同意していません。', 'You have not agreed to saved article analytics.');
  } catch {
    if (!controller.signal.aborted) {
      status.textContent = t('同意状況を確認できませんでした。時間をおいて開き直してください。',
        'We could not confirm your consent. Please reopen this page in a moment.');
    }
  }
}

check.addEventListener('change', () => { agree.disabled = !check.checked; });
form.addEventListener('submit', event => {
  event.preventDefault();
  if (check.checked && !form.hidden) void update(true);
});
withdraw.addEventListener('click', () => { if (!withdraw.hidden) void update(false); });
addEventListener('pagehide', resetControls);
addEventListener('pageshow', event => { if (account && event.persisted) void update(); });

try {
  if (window.top !== window.self) throw new Error('Embedded page');
  account = await connectAccount();
  if (!account) throw new Error('Missing configuration');
  let currentUser;
  account.auth.onAuthStateChange((_event, session) => {
    const user = session?.user.id ?? null;
    if (currentUser === user) return;
    currentUser = user;
    resetControls();
    // The SDK holds its auth lock until this callback returns.
    setTimeout(() => { void update(); }, 0);
  });
} catch {
  status.textContent = t('集計設定に接続できません。', 'Unable to connect to analytics settings.');
}
