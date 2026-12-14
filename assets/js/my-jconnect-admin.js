import { connectAccount } from './my-jconnect-private.js';

const byId = id => document.getElementById(id);
const status = byId('access-status');
const dashboard = byId('dashboard');
const filter = byId('email-filter');
const rows = byId('account-rows');
const trend = byId('trend');
const ranking = byId('ranking');
const accountTotal = byId('account-total');
const rankingStatus = byId('ranking-status');
const pageStatus = byId('page-status');
const previous = byId('previous');
const next = byId('next');
const pageSize = 25;
const formatTime = new Intl.DateTimeFormat('ja-JP', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin'
});
const textElement = (tag, text) => Object.assign(document.createElement(tag), {textContent: text});

let account;
let pending;
let offset = 0;
let query = '';

function hide({reset = false} = {}) {
  pending?.abort();
  pending = null;
  dashboard.hidden = true;
  rows.replaceChildren();
  trend.replaceChildren();
  ranking.replaceChildren();
  accountTotal.textContent = '';
  rankingStatus.textContent = '';
  pageStatus.textContent = '';
  previous.disabled = next.disabled = true;
  if (reset) {
    filter.value = query = '';
    offset = 0;
  }
}

function showOverview(overview) {
  accountTotal.textContent = overview.account_total.toLocaleString('ja-JP') + '件';
  const max = Math.max(1, ...overview.trend.map(row => row.count));
  trend.replaceChildren(...overview.trend.map(({month, count}) => {
    const item = document.createElement('li');
    const bar = Object.assign(document.createElement('progress'), {max, value: count});
    bar.setAttribute('aria-hidden', 'true');
    item.append(textElement('span', month), bar, textElement('span', String(count)));
    return item;
  }));
  rankingStatus.textContent = '現在の保存を同意したアカウント単位で集計。5件未満は非表示です。';
  if (!overview.analytics_enabled) rankingStatus.textContent = '保存ランキングは現在無効です。';
  else if (!overview.ranking.length) rankingStatus.textContent = '現在、集計に同意した5アカウント以上が保存している対象記事はありません。';
  ranking.replaceChildren(...overview.ranking.map(({canonical_path, title, minimum}) => {
    const item = document.createElement('li');
    const safePath = /^\/germany\/ja\/(living|events|learn-german)\/[a-z0-9/-]+\/$/.test(canonical_path);
    if (safePath) item.append(Object.assign(textElement('a', title), {href: canonical_path}));
    else item.append(textElement('span', title));
    item.append(document.createTextNode(` · ${minimum}〜${minimum + 4}アカウント`));
    return item;
  }));
}

function showAccounts(page) {
  rows.replaceChildren(...page.accounts.map(({email, created_at, last_sign_in_at}) => {
    const row = document.createElement('tr');
    row.append(textElement('td', email || '—'),
      textElement('td', created_at ? formatTime.format(new Date(created_at)) : '—'),
      textElement('td', last_sign_in_at ? formatTime.format(new Date(last_sign_in_at)) : '—'));
    return row;
  }));
  pageStatus.textContent = page.accounts.length ? `${offset + 1}〜${offset + page.accounts.length}件` : '該当する登録者はいません。';
  previous.disabled = offset === 0;
  next.disabled = !page.has_more;
}

async function refresh({keepVisible = false} = {}) {
  if (!account || document.hidden) return;
  if (!keepVisible) hide();
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  previous.disabled = next.disabled = true;
  status.textContent = 'アクセス権を確認しています…';
  try {
    const { data: { session }, error } = await account.auth.getSession();
    if (controller.signal.aborted) return;
    if (error || !session) {
      hide({reset: true});
      status.textContent = 'My J-Connectで管理者アカウントにログインしてください。';
      return;
    }
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    const [overview, page] = await Promise.all([
      account.rpc(session, 'my_jconnect_admin_overview', {}, signal),
      account.rpc(session, 'my_jconnect_admin_accounts', {email_query: query, page_offset: offset}, signal)
    ]);
    if (controller.signal.aborted || document.hidden) return;
    showOverview(overview);
    showAccounts(page);
    status.textContent = '';
    dashboard.hidden = false;
  } catch (error) {
    if (controller.signal.aborted) return;
    hide({reset: error.status === 401 || error.status === 403});
    status.textContent = error.status === 401 || error.status === 403
      ? '管理者権限のある有効なセッションが必要です。'
      : 'ダッシュボードを読み込めませんでした。時間をおいて開き直してください。';
  }
}

byId('account-search').addEventListener('submit', event => {
  event.preventDefault();
  query = filter.value.trim();
  offset = 0;
  void refresh({keepVisible: true});
});
previous.addEventListener('click', () => {
  offset = Math.max(0, offset - pageSize);
  void refresh({keepVisible: true});
});
next.addEventListener('click', () => {
  offset += pageSize;
  void refresh({keepVisible: true});
});
addEventListener('pagehide', () => hide({reset: true}));
addEventListener('pageshow', event => { if (event.persisted) void refresh(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hide();
  else void refresh();
});

try {
  if (window.top !== window.self) throw new Error('Embedded page');
  account = await connectAccount();
  if (!account) throw new Error('Missing configuration');
  let currentUser;
  account.auth.onAuthStateChange((_event, session) => {
    const user = session?.user.id ?? null;
    if (user === currentUser) return;
    currentUser = user;
    hide({reset: true});
    // The SDK holds its auth lock until this callback returns.
    setTimeout(() => { void refresh(); }, 0);
  });
  setInterval(() => { if (!dashboard.hidden) void refresh({keepVisible: true}); }, 60000);
} catch {
  status.textContent = '管理ダッシュボードに接続できません。';
}
