/* J-Connect AIチャット（全ページ右下のウィジェット）
 * - 初めての訪問では小さなランチャーだけを表示
 * - 最小化・開いた状態は localStorage に保存し、ほかのページでも同じ状態にする
 * - 会話はこのタブの間だけ sessionStorage に残す（ページを移っても続きから）
 * - 回答は既存のAIツールAPI（chat アクション）を使い、J-Connectの記事をもとに答える
 * AIの出力は必ず textContent で表示し、HTML として解釈しない。
 */
(function (window, document) {
  'use strict';
  if (window.__jcChatWidget) return;
  window.__jcChatWidget = true;

  var VERSION = '20261202b';
  var STATE_KEY = 'jcChatWidgetState';   // 'open' | 'min'
  var SIZE_KEY = 'jcChatWidgetSize';    // 'large' | 'compact'
  var LOG_KEY = 'jcChatWidgetLog';
  var QUOTA_KEY = 'jcChatWidgetQuota';
  var CONSENT_KEY = 'jcChatWidgetConsent';
  var DAILY_MAX = 30;                    // 1つのブラウザで1日に送れる質問の数
  var TOOLS_URL = "/germany/en/tools/";
  var TOOLS = [
    { url: "/germany/en/tools/letter-explainer/", icon: '✉️', name: "Explain a letter", re: /手紙|書類|通知書|郵便|Brief|請求書|督促|Mahnung|Bescheid|届いた/i },
    { url: "/germany/en/tools/ask/", icon: '💬', name: "Ask J-Connect", re: null },
    { url: "/germany/en/tools/write/", icon: '✍️', name: "Write a letter or email", re: /メール|返信|文面|書いてほしい|書き方を教えて|連絡したい|キャンセルしたい/ },
    { url: "/germany/en/tools/navi/", icon: '🧭', name: "Paperwork guide", re: /手続き|引っ越し|引越|出産|やること|チェックリスト|到着|帰国/ },
    { url: "/germany/en/tools/form-helper/", icon: '📝', name: "Fill in a form", re: /申請書|記入|フォーム|Formular|Antrag|用紙/i },
    { url: "/germany/en/tools/conversation/", icon: '🗣️', name: "Conversation practice", re: /練習|会話|電話で|話す|発音/ }
  ];
  var GENERAL_CHIPS = [
    "How do I register my address (Anmeldung)?",
    "I received a letter in German",
    "How do I book a medical appointment?",
    "What is the broadcasting contribution (Rundfunkbeitrag)?",
    "What should I check when renewing a residence permit?",
    "I’d like to practise German"
  ];

  // ---------- 保存（使えない環境でも動くように） ----------
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* noop */ } }
  function ssGet(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) { /* noop */ } }
  // 会話はブラウザ内に24時間だけ残す（別タブ・ほかのページでも続きから。リセットで消える）
  var LOG_TTL = 24 * 60 * 60 * 1000;
  var PENDING_KEY = 'jcChatWidgetPending';
  function loadLog() {
    try {
      var o = JSON.parse(lsGet(LOG_KEY) || 'null');
      if (!o || !Array.isArray(o.m) || Date.now() - (o.t || 0) > LOG_TTL) {
        // 以前の版はタブ内（sessionStorage）に保存していた
        var old = JSON.parse(ssGet(LOG_KEY) || '[]');
        return Array.isArray(old) ? old.slice(-24) : [];
      }
      return o.m.slice(-24);
    } catch (e) { return []; }
  }
  function saveLog() { lsSet(LOG_KEY, JSON.stringify({ t: Date.now(), m: log.slice(-24) })); }
  function getPending() { try { var p = JSON.parse(lsGet(PENDING_KEY) || 'null'); return p && Date.now() - p.t < 5 * 60 * 1000 ? p : null; } catch (e) { return null; } }
  function setPending(q, context) { if (q) lsSet(PENDING_KEY, JSON.stringify({ q: q, context: context || null, t: Date.now() })); else { try { window.localStorage.removeItem(PENDING_KEY); } catch (e) { /* noop */ } } }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function quotaLeft() {
    var q = {}; try { q = JSON.parse(lsGet(QUOTA_KEY) || '{}'); } catch (e) { q = {}; }
    return q.d === today() ? Math.max(0, DAILY_MAX - (q.n || 0)) : DAILY_MAX;
  }
  function useQuota() {
    var q = {}; try { q = JSON.parse(lsGet(QUOTA_KEY) || '{}'); } catch (e) { q = {}; }
    if (q.d !== today()) q = { d: today(), n: 0 };
    q.n = (q.n || 0) + 1; lsSet(QUOTA_KEY, JSON.stringify(q));
  }

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'hidden') n.hidden = Boolean(attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    if (text != null) n.textContent = text;
    return n;
  }
  function svg(markup) { var s = document.createElement('span'); s.className = 'jcw-ico'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = markup; return s; }
  var ROBOT = '<svg viewBox="0 0 32 32" width="100%" height="100%" fill="none"><line x1="16" y1="3.5" x2="16" y2="7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="3.2" r="2" fill="currentColor"/><rect x="5" y="8" width="22" height="17" rx="6" fill="currentColor" opacity=".18"/><rect x="5" y="8" width="22" height="17" rx="6" stroke="currentColor" stroke-width="2"/><circle cx="11.5" cy="15.5" r="2.3" fill="currentColor"/><circle cx="20.5" cy="15.5" r="2.3" fill="currentColor"/><path d="M12 20.5c2.4 1.6 5.6 1.6 8 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M2.5 14v5M29.5 14v5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  var MINUS = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var RESET = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SEND = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M4 12l16-8-6 16-2.5-6.5L4 12z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>';
  var GRID = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none"><rect x="3.5" y="3.5" width="7" height="7" rx="2" stroke="currentColor" stroke-width="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2" stroke="currentColor" stroke-width="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2" stroke="currentColor" stroke-width="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2" stroke="currentColor" stroke-width="2"/></svg>';
  var EXPAND = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none"><path d="M14 4h6v6M20 4l-6 6M10 20H4v-6M4 20l6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CONTRACT = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none"><path d="M20 4l-6 6h6M14 4v6M4 20l6-6H4M10 20v-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // ---------- 必要になったときだけ読み込む ----------
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = reject; document.head.appendChild(s);
    });
  }
  var jcaiPromise = null;
  function ensureJCAI() {
    if (window.JCAI) return Promise.resolve(window.JCAI);
    if (!jcaiPromise) {
      jcaiPromise = (window.JCONNECT_DATA_SOURCES ? Promise.resolve() : loadScript('/assets/js/data-sources.js'))
        .then(function () { return window.JCAI ? null : loadScript("/assets/js/en/jc-ai-tools.js?v=20261116d"); })
        .then(function () { return window.JCAI; })
        .catch(function () { jcaiPromise = null; return null; });
    }
    return jcaiPromise;
  }

  // ---------- 状態 ----------
  var log = loadLog();
  var root, launcher, panel, body, input, form, sendBtn, quotaNote, sizeBtn;
  var busy = false;
  var history = [];
  log.forEach(function (m) { if (m.role === 'user' || m.role === 'ai') history.push({ role: m.role === 'ai' ? 'assistant' : 'user', text: (m.role === 'user' ? contextualQuestion(m.text, m.article) : String(m.text || '')).slice(0, 1200) }); });

  function isArticlePage() { return !!document.querySelector('main .article-body'); }
  function pageTitle() { var h = document.querySelector('main h1'); return (h ? h.textContent : document.title).trim().replace(/\s+/g, ' '); }
  function pageText(focusId) {
    var b = document.querySelector('main .article-body'); if (!b) return '';
    var c = b.cloneNode(true);
    c.querySelectorAll('script,style,nav,.article-experience-invite,.letter-tool-cta,.jc-table-scroll-hint').forEach(function (n) { n.remove(); });
    var sections = [], current = '';
    Array.from(c.children).forEach(function (node) {
      if (node.tagName === 'H2' && current) { sections.push(current); current = ''; }
      current += (node.innerText || node.textContent || '').trim() + '\n';
    });
    if (current.trim()) sections.push(current);
    var full = sections.join('\n').trim() || (c.textContent || '').trim();
    if (full.length <= 7000) return full;

    // 後半にあるFAQの質問も、該当する本文を優先して渡す。
    var focus = Array.from(c.querySelectorAll('h2,h3,h4')).find(function (heading) { return heading.id === focusId; });
    var excerpt = '';
    if (focus) {
      var level = Number(focus.tagName.slice(1));
      for (var node = focus; node; node = node.nextElementSibling) {
        if (node !== focus && /^H[234]$/.test(node.tagName) && Number(node.tagName.slice(1)) <= level) break;
        excerpt += (node.innerText || node.textContent || '').trim() + '\n';
      }
      excerpt = excerpt.slice(0, 2500).trim() + '\n\n';
    }
    // 長い記事は先頭だけでなく各章を含めた要約用の素材にする。
    var room = 7000 - excerpt.length;
    var perSection = Math.max(1, Math.floor((room - sections.length) / Math.max(1, sections.length)));
    var sample = sections.map(function (section) { return section.trim().slice(0, perSection); }).join('\n\n');
    return (excerpt + (sample || full)).slice(0, 7000);
  }

  function articleContext(focusId, summary) {
    return isArticlePage() ? { title: pageTitle(), url: location.pathname, text: pageText(focusId), summary: !!summary } : null;
  }

  function articleRef(context) { return context ? { title: context.title, url: context.url } : null; }
  function contextualQuestion(q, context) {
    if (!context) return String(q || '');
    return "Reference article: “" + context.title + "”. Question: " + q;
  }

  function articleQuestions() {
    var headings = Array.from(document.querySelectorAll('main .article-body h2, main .article-body h3, main .article-body h4'));
    var isEnglish = document.documentElement.lang === 'en';
    var englishSupportingHeading = /^(?:(?:summary|contents|references?|sources?)$|(?:official (?:information|sources|guidance)|related (?:articles|links|guides)|photo credits?)\b)/i;
    var main = [], faq = [], inFaq = false;
    headings.forEach(function (heading, index) {
      var title = heading.textContent.trim().replace(/\s+/g, ' ').replace(/^Q\s*(?:[.．:：]|\d+[.．:：]?)\s*/i, '');
      var isEnglishFaqHeading = isEnglish && heading.tagName === 'H2' && /\bfrequently asked questions\b/i.test(title);
      if (heading.tagName === 'H2') inFaq = isEnglishFaqHeading || /よくある|FAQ|Q\s*[&＆]\s*A/i.test(title);
      var isSupportingHeading = (isEnglish && englishSupportingHeading.test(title)) ||
        /^(まとめ|結論|まず結論|目次|概要|はじめに|公式情報|参考|出典|関連記事|関連リンク|編集部|更新履歴|免責|よくある|FAQ|Q\s*[&＆]\s*A)/i.test(title);
      if (!title || title.length > 70 || isEnglishFaqHeading || isSupportingHeading) return;
      if (index === 0 && (title.length > 25 || /[｜|]/.test(title))) return;
      var practical = /違い|比較|料金|費用|いくら|保険料|家族|子ども|条件|必要|期限|方法|手順|持ち物|予約|アクセス|行き方|選び方|注意|どう|どこ|なぜ/.test(title);
      var question = /[？?]$/.test(title) ? title : /(?:ですか|ますか|でしょうか|か)$/.test(title) ? title + "?" :
        /(?:違い|料金|費用|条件|期限|方法|手順|持ち物|アクセス|行き方|選び方|注意点)$/.test(title) ? title + "?" : "Tell me about “" + title + "”?";
      var item = { text: question, id: heading.id, score: (practical ? 2 : 0) + (/[？?]|ですか$|ますか$|か$/.test(title) ? 1 : 0) + (/違い|比較/.test(title) ? 2 : 0) };
      if (inFaq) faq.push(item);
      else if (heading.tagName === 'H2') main.push(item);
    });
    main.sort(function (a, b) { return b.score - a.score; });
    faq.sort(function (a, b) { return b.score - a.score; });
    var candidates = main.slice(0, 1).concat(faq, main.slice(1));
    return candidates.filter(function (q, i) { return candidates.findIndex(function (p) { return p.text === q.text; }) === i; }).slice(0, 3);
  }

  // ---------- 画面 ----------
  function build() {
    if (!document.querySelector('link[data-jcw-css]')) {
      var css = el('link', { rel: 'stylesheet', href: '/assets/css/jc-chat-widget.css?v=' + VERSION, 'data-jcw-css': '' });
      document.head.appendChild(css);
    }
    root = el('div', { class: 'jcw', id: 'jcChatWidget' });

    launcher = el('button', { type: 'button', class: 'jcw-launcher', 'aria-label': "Open AI chat", 'aria-expanded': 'false', 'aria-controls': 'jcwPanel' });
    launcher.appendChild(svg(ROBOT));
    launcher.addEventListener('click', function () { setOpen(panel.hidden, true); });

    panel = el('section', { class: 'jcw-panel', id: 'jcwPanel', role: 'dialog', 'aria-modal': 'false', 'aria-label': "J-Connect AI assistant", hidden: true });
    var head = el('div', { class: 'jcw-head' });
    var av = el('span', { class: 'jcw-avatar' }); av.appendChild(svg(ROBOT));
    var ttl = el('div', { class: 'jcw-title' });
    ttl.appendChild(el('strong', null, 'J-Connect AI'));
    ttl.appendChild(el('span', null, isArticlePage() ? "Ask about this article" : "Ask about life in Germany"));
    var hb = el('div', { class: 'jcw-head-btns' });
    var toolsLink = el('a', { class: 'jcw-head-link', href: TOOLS_URL, 'aria-label': "All AI tools", title: "All AI tools" });
    if (isArticlePage()) toolsLink.classList.add('jcw-head-link-compact');
    toolsLink.appendChild(svg(GRID)); toolsLink.appendChild(el('span', null, "All AI tools"));
    var resetBtn = el('button', { type: 'button', class: 'jcw-icon-btn', 'aria-label': "Start a new conversation", title: "New conversation" });
    resetBtn.appendChild(svg(RESET));
    resetBtn.addEventListener('click', resetChat);
    sizeBtn = el('button', { type: 'button', class: 'jcw-icon-btn jcw-size-btn' });
    sizeBtn.addEventListener('click', function () { setSize(!root.classList.contains('jcw-large'), true); });
    var minBtn = el('button', { type: 'button', class: 'jcw-icon-btn', 'aria-label': "Minimise the chat", title: "Minimise" });
    minBtn.appendChild(svg(MINUS));
    minBtn.addEventListener('click', function () { setOpen(false, true); });
    hb.appendChild(toolsLink); hb.appendChild(resetBtn); hb.appendChild(sizeBtn); hb.appendChild(minBtn);
    head.appendChild(av); head.appendChild(ttl); head.appendChild(hb);

    body = el('div', { class: 'jcw-body', 'aria-live': 'polite' });

    form = el('form', { class: 'jcw-form' });
    input = el('textarea', { class: 'jcw-input', rows: '1', maxlength: '1000', placeholder: "Enter your question (press Enter to send)", 'aria-label': "Ask the AI assistant" });
    sendBtn = el('button', { type: 'submit', class: 'jcw-send', 'aria-label': "Send" });
    sendBtn.appendChild(svg(SEND));
    form.appendChild(input); form.appendChild(sendBtn);
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
      e.preventDefault(); submit();
    });
    input.addEventListener('input', autosize);
    form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });

    var foot = el('p', { class: 'jcw-foot' });
    foot.appendChild(document.createTextNode("AI answers are for general information. Confirm important details with the relevant authority ("));
    foot.appendChild(el('a', { href: "/germany/en/privacy/#p5" }, "Privacy"));
    foot.appendChild(document.createTextNode(")"));
    quotaNote = el('p', { class: 'jcw-quota', hidden: true });

    panel.appendChild(head); panel.appendChild(body); panel.appendChild(form); panel.appendChild(quotaNote); panel.appendChild(foot);
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setOpen(false, true); launcher.focus(); } });

    root.appendChild(panel); root.appendChild(launcher);
    document.body.appendChild(root);
    setSize(lsGet(SIZE_KEY) === 'large', false);
    renderAll();
  }

  function setSize(large, byUser) {
    var atEnd = body.scrollHeight - body.scrollTop - body.clientHeight < 48;
    root.classList.toggle('jcw-large', large);
    var label = large ? "Restore the standard chat size" : "Expand the chat";
    sizeBtn.setAttribute('aria-label', label);
    sizeBtn.setAttribute('title', label);
    sizeBtn.setAttribute('aria-pressed', String(large));
    sizeBtn.replaceChildren(svg(large ? CONTRACT : EXPAND));
    if (byUser) { lsSet(SIZE_KEY, large ? 'large' : 'compact'); if (atEnd) scrollDown(); }
  }

  function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 132) + 'px'; }

  function setOpen(open, byUser) {
    // ページを移って開き直すときはアニメーションなしで、ずっと開いていたように見せる
    root.classList.toggle('jcw-restore', open && !byUser);
    panel.hidden = !open;
    root.classList.toggle('is-open', open);
    launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
    launcher.setAttribute('aria-label', open ? "Minimise AI chat" : "Open AI chat");
    if (byUser) lsSet(STATE_KEY, open ? 'open' : 'min');
    if (open) {
      if (log.length) scrollDown(); else body.scrollTop = 0; // 会話がないときは、あいさつから見せる
      if (byUser) setTimeout(function () { input.focus(); }, 60); // 自動で開いたときはフォーカスを奪わない
    }
  }

  function scrollDown() { if (body) body.scrollTop = body.scrollHeight; }

  // ---------- メッセージ ----------
  function renderProse(container, text) {
    String(text || '').split(/\n+/).forEach(function (line) {
      var t = line.trim(); if (!t) return;
      if (/^■/.test(t)) container.appendChild(el('p', { class: 'jcw-h' }, t.replace(/^■\s*/, '')));
      else if (/^[・\-•]/.test(t)) container.appendChild(el('p', { class: 'jcw-li' }, t.replace(/^[・\-•]\s*/, '')));
      else container.appendChild(el('p', null, t));
    });
  }
  function localLink(url) { return String(url || '').replace(/^https:\/\/j-connect-global\.com/, ''); }

  function aiRow() {
    var row = el('div', { class: 'jcw-row jcw-row-ai' });
    var av = el('span', { class: 'jcw-mini-av' }); av.appendChild(svg(ROBOT));
    var b = el('div', { class: 'jcw-msg jcw-msg-ai' });
    row.appendChild(av); row.appendChild(b);
    return { row: row, bubble: b };
  }

  function renderGreeting() {
    var r = aiRow();
    r.bubble.appendChild(el('p', { class: 'jcw-hello' }, "Hello! I’m J-Connect’s AI assistant."));
    r.bubble.appendChild(el('p', null, "Ask about paperwork, everyday life or learning German. I use J-Connect articles to help answer your questions."));
    var tl = el('a', { class: 'jcw-tools-btn', href: TOOLS_URL });
    tl.appendChild(svg(GRID)); tl.appendChild(el('span', null, "Explore all six free AI tools"));
    r.bubble.appendChild(tl);
    var grid = el('div', { class: 'jcw-tools' });
    TOOLS.forEach(function (t) {
      var a = el('a', { class: 'jcw-tool', href: t.url });
      a.appendChild(el('span', { class: 'jcw-tool-ico', 'aria-hidden': 'true' }, t.icon));
      a.appendChild(el('span', null, t.name));
      grid.appendChild(a);
    });
    r.bubble.appendChild(grid);
    body.appendChild(r.row);

    var chips = el('div', { class: 'jcw-chips', role: 'group', 'aria-label': "Common questions" });
    GENERAL_CHIPS.forEach(function (q) {
      var c = el('button', { type: 'button', class: 'jcw-chip' }, q);
      c.addEventListener('click', function () { ask(q); });
      chips.appendChild(c);
    });
    body.appendChild(chips);
  }

  function renderArticleHelp() {
    var card = el('section', { class: 'jcw-article-help', 'aria-label': "Ask about this article" });
    card.appendChild(el('p', { class: 'jcw-article-label' }, "Explore this article"));
    card.appendChild(el('p', { class: 'jcw-article-title' }, pageTitle()));
    var summary = el('button', { type: 'button', class: 'jcw-article-summary' }, "Summarise in three lines");
    summary.addEventListener('click', function () { ask("Summarise this article in three lines", articleContext(null, true)); });
    card.appendChild(summary);
    var questions = articleQuestions();
    if (questions.length) {
      card.appendChild(el('p', { class: 'jcw-article-caption' }, "Questions about this article"));
      questions.forEach(function (q) {
        var btn = el('button', { type: 'button', class: 'jcw-article-question' }, q.text);
        btn.addEventListener('click', function () { ask(q.text, articleContext(q.id)); });
        card.appendChild(btn);
      });
    }
    body.appendChild(card);
  }

  function renderUser(text, article) {
    var row = el('div', { class: 'jcw-row jcw-row-user' });
    var bubble = el('div', { class: 'jcw-msg jcw-msg-user' });
    if (article && article.url !== location.pathname) bubble.appendChild(el('span', { class: 'jcw-user-context' }, article.title));
    bubble.appendChild(document.createTextNode(text));
    row.appendChild(bubble);
    body.appendChild(row);
  }

  function toolSuggestion(text) {
    for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].re && TOOLS[i].re.test(text)) return TOOLS[i];
    return null;
  }

  // AIから利用者への質問（「〜お持ちですか？」など）は、押して送る候補として不自然なので出さない
  var ASKS_USER = /あなた|お持ちですか|受けていますか|ご存じですか|ご存知ですか|されていますか|されましたか|予定ですか|何年ですか/;
  function userFollowUps(list) { return (list || []).filter(function (q) { return q && !ASKS_USER.test(String(q).trim()); }); }

  function renderAi(m) {
    var r = aiRow();
    var prose = el('div', { class: 'jcw-prose' });
    renderProse(prose, m.text);
    r.bubble.appendChild(prose);
    if (m.sources && m.sources.length) {
      var box = el('div', { class: 'jcw-sources' });
      box.appendChild(el('p', { class: 'jcw-sources-h' }, m.basis ? "Articles used in this answer" : "Related articles"));
      m.sources.slice(0, 4).forEach(function (s) { box.appendChild(el('a', { href: localLink(s.url) }, s.title || s.url)); });
      r.bubble.appendChild(box);
    }
    if (m.web && m.web.length) {
      var wbox = el('div', { class: 'jcw-sources' });
      wbox.appendChild(el('p', { class: 'jcw-sources-h' }, "External sources found through web search"));
      m.web.slice(0, 5).forEach(function (w) {
        if (/^https:\/\//.test(w.url)) wbox.appendChild(el('a', { href: w.url, target: '_blank', rel: 'noopener noreferrer' }, w.title || w.url));
      });
      r.bubble.appendChild(wbox);
    }
    if (m.low) r.bubble.appendChild(el('p', { class: 'jcw-note' }, "Some details could not be verified using J-Connect articles. Check them with the relevant authority."));
    if (m.tool) {
      var t = TOOLS.filter(function (x) { return x.url === m.tool; })[0];
      if (t) {
        var card = el('a', { class: 'jcw-toolcard', href: t.url });
        card.appendChild(el('span', { class: 'jcw-tool-ico', 'aria-hidden': 'true' }, t.icon));
        var tx = el('span'); tx.appendChild(el('strong', null, t.name)); tx.appendChild(el('span', null, "Suggested tool"));
        card.appendChild(tx);
        r.bubble.appendChild(card);
      }
    }
    if (m.copyable !== false && m.text && !m.local) {
      var copy = el('button', { type: 'button', class: 'jcw-copy' }, "Copy");
      copy.addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(m.text).then(function () { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy"; }, 1800); });
      });
      r.bubble.appendChild(copy);
    }
    body.appendChild(r.row);
    var follow = userFollowUps(m.follow);
    if (follow.length) {
      var chips = el('div', { class: 'jcw-chips' });
      follow.slice(0, 3).forEach(function (q) {
        var c = el('button', { type: 'button', class: 'jcw-chip' }, q);
        c.addEventListener('click', function () { ask(q, m.article || undefined); });
        chips.appendChild(c);
      });
      body.appendChild(chips);
    }
  }

  function renderAll() {
    body.textContent = '';
    if (!isArticlePage()) renderGreeting();
    log.forEach(function (m) { if (m.role === 'user') renderUser(m.text, m.article); else renderAi(m); });
    if (isArticlePage()) renderArticleHelp();
    updateQuota();
  }

  function updateQuota() {
    var left = quotaLeft();
    quotaNote.hidden = left > 5;
    quotaNote.textContent = left ? "Questions remaining today: " + left + "." : "You have reached today’s question limit. Try again tomorrow. The other AI tools are still available.";
  }

  function resetChat() {
    log = []; history = []; setPending(null); saveLog(); try { window.sessionStorage.removeItem(LOG_KEY); } catch (e) { /* noop */ } renderAll(); input.focus();
  }

  function push(m) { log.push(m); saveLog(); }

  // よくある依頼は、AIを呼ばずにツールを案内する
  function localAnswer(q) {
    if (q === "I received a letter in German") {
      return { role: 'ai', local: true, text: "Upload a photo or PDF of the letter for an explanation in Japanese of what it means, any deadlines and what to do next. Cover your name and address first.", tool: "/germany/en/tools/letter-explainer/", follow: ["What should I do if I receive a payment reminder (Mahnung)?", "What happens if I ignore a letter from a public authority?"] };
    }
    if (q === "I’d like to practise German") {
      return { role: 'ai', local: true, text: "Practise a call with a doctor’s office, a public authority or your landlord. The AI gives feedback on your wording and can read it aloud. For vocabulary and phrases, explore Learning German.", tool: "/germany/en/tools/conversation/", sources: [{ title: "Learn German with J-Connect", url: "/germany/en/learn-german/" }], follow: ["What German phrases are useful at a medical appointment?"] };
    }
    return null;
  }

  function typingRow() {
    var r = aiRow();
    r.row.classList.add('jcw-typing');
    r.bubble.setAttribute('aria-label', "Preparing your answer");
    for (var i = 0; i < 3; i++) r.bubble.appendChild(el('span', { class: 'jcw-dot' }));
    body.appendChild(r.row); scrollDown();
    return r.row;
  }

  function ask(q, context) { if (!busy) { input.value = q; submit(context); } }

  function askConsent(q, context) {
    var r = aiRow();
    r.row.classList.add('jcw-consent');
    r.bubble.appendChild(el('p', { class: 'jcw-h' }, "Before you send your question"));
    var p = el('p');
    p.appendChild(document.createTextNode("Your question will be sent to OpenAI in the United States to generate an answer. J-Connect does not store it. Leave out personal details such as names, addresses and identification numbers ("));
    p.appendChild(el('a', { href: "/germany/en/privacy/#p5" }, "Privacy policy"));
    p.appendChild(document.createTextNode(")."));
    r.bubble.appendChild(p);
    var ok = el('button', { type: 'button', class: 'jcw-tools-btn jcw-consent-btn' }, "Agree and send");
    ok.addEventListener('click', function () {
      lsSet(CONSENT_KEY, 'yes');
      r.row.remove();
      sendToAi(q, context);
    });
    r.bubble.appendChild(ok);
    body.appendChild(r.row); scrollDown();
    ok.focus();
  }

  async function submit(context) {
    var q = input.value.trim();
    if (!q || busy) return;
    if (q.length < 3) { q = q + "?"; }
    if (context === undefined) context = articleContext();
    input.value = ''; autosize();
    renderUser(q, context); push({ role: 'user', text: q, article: articleRef(context) }); scrollDown();

    var local = localAnswer(q);
    if (local) { renderAi(local); push(local); scrollDown(); return; }
    if (lsGet(CONSENT_KEY) !== 'yes') { body.querySelectorAll('.jcw-consent').forEach(function (n) { n.remove(); }); askConsent(q, context); return; }
    sendToAi(q, context);
  }

  async function sendToAi(q, context) {
    if (busy) return;

    if (!quotaLeft()) {
      var m0 = { role: 'ai', local: true, text: "You have reached today’s limit of " + DAILY_MAX + " questions. Try again tomorrow. The other AI tools are still available." };
      renderAi(m0); push(m0); updateQuota(); scrollDown(); return;
    }

    busy = true; sendBtn.disabled = true;
    setPending(q, context); // ページ移動後も元の記事を使う
    var typing = typingRow();
    var result = null, found = [], sources = [];
    try {
      var J = await ensureJCAI();
      if (!J) throw new Error('load');
      if (context) sources.push({ title: context.title, url: context.url, text: context.text || await J.articleText(context.url, 7000) });
      // 記事は今の質問だけで探す。「それは？」のような短い・指示語だけの質問のときに限り、直前の質問で補う
      if (!context || !context.summary) {
        found = await J.searchArticles(q, 3);
        var lastUser = history.filter(function (h) { return h.role === 'user'; }).pop();
        if (!found.length && lastUser && (q.length < 10 || /^(それ|これ|あれ|その|この|あの|じゃあ|では)/.test(q))) {
          found = await J.searchArticles(lastUser.text + ' ' + q, 3);
        }
        found = found.filter(function (f) { return f.url !== (context ? context.url : location.pathname); }).slice(0, context ? 2 : 3);
        for (var i = 0; i < found.length; i++) {
          sources.push({ title: found[i].title, url: found[i].url, text: await J.articleText(found[i].url, context ? 3000 : 6000) });
        }
      }
      useQuota();
      result = await J.post('chat', { question: contextualQuestion(q, context), sources: sources, history: history.slice(-6) });
    } catch (e) {
      result = { ok: false, error: "The chat could not load. Reload the page and try again." };
    }
    if (leaving) return; // ページを移る途中で通信が切れた：移った先で作り直す
    setPending(null);
    typing.remove();
    busy = false; sendBtn.disabled = false;
    var m;
    if (!result || !result.ok) {
      m = { role: 'ai', local: true, text: (result && result.error) || "We couldn’t generate an answer. Please try again later.", tool: toolSuggestion(q) ? toolSuggestion(q).url : null };
    } else {
      var r = result.result || {};
      var basis = r.sources && r.sources.length;
      var tool = toolSuggestion(q);
      m = {
        role: 'ai', text: r.answer || '', basis: !!basis,
        sources: basis ? r.sources : sources.map(function (f) { return { title: f.title, url: f.url }; }),
        article: articleRef(context),
        web: r.web_sources || [],
        follow: r.follow_ups || [], low: r.confidence === 'low', tool: tool ? tool.url : null
      };
      history.push({ role: 'user', text: contextualQuestion(q, context) }, { role: 'assistant', text: String(m.text).slice(0, 1200) });
      history = history.slice(-12);
    }
    renderAi(m); push(m); updateQuota();
    // 回答の先頭が見えるようにスクロール
    var rows = body.querySelectorAll('.jcw-row-ai');
    var last = rows[rows.length - 1];
    if (last) body.scrollTop = Math.max(0, last.offsetTop - 12);
  }

  // ---------- 起動 ----------
  var leaving = false;
  window.addEventListener('pagehide', function () { leaving = true; });
  window.addEventListener('pageshow', function (e) { if (e.persisted) leaving = false; });

  // 前のページで回答を待っている途中だった質問を、このページで作り直す
  function resumePending() {
    var p = getPending();
    if (!p) return false;
    var lastMsg = log[log.length - 1];
    if (!lastMsg || lastMsg.role !== 'user' || lastMsg.text !== p.q) { setPending(null); return false; }
    setOpen(true, false);
    sendToAi(p.q, p.context || null);
    return true;
  }

  function start() {
    if (document.getElementById('jcChatWidget')) return;
    build();
    if (resumePending()) return;
    if (lsGet(STATE_KEY) === 'open') setOpen(true, false);
  }

  start();
})(window, document);
