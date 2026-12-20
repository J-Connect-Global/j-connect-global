/* J-Connect AIツール共通スクリプト
 * - AI API（Apps Script）への送信
 * - サイト内記事の検索と本文取得（Q&A・手続きナビで使う）
 * - フィードバック欄（既存のお問い合わせ窓口に送信）
 * AIの出力は必ず textContent で表示し、HTML として解釈しない。
 */
(function (window, document) {
  'use strict';

  var sources = window.JCONNECT_DATA_SOURCES || {};
  var ENDPOINT = sources.letterExplainerEndpoint || '';
  var CONTACT_ENDPOINT = sources.directoryDataEndpoint || '';
  var pageStartedAt = Date.now();

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === 'class') node.className = attrs[key];
      else if (key === 'hidden') node.hidden = Boolean(attrs[key]);
      else node.setAttribute(key, attrs[key]);
    });
    if (text != null) node.textContent = text;
    return node;
  }

  function status(box, kind, message) {
    if (!box) return;
    box.className = message ? 'status-box show status-' + kind : 'status-box';
    box.textContent = message || '';
  }

  async function post(action, fields) {
    if (!ENDPOINT) return { ok: false, error: "This tool is being prepared." };
    var data = new FormData();
    data.append('action', action);
    if (action === 'chat') {
      data.append('locale', document.documentElement.lang === 'en' ? 'en' : 'ja');
    }
    data.append('consent', 'yes');
    data.append('website', '');
    data.append('form_started_at', String(Math.min(pageStartedAt, Date.now() - 3000)));
    Object.keys(fields || {}).forEach(function (key) {
      var value = fields[key];
      // The existing deployment also accepts fully qualified J-Connect citations.
      if (action === 'chat' && key === 'sources' && Array.isArray(value) && document.documentElement.lang === 'en') {
        value = value.map(function (source) {
          return /^\/germany\/en\//.test(source.url)
            ? Object.assign({}, source, {url: 'https://j-connect-global.com' + source.url}) : source;
        });
      }
      data.append(key, typeof value === 'string' ? value : JSON.stringify(value));
    });
    try {
      var response = await fetch(ENDPOINT, { method: 'POST', body: data });
      return await response.json().catch(function () { return { ok: false, error: "The response could not be read." }; });
    } catch (error) {
      return { ok: false, error: "Connection failed. Please try again later." };
    }
  }

  // ---------- サイト内記事の検索（検索ページと同じ考え方の簡易版） ----------
  var indexPromise = null;
  function normalize(value) {
    return String(value == null ? '' : value).normalize('NFKC').toLocaleLowerCase("en-GB").trim();
  }
  function loadIndex() {
    if (!indexPromise) {
      indexPromise = Promise.all([
        fetch("/assets/data/search-index-en.json").then(function (r) { return r.ok ? r.json() : []; }),
        fetch('/assets/data/search-synonyms.json').then(function (r) { return r.ok ? r.json() : { groups: [] }; }).catch(function () { return { groups: [] }; })
      ]).then(function (res) {
        return {
          items: (Array.isArray(res[0]) ? res[0] : []).filter(function (i) { return /^\/germany\/(?:ja|en)\/(living|learn-german|events)\/./.test(i.url || ''); }),
          groups: ((res[1] && res[1].groups) || []).map(function (g) { return g.map(normalize); }),
          preciseGroups: ((res[1] && res[1].preciseGroups) || []).filter(Array.isArray).map(function (g) { return g.map(normalize).filter(Boolean); })
        };
      }).catch(function () { indexPromise = null; return { items: [], groups: [], preciseGroups: [] }; });
    }
    return indexPromise;
  }
  function variantsFor(term, groups) {
    var out = [term];
    groups.forEach(function (group) {
      if (group.some(function (w) { return w === term || (term.length >= 2 && w.length >= 2 && (term.indexOf(w) !== -1 || w.indexOf(term) !== -1)); })) {
        group.forEach(function (w) { if (out.indexOf(w) === -1) out.push(w); });
      }
    });
    return out;
  }
  // 日本語は空白で区切られないので、2〜4文字の部分文字列も手がかりにする
  // 質問を語と、2〜4文字の切れ端に分ける（日本語は空白で区切られないため）。
  // 切れ端は質問のどの位置かを覚えておき、重なる切れ端は記事ごとに一番よいものだけ数える。
  // ひらがなだけの切れ端（「いし」「しい」など）は無関係な語に当たりやすいので、同義語にあるものだけ使う。
  function termsFor(query, groups) {
    var q = normalize(query);
    if (document.documentElement.lang === 'en' && /[ぁ-ヿ一-鿿]/.test(q)) {
      var words = typeof Intl.Segmenter === 'function'
        ? Array.from(new Intl.Segmenter('ja', {granularity: 'word'}).segment(q)).filter(part => part.isWordLike).map(part => part.segment)
        : q.match(/[一-鿿]+|[ァ-ヿー]+|[a-z0-9]+/g) || [];
      var phrases = (q.match(/[一-鿿]{3,}/g) || []).concat(groups.flat().filter(word => word.length >= 3 && q.includes(word)));
      return Array.from(new Set(phrases.concat(words))).filter(word => (word.length > 1 || /^\p{Script=Han}$/u.test(word)) && !/^(?:ドイツ|注意|探す|確認|[ぁ-ゖー]+)$/.test(word))
        .map((word, i) => ({w: word, tok: i, start: 0, end: word.length}));
    }
    var known = {};
    (groups || []).forEach(function (g) { g.forEach(function (w) { known[w] = true; }); });
    var out = [];
    var seen = {};
    var tokens = q.split(/[\s　、。,.!?？！「」（）()・]+/).filter(function (t) { return t.length >= 2 || /^\p{Script=Han}$/u.test(t); });
    tokens.forEach(function (t, ti) {
      function add(w, start) {
        var key = ti + ':' + start + ':' + w;
        if (seen[key]) return; seen[key] = true;
        out.push({ w: w, tok: ti, start: start, end: start + w.length });
      }
      add(t, 0);
      // Preserve actual one-kanji words (rather than arbitrary single characters of compounds).
      if (typeof Intl.Segmenter === 'function') {
        for (const part of new Intl.Segmenter('ja', {granularity: 'word'}).segment(t)) {
          if (part.isWordLike && /^\p{Script=Han}$/u.test(part.segment)) add(part.segment, part.index);
        }
      } else {
        for (const match of t.matchAll(/\p{Script=Han}+/gu)) {
          if (match[0].length === 1) add(match[0], match.index);
        }
      }
      if (/^[぀-ヿ一-鿿]+$/.test(t) && t.length > 4) {
        for (var n = 4; n >= 2; n--) for (var i = 0; i + n <= t.length; i++) {
          var piece = t.slice(i, i + n);
          if (/^[぀-ゟー]+$/.test(piece) && !known[piece]) continue;
          add(piece, i);
        }
      }
    });
    return out.slice(0, 60);
  }
  // Match AI topic phrases without accidental short fragments or substring hits in Latin words.
  function topicContains(text, term) {
    if (!/^[\p{Script=Latin}\p{N}\s'-]+$/u.test(term)) return text.includes(term);
    const wordChar = char => Boolean(char && /[\p{L}\p{N}]/u.test(char));
    for (let start = text.indexOf(term); start !== -1; start = text.indexOf(term, start + 1)) {
      if (wordChar(text[start - 1])) continue;
      const end = start + term.length;
      if (!wordChar(text[end])) return true;
      if (text[end] === 's' && !wordChar(text[end + 1])) return true;
      if (text.slice(end, end + 2) === 'es' && !wordChar(text[end + 2])) return true;
    }
    return false;
  }
  async function searchArticles(query, limit, prefix, topicOnly = false) {
    var data = await loadIndex();
    var topic = normalize(query);
    var terms = topicOnly ? (topic ? [{w: topic, tok: 0, start: 0, end: topic.length}] : []) : termsFor(query, data.groups);
    const matches = topicOnly ? topicContains : (text, term) => text.includes(term);
    if (!terms.length) return [];
    var pool = prefix ? data.items.filter(function (i) { return prefix.test(i.url || ''); }) : data.items;
    var docs = pool.map(function (item) {
      return {
        item: item,
        title: normalize([item.title, item.jaTitle].filter(Boolean).join(' ')),
        text: normalize([item.title, item.jaTitle, item.jaHeadings, item.description, (item.tags || []).join(' '), (item.headings || []).join(' ')].join(' '))
      };
    });
    var n = docs.length || 1;
    // 語ごとに「何本の記事に出てくるか」を数え、珍しい語ほど重く、どこにでも出る語（「ドイツ」など）は数えない
    terms.forEach(function (t) {
      // A full Japanese compound is more specific than a synonym of one of its parts.
      if (topicOnly) {
        t.variants = [...new Set([t.w, ...data.groups.filter(group => group.includes(t.w)).flat()])];
      } else if (document.documentElement.lang === 'en' && /[ぁ-ヿ一-鿿]/.test(t.w)) {
        t.variants = [t.w, ...data.groups.filter(group => group.includes(t.w)).flat().filter(word => word !== t.w)];
      } else {
        t.variants = variantsFor(t.w, data.groups);
      }
      var df = 0;
      docs.forEach(function (d) { if (t.variants.some(function (w) { return matches(d.text, w); })) df++; });
      var idf = Math.log((n + 1) / (df + 1)) / Math.log(n + 1);
      t.weight = df / n > 0.25 ? 0 : idf * idf;
      // ひらがなを含む切れ端（「気をつけ」など）は文の言い回しであることが多いので軽く数える
      if (t.start !== undefined && t.w.length < 5 && /[぀-ゟ]/.test(t.w)) t.weight *= 0.35;
    });
    terms = terms.filter(function (t) { return t.weight > 0; });
    if (!terms.length) return [];
    return docs.map(function (d) {
      var hits = [];
      terms.forEach(function (t) {
        var best = 0;
        t.variants.forEach(function (w, idx) {
          if (!matches(d.text, w)) return;
          var exactTag = idx === 0 && d.item.jaTitle && (d.item.tags || []).some(tag => normalize(tag) === w);
          var s = (exactTag ? 24 : matches(d.title, w) ? 10 : 4) * Math.min(w.length === 1 && /^\p{Script=Han}$/u.test(w) ? 2 : w.length, 6) / 3;
          if (idx > 0) s *= 0.8;
          if (d.item.jaTitle && idx > 0 && t.w.length >= 4 && /[ぁ-ゖ]/.test(t.w) && d.title.includes(w)) s *= 3;
          best = Math.max(best, s);
        });
        if (best) hits.push({ t: t, s: best * t.weight });
      });
      // 質問の同じ部分に重なる切れ端は、一番点の高いものだけ数える
      hits.sort(function (a, b) { return b.s - a.s; });
      var used = [], score = 0;
      hits.forEach(function (h) {
        var overlap = used.some(function (u) { return u.tok === h.t.tok && h.t.start < u.end && u.start < h.t.end; });
        if (overlap) return;
        used.push(h.t); score += h.s;
      });
      return { item: d.item, score: score };
    }).filter(function (x) { return x.score > 1.2; })
      .sort(function (a, b) { return b.score - a.score; })
      // 一番よく合う記事の半分に届かないものは、関係が薄いとみなして外す
      .filter(function (x, i, arr) { return x.score >= arr[0].score * 0.5; })
      .slice(0, limit || 5)
      .map(function (x) { return x.item; });
  }
  async function articleText(url, maxChars) {
    try {
      var html = await fetch(url).then(function (r) { return r.ok ? r.text() : ''; });
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var body = doc.querySelector('.article-body') || doc.querySelector('main');
      if (!body) return '';
      body.querySelectorAll('script,style,nav,.article-experience-invite,.letter-tool-cta').forEach(function (n) { n.remove(); });
      return (body.innerText || body.textContent || '').replace(/\n{3,}/g, '\n\n').trim().slice(0, maxChars || 7000);
    } catch (e) { return ''; }
  }

  // ---------- ファイル（画像は端末内で縮小し EXIF を落とす） ----------
  function imageToJpegBase64(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 2000 / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.85).split(',')[1]);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }
  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result).split(',')[1]); };
      reader.onerror = function () { reject(new Error('read')); };
      reader.readAsDataURL(file);
    });
  }
  async function fileFields(file) {
    if (!file) return { error: "Choose a file." };
    if (file.type === 'application/pdf') {
      if (file.size > 5 * 1024 * 1024) return { error: "The PDF is too large. The limit is about 5 MB." };
      return { mode: 'file', media_type: 'application/pdf', data: await fileToBase64(file) };
    }
    if (/^image\//.test(file.type)) return { mode: 'file', media_type: 'image/jpeg', data: await imageToJpegBase64(file) };
    return { error: "Choose a JPEG, PNG or WebP image, or a PDF." };
  }

  function copy(text, box) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(function () { status(box, 'success', "Copied."); });
  }

  function reveal(section) {
    section.hidden = false;
    section.classList.add('is-entering');
    requestAnimationFrame(function () { requestAnimationFrame(function () { section.classList.remove('is-entering'); }); });
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(function () { section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }, 120);
  }

  // ---------- フィードバック欄 ----------
  function feedback(container, toolName, getContext) {
    var wrap = el('div', { class: 'jcai-feedback' });
    wrap.appendChild(el('h3', null, "Did this answer help?"));
    wrap.appendChild(el('p', { class: 'jcai-feedback-lead' }, "Tell us what you wanted to find out so we can improve the answers. Even a short comment helps."));
    var buttons = el('div', { class: 'jcai-feedback-buttons' });
    var good = el('button', { type: 'button', class: 'jcai-fb-btn', 'aria-pressed': 'false' }, "Helpful");
    var bad = el('button', { type: 'button', class: 'jcai-fb-btn', 'aria-pressed': 'false' }, "Something was missing");
    buttons.appendChild(good); buttons.appendChild(bad);
    wrap.appendChild(buttons);
    var form = el('form', { class: 'jcai-feedback-form', hidden: true, novalidate: 'novalidate' });
    var wantedLabel = el('label', null, "What were you hoping to learn?");
    var wanted = el('textarea', { maxlength: '3000', placeholder: "e.g. I needed more precise steps or an example of what to write." });
    var emailLabel = el('label', null, "Email address if you would like a reply (optional). We will send an acknowledgement.");
    var email = el('input', { type: 'email', class: 'input', maxlength: '254', placeholder: 'example@email.com' });
    var include = el('input', { type: 'checkbox' });
    var includeLabel = el('label', { class: 'jcai-check' });
    includeLabel.appendChild(include);
    includeLabel.appendChild(el('span', null, "Include my input and the AI response to help improve the tool. Uploaded images and document text are excluded."));
    var submit = el('button', { type: 'submit', class: 'submit' }, "Send feedback");
    var box = el('div', { class: 'status-box', 'aria-live': 'polite' });
    [wantedLabel, wanted, emailLabel, email, includeLabel, submit].forEach(function (n) { form.appendChild(n); });
    wrap.appendChild(form);
    wrap.appendChild(box);
    var rating = '';
    var openedAt = Date.now();
    [good, bad].forEach(function (btn) {
      btn.addEventListener('click', function () {
        rating = btn === good ? "Helpful" : "Something was missing";
        good.setAttribute('aria-pressed', String(btn === good));
        bad.setAttribute('aria-pressed', String(btn === bad));
        wantedLabel.textContent = btn === good ? "What else would you have liked to know? (optional)" : "What were you hoping to learn?";
        form.hidden = false;
        openedAt = Date.now();
        status(box, '', '');
        wanted.focus();
      });
    });
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      var text = wanted.value.trim();
      if (rating === "Something was missing" && !text) { status(box, 'error', "Tell us what you wanted the answer to cover."); return; }
      var parts = ["Tool: " + toolName, "Rating: " + rating, '', "Feedback and requested information", text || "(No comment)", '', "Reply to: " + (email.value.trim() || "No reply requested")];
      if (include.checked && getContext) parts.push('', "Input and AI answer (user agreed to attach them)", JSON.stringify(getContext(), null, 1));
      var message = parts.join('\n');
      if (message.length > 5900) message = message.slice(0, 5880) + "… (shortened)";
      var data = new FormData();
      data.append('action', 'submitContact');
      data.append('website', '');
      data.append('form_started_at', String(Math.min(openedAt, Date.now() - 3000)));
      data.append('name', toolName + " user");
      data.append('email', email.value.trim() || 'contact@j-connect-global.com');
      data.append('inquiry_type', "AI tool feedback");
      data.append('subject', toolName + " feedback (" + rating + ")");
      data.append('page_url', window.location.href.split('?')[0]);
      data.append('message', message);
      submit.disabled = true;
      submit.textContent = "Sending…";
      try {
        var res = await fetch(CONTACT_ENDPOINT, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        var payload = await res.json().catch(function () { return {}; });
        if (payload.ok) { form.reset(); form.hidden = true; status(box, 'success', "Thank you. Your feedback has been sent to help us improve the tool."); }
        else status(box, 'error', payload.error || "Could not send. Please try again later.");
      } catch (e) {
        status(box, 'error', "Connection failed. Please try again later.");
      } finally {
        submit.disabled = false;
        submit.textContent = "Send feedback";
      }
    });
    container.appendChild(wrap);
    return {
      reset: function () { rating = ''; form.reset(); form.hidden = true; status(box, '', ''); good.setAttribute('aria-pressed', 'false'); bad.setAttribute('aria-pressed', 'false'); }
    };
  }

  // AIの文章（■見出し・・箇条書き・改行）を安全にブロックへ分けて表示する
  function renderProse(container, text) {
    container.textContent = '';
    String(text || '').split(/\n+/).forEach(function (line) {
      var t = line.trim();
      if (!t) return;
      if (/^■/.test(t)) container.appendChild(el('h4', { class: 'jcai-prose-h' }, t.replace(/^■\s*/, '')));
      else if (/^[・\-•]/.test(t)) container.appendChild(el('p', { class: 'jcai-prose-li' }, t.replace(/^[・\-•]\s*/, '')));
      else container.appendChild(el('p', null, t));
    });
  }


  // ---------- Enter で送信（Shift+Enter は改行。日本語変換中は送らない） ----------
  function enterToSend(textarea, form) {
    textarea.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event('submit', { cancelable: true }));
    });
  }

  // ---------- 関連するJ-Connectの記事 ----------
  async function related(container, query, opts) {
    opts = opts || {};
    container.textContent = '';
    var found = await searchArticles(query, (opts.limit || 4) + (opts.exclude ? opts.exclude.length : 0), opts.prefix);
    var exclude = opts.exclude || [];
    found = found.filter(function (a) { return exclude.indexOf(a.url) === -1; }).slice(0, opts.limit || 4);
    var extra = opts.extra || [];
    if (!found.length && !extra.length) return;
    var card = el('div', { class: 'jcai-card jcai-related' });
    card.appendChild(el('h3', null, opts.title || "Related J-Connect articles"));
    var list = el('div', { class: 'jcai-related-list' });
    found.concat(extra).forEach(function (a) {
      var link = el('a', { href: a.url, class: 'jcai-related-item' });
      link.appendChild(el('strong', null, a.title));
      if (a.description) link.appendChild(el('span', null, String(a.description).slice(0, 80) + (String(a.description).length > 80 ? '…' : '')));
      list.appendChild(link);
    });
    card.appendChild(list);
    container.appendChild(card);
  }

  // ---------- 結果の保存・共有（PDF・Word・テキスト・メール） ----------
  function cleanClone(root) {
    var clone = root.cloneNode(true);
    clone.querySelectorAll('.jcai-noprint, button, form, script, [hidden]').forEach(function (n) { n.remove(); });
    return clone;
  }
  function stamp() { var d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function download(name, type, content) {
    var blob = new Blob([content], { type: type });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function toolbar(container, getRoot, title) {
    var bar = el('div', { class: 'jcai-toolbar jcai-noprint', role: 'group', 'aria-label': "Save and share your result" });
    var box = el('div', { class: 'status-box', 'aria-live': 'polite' });
    function btn(label, fn) { var b = el('button', { type: 'button', class: 'jcai-tool-btn' }, label); b.addEventListener('click', fn); bar.appendChild(b); }
    btn("Save as PDF", function () {
      var root = getRoot();
      root.classList.add('jcai-print-target');
      document.body.classList.add('jcai-printing');
      var done = function () { document.body.classList.remove('jcai-printing'); root.classList.remove('jcai-print-target'); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      window.print();
      setTimeout(done, 60000);
    });
    btn("Save as Word", function () {
      var clone = cleanClone(getRoot());
      var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + title + '</title>'
        + '<style>body{font-family:"Yu Gothic","Meiryo",sans-serif;line-height:1.7}h2,h3{color:#0b3a6e}pre{white-space:pre-wrap;font-family:inherit;border:1px solid #ccc;padding:8px}</style></head><body>'
        + '<h1>' + title + '</h1>' + clone.innerHTML + "\u003cp style=\"color:#666;font-size:9pt\">AI-generated guidance from J-Connect AI tools (" + window.location.href.split('?')[0] + ").\u003c/p>\u003c/body>\u003c/html>";
      download(title + '-' + stamp() + '.doc', 'application/msword', '﻿' + html);
    });
    btn("Save as text", function () {
      var text = (cleanClone(getRoot()).innerText || '').trim();
      download(title + '-' + stamp() + '.txt', 'text/plain;charset=utf-8', '﻿' + text + '\n\n' + window.location.href.split('?')[0] + '\n');
    });
    btn("Copy", function () {
      var root = getRoot();
      var text = (root.innerText || '').trim();
      var clone = cleanClone(root);
      document.body.appendChild(clone); clone.style.position = 'fixed'; clone.style.left = '-9999px';
      text = (clone.innerText || text).trim(); clone.remove();
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { status(box, 'success', "Result copied."); });
    });
    btn("Send by email", function () {
      var clone = cleanClone(getRoot());
      document.body.appendChild(clone); clone.style.position = 'fixed'; clone.style.left = '-9999px';
      var text = (clone.innerText || '').trim(); clone.remove();
      if (text.length > 1600) text = text.slice(0, 1600) + "… (see the saved file for the rest)";
      window.location.href = 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(text + '\n\n' + window.location.href.split('?')[0]);
    });
    container.appendChild(bar);
    container.appendChild(el('p', { class: 'jcai-note jcai-noprint', style: 'margin-top:6px' }, "Before sharing, check the result for personal information such as names, addresses and identification numbers."));
    container.appendChild(box);
  }

  // ---------- 結果への追加の質問（チャット） ----------
  function followUp(container, toolName, getContext, placeholder) {
    var wrap = el('div', { class: 'jcai-card jcai-followup' });
    wrap.appendChild(el('h3', null, "Ask a follow-up question"));
    wrap.appendChild(el('p', { class: 'jcai-note' }, "Try “Make it more formal”, “What happens if I miss this deadline?” or “Which documents do I need?” Press Enter to send or Shift+Enter for a new line."));
    var log = el('div', { class: 'jcai-chat', 'aria-live': 'polite' });
    var form = el('form', { class: 'jcai-followup-form jcai-noprint', novalidate: 'novalidate' });
    var input = el('textarea', { maxlength: '1500', placeholder: placeholder || "Type your follow-up question here" });
    var send = el('button', { type: 'submit', class: 'submit' }, "Send");
    var box = el('div', { class: 'status-box', 'aria-live': 'polite' });
    form.appendChild(input); form.appendChild(send);
    wrap.appendChild(log); wrap.appendChild(form); wrap.appendChild(box);
    container.appendChild(wrap);
    var history = [];
    enterToSend(input, form);
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var q = input.value.trim();
      if (q.length < 2) { status(box, 'error', "Enter a question."); return; }
      status(box, '', '');
      log.appendChild(el('div', { class: 'jcai-msg jcai-msg-user' }, q));
      input.value = '';
      var typing = el('div', { class: 'jcai-typing' }, "Preparing your answer…");
      log.appendChild(typing);
      send.disabled = true;
      var res = await post('followup', { tool: toolName, context: JSON.stringify(getContext()).slice(0, 12000), history: history.slice(-8), question: q });
      typing.remove();
      send.disabled = false;
      if (!res.ok) { status(box, 'error', res.error || "Could not generate an answer."); return; }
      var b = el('div', { class: 'jcai-msg jcai-msg-ai' });
      var prose = el('div', { class: 'jcai-prose' });
      renderProse(prose, res.result.answer);
      b.appendChild(prose);
      if (res.result.german_text) {
        var pre = el('pre', { class: 'jcai-pre', lang: 'de' }, res.result.german_text);
        var copyBtn = el('button', { type: 'button', class: 'jcai-btn-sub jcai-noprint' }, "Copy German text");
        copyBtn.addEventListener('click', function () { copy(res.result.german_text, box); });
        b.appendChild(pre); b.appendChild(copyBtn);
      }
      log.appendChild(b);
      history.push({ role: 'user', text: q }, { role: 'assistant', text: (res.result.answer + '\n' + res.result.german_text).slice(0, 1500) });
    });
    return { reset: function () { history = []; log.textContent = ''; input.value = ''; status(box, '', ''); } };
  }

  // Conversation clips stay in this page's memory. Public study clips use the static catalogue.
  var audio = window.JCGermanAudio;
  var cloudEndpoint = window.JCGermanAudioEndpoint;
  var sessionClips = new Map();
  var ttsSupported = Boolean(audio && (audio.available() || audio.hasClips || cloudEndpoint));
  async function conversationClip(text, signal) {
    if (sessionClips.has(text)) return sessionClips.get(text);
    var consent = document.getElementById('consent');
    if (!consent || !consent.checked || !cloudEndpoint) throw new Error('Unavailable');
    var body = new URLSearchParams({ mode: 'conversation', consent: 'yes', text: text });
    var response = await fetch(cloudEndpoint, { method: 'POST', body: body, signal: signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
    var result = await response.json();
    if (!response.ok || !result.ok || !result.audio?.[0] || signal.aborted) throw new Error('Unavailable');
    var source = 'data:audio/mpeg;base64,' + result.audio[0];
    if (sessionClips.size >= 24) sessionClips.delete(sessionClips.keys().next().value);
    sessionClips.set(text, source);
    return source;
  }
  function speak(text) {
    if (!ttsSupported || !text) return;
    audio.play(text, {
      remote: cloudEndpoint ? conversationClip : null,
      failed: function () {
        var note = document.getElementById('cvVoiceNote');
        if (note) note.textContent = "Unable to play the audio.";
      }
    });
  }
  function clearSpeech() {
    if (audio) audio.stop();
    sessionClips.clear();
  }
  window.addEventListener('pagehide', clearSpeech);
  function speakButton(text) {
    var b = el('button', { type: 'button', class: 'jcai-speak jcai-noprint', 'aria-label': "Play German audio", title: "Play German audio" });
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>';
    if (!ttsSupported) b.hidden = true;
    b.addEventListener('click', function () { speak(text); });
    return b;
  }

  // ---------- ページの共有ボタン（ツールページ用） ----------
  function shareBar(container) {
    var url = (document.querySelector('link[rel="canonical"]') || {}).href || window.location.href.split('?')[0];
    var title = (document.querySelector('h1') || {}).textContent || document.title;
    var text = title.trim() + " | Free J-Connect AI tool";
    var u = encodeURIComponent(url), t = encodeURIComponent(text);
    var bar = el('div', { class: 'jcai-share jcai-noprint', role: 'group', 'aria-label': "Share this tool" });
    bar.appendChild(el('span', { class: 'jcai-share-label' }, "Share this tool: "));
    var services = [
      ['X', 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u],
      ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u],
      ['LINE', 'https://social-plugins.line.me/lineit/share?url=' + u],
      ['WhatsApp', 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url)],
      ["Email", 'mailto:?subject=' + t + '&body=' + encodeURIComponent(text + '\n' + url)]
    ];
    services.forEach(function (sv) {
      var a = el('a', { class: 'jcai-share-btn', href: sv[1], target: sv[0] === "Email" ? '_self' : '_blank', rel: 'noopener noreferrer' }, sv[0]);
      bar.appendChild(a);
    });
    var copyBtn = el('button', { type: 'button', class: 'jcai-share-btn' }, "Copy link");
    copyBtn.addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { copyBtn.textContent = "Copied"; setTimeout(function () { copyBtn.textContent = "Copy link"; }, 2000); });
    });
    bar.appendChild(copyBtn);
    if (navigator.share) {
      var nativeBtn = el('button', { type: 'button', class: 'jcai-share-btn' }, "More apps");
      nativeBtn.addEventListener('click', function () { navigator.share({ title: text, url: url }).catch(function () {}); });
      bar.appendChild(nativeBtn);
    }
    container.appendChild(bar);
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-jcai-share]').forEach(function (n) { shareBar(n); });
  });
  if (document.readyState !== 'loading') document.querySelectorAll('[data-jcai-share]').forEach(function (n) { if (!n.childElementCount) shareBar(n); });

  window.JCAI = {
    ready: Boolean(ENDPOINT),
    el: el, status: status, post: post, copy: copy, reveal: reveal,
    searchArticles: searchArticles, articleText: articleText, loadIndex: loadIndex,
    fileFields: fileFields, feedback: feedback, renderProse: renderProse,
    enterToSend: enterToSend, related: related, toolbar: toolbar, followUp: followUp,
    speak: speak, clearSpeech: clearSpeech, speakButton: speakButton, ttsSupported: ttsSupported
  };
})(window, document);
