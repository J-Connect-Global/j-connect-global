import {owner, readPhoto, writePhoto} from '/assets/js/my-sync-store.js';
import {mountAppearance} from '/assets/js/appearance/settings.mjs';

const english = document.documentElement.lang === 'en';
const t = (ja, en) => english ? en : ja;
const make = (tag, attrs = {}, text) => {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  if (text !== undefined) element.textContent = text;
  return element;
};
const button = (text, attrs = {}) => make('button', {type:'button', ...attrs}, text);
const person = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0Z');
  svg.append(path);
  return svg;
};

async function preparePhoto(file) {
  if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10000000) throw new Error('Photo format');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 40000000) throw new Error('Photo size');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 144;
    const context = canvas.getContext('2d');
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 144, 144);
    context.drawImage(image, (image.naturalWidth-side)/2, (image.naturalHeight-side)/2, side, side, 0, 0, 144, 144);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}

export function initProfile({myUrl, ensureSync, exportData, importData}) {
  const actions = document.querySelector('.site-header .header-actions');
  if (!actions) return () => {};
  const profile = make('div', {class:'jcr-profile'});
  const trigger = button('', {class:'jcr-profile-trigger', 'aria-expanded':'false', 'aria-controls':'jcr-profile-menu'});
  const avatar = make('span', {class:'jcr-profile-avatar', 'aria-hidden':'true'});
  const dot = make('span', {class:'jcr-profile-dot', hidden:''});
  trigger.append(avatar, dot);
  const menu = make('div', {class:'jcr-profile-menu', id:'jcr-profile-menu', role:'group', 'aria-label':t('アカウントメニュー','Account menu'), hidden:''});
  const identity = make('div', {class:'jcr-profile-identity'});
  const accountState = make('strong');
  const accountEmail = make('small');
  identity.append(accountState, accountEmail);
  const signIn = button(t('ログイン・新規登録', 'Sign in / create account'));
  const settings = button(t('プロフィール設定', 'Profile settings'), {hidden:''});
  const appearance = button(t('見た目の設定', 'Appearance'));
  const my = make('a', {href:myUrl}, 'My J-Connect');
  const logout = button(t('ログアウト', 'Sign out'), {'data-logout':'', hidden:''});
  const menuItem = (icon, item) => {
    const emoji = make('span', {'aria-hidden':'true'}, icon);
    item.prepend(emoji);
    return item;
  };
  menu.append(identity, menuItem('🔑', signIn), menuItem('👤', settings), menuItem('⭐', my), menuItem('🎨', appearance), menuItem('🚪', logout));
  profile.append(trigger, menu);
  actions.append(profile);

  const dialog = make('dialog', {class:'jcr-profile-dialog', 'aria-labelledby':'jcr-profile-title'});
  const head = make('header');
  const title = make('h2', {id:'jcr-profile-title'}, t('プロフィール設定','Profile settings'));
  const close = button('×', {class:'jcr-dialog-close', 'aria-label':t('閉じる','Close')});
  head.append(title, close);
  const accountPanel = make('section', {class:'jcr-profile-panel', 'data-profile-panel':''});
  const photoPanel = make('div', {class:'jcr-profile-photo-settings', hidden:''});
  const photoPreview = make('span', {class:'jcr-profile-preview', 'aria-hidden':'true'});
  const photoControls = make('div');
  const photoLabel = make('label', {for:'jcr-profile-photo', class:'jcr-secondary'}, t('プロフィール写真を選択','Choose profile photo'));
  const photoInput = make('input', {id:'jcr-profile-photo', class:'jcr-sr', type:'file', accept:'image/jpeg,image/png,image/webp'});
  const removePhoto = button(t('写真を削除','Remove photo'), {class:'jcr-secondary'});
  const photoStatus = make('p', {class:'jcr-muted', role:'status'});
  photoControls.append(photoLabel, photoInput, removePhoto, make('p', {class:'jcr-muted'}, t('任意・非公開。JPG、PNG、WebP（10 MBまで）。','Optional and private. JPG, PNG or WebP (up to 10 MB).')), photoStatus);
  photoPanel.append(photoPreview, photoControls);

  const box = make('div', {class:'jcr-account jcr-profile-account', 'data-jcr-account':'', 'aria-label':t('保存と同期','Storage and sync')});
  const heading = make('strong', {}, t('このブラウザに保存','Saved in this browser'));
  const info = make('p', {'data-account-info':''}, t('登録不要で保存記事とチェックリストを管理できます。','Save articles and manage checklists without registering.'));
  const privacy = make('a', {href:myUrl.replace(/my\/$/,'privacy/#my-sync')}, t('データの取り扱い','How we use your data'));
  const status = make('p', {role:'status', 'aria-live':'polite'});
  const signin = make('div', {'data-signin':'', hidden:''});
  const consent = make('label');
  consent.append(make('input', {type:'checkbox', 'data-sync-consent':''}), document.createTextNode(t(' 医療・妊娠に関する保存項目を含め、自分のデータの端末間同期に同意します。',' I agree to sync my data across devices, including saved items about health or pregnancy.')));
  const google = button(t('Googleでログイン','Sign in with Google'), {class:'jcr-primary', 'data-login':'', disabled:''});
  const emailForm = make('form', {'data-email-otp':'', hidden:''});
  const emailLabel = make('label', {for:'jcr-otp-email'}, t('メールアドレス','Email address'));
  const email = make('input', {id:'jcr-otp-email', type:'email', autocomplete:'email', required:'', maxlength:'254', 'data-otp-email':''});
  const send = make('button', {type:'submit', class:'jcr-primary', 'data-otp-send':'', disabled:''}, t('確認コードを送信','Send verification code'));
  const codeFields = make('div', {'data-otp-code-fields':'',hidden:''});
  const code = make('input', {id:'jcr-otp-code', type:'text', inputmode:'numeric', autocomplete:'one-time-code', pattern:'[0-9]{6}(?:[0-9]{2})?', maxlength:'8', 'data-otp-code':''});
  codeFields.append(make('p', {class:'jcr-muted'}, t('メールに届いた確認コードを入力してください。','Enter the verification code sent to your email.')), make('label', {for:'jcr-otp-code'}, t('確認コード','Verification code')), code,
    make('button', {type:'submit',class:'jcr-primary','data-otp-verify':'',disabled:''},t('確認してログイン','Verify and sign in')),
    button(t('再送信','Resend code'), {class:'jcr-secondary','data-otp-resend':'',disabled:''}),
    button(t('メールアドレスを変更','Change email address'), {class:'jcr-secondary','data-otp-change':''}));
  emailForm.append(make('p', {class:'jcr-otp-divider'}, t('またはメールアドレスでログイン・新規登録','Or sign in / create an account with email')), make('p',{class:'jcr-muted'},t('パスワードは不要です。','No password required.')), emailLabel, email, send, codeFields);
  signin.append(consent, google, emailForm);
  const controls = make('div', {'data-account-controls':'', hidden:''});
  controls.append(button(t('ログアウト','Sign out'), {class:'jcr-secondary', 'data-logout':''}),
    button(t('アカウント削除','Delete account'), {class:'jcr-remove', 'data-delete':''}));
  const analytics = make('a', {href:t('/assets/my-jconnect-analytics.html','/assets/my-jconnect-analytics.html?lang=en')},
    t('保存記事の集計設定','Saved article analytics settings'));
  controls.append(make('p', {class:'jcr-muted'}));
  controls.lastElementChild.append(analytics);
  box.append(heading, info, privacy, status, signin, controls);
  const data = make('details', {class:'jcr-profile-data'});
  data.append(make('summary', {}, t('データ管理','Data management')));
  const download = button(t('データをダウンロード','Download my data'), {class:'jcr-secondary', 'data-jcr-export':''});
  const restore = make('label', {for:'jcr-backup-file', class:'jcr-secondary'}, t('データを読み込む','Import data'));
  const file = make('input', {class:'jcr-sr', id:'jcr-backup-file', type:'file', accept:'.json,application/json', 'data-jcr-import':''});
  const dataStatus = make('p', {role:'status', class:'jcr-muted'});
  data.append(download, restore, file, dataStatus);
  download.addEventListener('click', () => exportData(text => { dataStatus.textContent = text; }));
  file.addEventListener('change', () => importData(file, text => { dataStatus.textContent = text; }));
  accountPanel.append(photoPanel, box, data);

  const appearancePanel = make('section', {class:'jcr-profile-panel', 'data-appearance-panel':'', hidden:''});
  const refreshTheme = mountAppearance(appearancePanel);
  dialog.append(head, accountPanel, appearancePanel);
  document.body.append(dialog);
  let session = null;
  function renderPhoto() {
    let photo = '';
    try { if (session) photo = readPhoto(); } catch { /* No accessible local data. */ }
    for (const target of [avatar, photoPreview]) {
      if (target.dataset.photo === photo && target.firstChild) continue;
      target.dataset.photo = photo;
      target.replaceChildren(photo ? make('img', {src:photo, alt:''}) : person());
    }
    removePhoto.disabled = !photo;
  }
  function setSession(next) {
    session = next;
    const signedIn = !!next;
    profile.classList.toggle('is-signed-in', signedIn);
    accountState.textContent = signedIn ? t('ログイン中','Signed in') : t('ゲスト','Guest');
    accountEmail.textContent = next?.user?.email || '';
    dot.hidden = !signedIn;
    signIn.hidden = signedIn;
    settings.hidden = !signedIn;
    logout.hidden = !signedIn;
    photoPanel.hidden = !signedIn;
    trigger.setAttribute('aria-label', signedIn ? t('プロフィール・ログイン中','Profile · signed in') : t('プロフィール・ログイン','Profile · sign in'));
    trigger.title = trigger.getAttribute('aria-label');
    renderPhoto();
  }
  function setOpen(open) {
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) document.querySelectorAll('.header-category-menu[open]').forEach(item => { item.open = false; });
  }
  let returnFocus = trigger;
  function openPanel(isAppearance, opener = trigger) {
    returnFocus = opener;
    setOpen(false);
    title.textContent = isAppearance ? t('見た目の設定','Appearance') : t('プロフィール設定','Profile settings');
    appearancePanel.hidden = !isAppearance;
    dialog.classList.toggle('jcr-appearance-dialog',isAppearance);
    accountPanel.hidden = isAppearance;
    if (isAppearance) refreshTheme(); else ensureSync();
    dialog.showModal();
  }
  trigger.addEventListener('click', () => setOpen(menu.hidden));
  signIn.addEventListener('click', () => openPanel(false));
  settings.addEventListener('click', () => openPanel(false));
  appearance.addEventListener('click', () => openPanel(true));
  document.addEventListener('click', event => {
    const opener = event.target.closest('[data-jcr-open-appearance]');
    if (!opener || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (opener.pathname !== location.pathname) return;
    event.preventDefault();
    openPanel(true, opener);
  });
  if (new URLSearchParams(location.search).get('home') === 'appearance') openPanel(true);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => returnFocus.focus({preventScroll:true}));
  document.addEventListener('pointerdown', event => { if (!profile.contains(event.target)) setOpen(false); });
  document.addEventListener('focusin', event => { if (!profile.contains(event.target)) setOpen(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { setOpen(false); trigger.focus(); } });
  window.addEventListener('jcr-personal-changed', renderPhoto);
  photoInput.addEventListener('change', async () => {
    const uid = owner(), selected = photoInput.files[0];
    if (!selected || !uid || !session) return;
    photoInput.disabled = true;
    try {
      const photo = await preparePhoto(selected);
      if (owner() !== uid) return;
      writePhoto(photo);
      renderPhoto();
      photoStatus.textContent = t('写真を保存しました。','Photo saved.');
    } catch { photoStatus.textContent = t('写真を保存できませんでした。対応する画像を選んでください。','Could not save your photo. Choose a supported image.'); }
    finally { photoInput.disabled = false; photoInput.value = ''; }
  });
  removePhoto.addEventListener('click', () => {
    try { writePhoto(''); renderPhoto(); photoStatus.textContent = t('写真を削除しました。','Photo removed.'); }
    catch { photoStatus.textContent = t('写真を削除できませんでした。','Could not remove your photo.'); }
  });
  setSession(null);
  return setSession;
}
