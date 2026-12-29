/* Inline public replies and scoped, account-free private conversations. */
(function () {
  'use strict';
  const sources = window.JCONNECT_DATA_SOURCES;
  const endpoint = sources?.communityDataEndpoint;
  const id = () => crypto.randomUUID();
  const secret = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  const unavailable = "This feature is currently unavailable.";
  const replyErrors = {
    INVALID_INPUT: "Check your entries and try again.",
    PUBLIC_CONTACT: "Remove email addresses and private links before posting a public reply.",
    INVALID_ACCESS: "We could not verify this request. Reload the page and try again.",
    RATE_LIMITED: "Too many requests. Wait a while and try again.",
    CLOSED: "This post is closed to new replies.",
    SELF_CONTACT: "You cannot contact yourself about your own post."
  };
  function replyErrorMessage(error) {
    if (document.documentElement.lang === 'en' && Object.hasOwn(error, 'code')) {
      return Object.hasOwn(replyErrors, error.code) ? replyErrors[error.code] : unavailable;
    }
    return error.message;
  }
  async function api(action, values = {}) {
    if (!endpoint) throw new Error(unavailable);
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch(endpoint, { method: 'POST', body: new URLSearchParams({ action, ...values }), credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal });
      if (!response.ok) throw new Error("Connection failed. Please try again later.");
      const data = await response.json();
      if (!data.ok) {
        const error = new Error(data.error || unavailable);
        error.code = data.code;
        throw error;
      }
      return data;
    } catch (error) {
      if (error.name === 'AbortError' || error instanceof TypeError) throw new Error("We could not confirm the response. Resend without changing your input to avoid creating a duplicate.");
      throw error;
    } finally { clearTimeout(timer); }
  }
  let capabilities;
  async function available(inline = false) {
    try {
      capabilities ||= api('communityMessagingStatus').catch(error => { capabilities = null; throw error; });
      const data = await capabilities;
      if (!data.messaging_version || !data.public_replies || !data.private_conversations || (inline && (!data.inline_replies || !data.instant_publish))) throw new Error('UNAVAILABLE');
      return data;
    } catch (_) { throw new Error("Replies are currently unavailable. Please try again later."); }
  }
  function node(tag, text, className) { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el; }
  const berlinDate = new Intl.DateTimeFormat("en-GB", { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  function formatTime(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : berlinDate.format(date) + " (Berlin time)"; }
  async function deletionKey(password, salt) {
    if (!crypto.subtle || !/^[a-f0-9]{64}$/.test(salt)) throw new Error("This browser cannot securely process the deletion password.");
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(salt.match(/../g), h => parseInt(h, 16)), iterations: 600000 }, material, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  function summary(reply) {
    const snippet = String(reply.body).replace(/\s+/g, ' ').slice(0, 36);
    return '#' + reply.number + ' ' + reply.nickname + " · “%s”".replace('%s', () => snippet);
  }
  function scrollTo(el, focus) { el.scrollIntoView({ behavior: 'instant', block: 'start' }); if (focus) focus.focus({ preventScroll: true }); }
  function parsedReplies(root, postId) {
    return [...root.querySelectorAll('[data-reply-id]')].map(card => ({ id: card.dataset.replyId, post_id: postId, number: Number(card.dataset.replyNumber), reply_to: card.dataset.replyTo || '', reply_to_number: Number(card.dataset.replyToNumber || 0),
      nickname: card.querySelector('[data-reply-nickname]')?.textContent || '', body: card.querySelector('[data-reply-body]')?.textContent || '', published_at: card.querySelector('time')?.dateTime || '', deleted: card.dataset.deleted === 'true', is_post_author: card.dataset.postAuthor === 'true' }));
  }
  function reportForm(card, reply) {
    if (card.querySelector('[data-report-form]')) return;
    const form = node('form'); form.dataset.reportForm = ''; const label = node('label', "Reason for reporting"); const input = node('textarea'); input.required = true; input.maxLength = 1000; label.append(input);
    const send = node('button', "Submit report"); send.type = 'submit'; const status = node('p'); status.setAttribute('role', 'status'); form.append(label, send, status); card.append(form); input.focus(); const opened = Date.now();
    form.addEventListener('submit', async event => { event.preventDefault(); send.disabled = true;
      try { await api('communityReport', { kind: 'reply', id: reply.id, reason: input.value, form_started_at: String(opened), website: '' }); status.textContent = "Your report has been received."; input.disabled = true; }
      catch (error) { status.textContent = replyErrorMessage(error); send.disabled = false; }
    });
  }
  function deleteForm(card, reply, refresh) {
    if (card.querySelector('[data-delete-form]')) return;
    const form = node('form'); form.dataset.deleteForm = ''; const label = node('label', "Deletion password"); const input = node('input'); input.type = 'password'; input.required = true; input.autocomplete = 'off'; label.append(input);
    const send = node('button', "Delete"); send.type = 'submit'; const cancel = node('button', "Cancel"); cancel.type = 'button'; cancel.addEventListener('click', () => form.remove());
    const help = node('p', "Forgot your password? We can send a management link to your registered email address.", 'cm-muted');
    const recover = node('a', "Email me a management link"); recover.href = "/germany/en/community/conversation/?kind=reply&id=" + encodeURIComponent(reply.id);
    const status = node('p'); status.setAttribute('role', 'status'); form.append(label, help, recover, node('br'), send, cancel, status); card.append(form); input.focus();
    form.addEventListener('submit', async event => { event.preventDefault(); send.disabled = true; status.textContent = "Deleting…";
      try { const challenge = await api('communityReplyDeleteChallenge', { id: reply.id }); const key = await deletionKey(input.value, challenge.salt);
        await api('communityDeleteReply', { id: reply.id, deletion_key: key }); input.value = ''; await refresh(reply.id, true);
      } catch (error) { status.textContent = error.code === 'INVALID_ACCESS' ? "The deletion password does not match." : replyErrorMessage(error); send.disabled = false; }
    });
  }
  async function mount(root, post, initial = {}) {
    if (!root || root.dataset.cmMounted) return;
    root.dataset.cmMounted = 'true'; root.classList.add('cm-thread');
    const postId = String(post.post_id || post.id || post._id || '');
    let replies = Array.isArray(post.public_replies) ? post.public_replies : parsedReplies(root, postId);
    const title = String(post.title || post._title || "Original post");
    const closed = post._isClosed || post.status === 'closed' || post.status !== 'active' || (post.expires_at && Date.parse(post.expires_at) <= Date.now());
    const heading = node('h2', "Public reply"); const list = node('div'); list.dataset.replyItems = '';
    const liveStatus = node('p'); liveStatus.setAttribute('role', 'status');
    const reload = node('button', "Refresh replies"); reload.type = 'button';
    const form = node('form', undefined, 'cm-compose'); form.dataset.cmForm = ''; form.id = 'cm-compose-' + postId;
    const fieldset = node('fieldset'); fieldset.disabled = true; const legend = node('legend', "Reply"); fieldset.append(legend);
    const modeGroup = node('fieldset', undefined, 'cm-mode'); modeGroup.append(node('legend', "Who can see your reply?"));
    const publicRadio = node('input'); publicRadio.type = 'radio'; publicRadio.name = 'visibility'; publicRadio.value = 'public'; publicRadio.checked = true;
    const privateRadio = node('input'); privateRadio.type = 'radio'; privateRadio.name = 'visibility'; privateRadio.value = 'private';
    const publicLabel = node('label'); publicLabel.append(publicRadio, node('span', "Public reply")); const privateLabel = node('label'); privateLabel.append(privateRadio, node('span', "Private reply")); modeGroup.append(publicLabel, privateLabel);
    const modeNotice = node('p', undefined, 'cm-mode-notice'); modeNotice.setAttribute('aria-live', 'polite');
    const targetLabel = node('label', "Reply to"); const target = node('input'); target.type = 'text'; target.setAttribute('aria-label', "Reply to"); target.setAttribute('list', 'cm-targets-' + postId); target.autocomplete = 'off'; target.value = "Original post"; target.placeholder = "Original post, reply number or nickname";
    const options = node('datalist'); options.id = 'cm-targets-' + postId; targetLabel.append(target);
    const context = node('div', undefined, 'cm-target-context'); context.setAttribute('aria-live', 'polite');
    const clear = node('button', "Reply to the original post instead"); clear.type = 'button';
    function field(labelText, tag, name, type) { const label = node('label', labelText); const input = node(tag); if (name) input.name = name; if (type) input.type = type; input.required = true; label.append(input); fieldset.append(label); return { label, input }; }
    fieldset.append(modeGroup, modeNotice, targetLabel, options, context, clear);
    const nickname = field("Nickname", 'input', 'nickname', 'text'); nickname.input.maxLength = 60; nickname.input.autocomplete = 'nickname';
    const email = field("Notification email address (hidden from the other person)", 'input', 'email', 'email'); email.input.maxLength = 254; email.input.autocomplete = 'email';
    const body = field("Message", 'textarea', 'body'); body.input.maxLength = 4000;
    // No name attribute: the raw password can never enter the submitted FormData.
    const password = field("Deletion password (at least 8 characters)", 'input', '', 'password'); password.input.minLength = 8; password.input.maxLength = 128; password.input.autocomplete = 'new-password';
    const passwordHelp = node('p', "Choose a password you do not use elsewhere. It will not appear in any email.", 'cm-muted'); fieldset.append(passwordHelp);
    const consentLabel = node('label', undefined, 'cm-consent'); const consent = node('input'); consent.type = 'checkbox'; consent.required = true; const consentText = node('span'); consentLabel.append(consent, consentText);
    const honeyLabel = node('label', "Website", 'cm-honeypot'); honeyLabel.setAttribute('aria-hidden', 'true'); const honey = node('input'); honey.name = 'website'; honey.tabIndex = -1; honey.autocomplete = 'off'; honeyLabel.append(honey);
    const privacy = node('p', "We use your email address to send notifications, give you access to the conversation and prevent abuse. "); const policy = node('a', "Privacy policy"); policy.href = "/germany/en/privacy/"; privacy.append(policy);
    const send = node('button', "Send"); send.type = 'submit'; const status = node('p'); status.dataset.composeStatus = ''; status.setAttribute('role', 'status');
    fieldset.append(consentLabel, honeyLabel, privacy, send); form.append(fieldset, status);
    root.replaceChildren(heading, list, reload, liveStatus, form);
    let ready = false; let started = Date.now(); let draft = null;
    function selectedReply() {
      const value = target.value.trim(); if (!value || value === "Original post") { target.setCustomValidity(''); return null; }
      const matches = replies.filter(reply => !reply.deleted && (value === summary(reply) || value === '#' + reply.number || value === String(reply.number) || value === reply.nickname));
      target.setCustomValidity(matches.length === 1 ? '' : "Choose one recipient from the suggestions or enter a reply number."); return matches.length === 1 ? matches[0] : undefined;
    }
    function updateContext() {
      const reply = selectedReply(); const isPrivate = privateRadio.checked;
      context.replaceChildren(node('strong', reply ? (isPrivate ? "Sending to: " : "Replying to: ") + '#' + reply.number + " · " + reply.nickname + "" : reply === null ? (isPrivate ? "Sending to the author of the original post" : "Replying to the original post “" + title + "”") : "Choose a recipient for your reply."));
      if (reply) context.append(node('blockquote', String(reply.body).slice(0, 120)));
      clear.hidden = !reply;
    }
    function updateMode() {
      const isPrivate = privateRadio.checked; form.dataset.visibility = isPrivate ? 'private' : 'public';
      modeNotice.textContent = isPrivate ? "🔒 Private: Only you and the selected recipient can read this conversation. Your email address is hidden from the other person. Check your address carefully, as we will send your conversation link there." : "Public: Anyone can read your nickname and message as soon as you post. Do not include personal information.";
      password.label.hidden = isPrivate; passwordHelp.hidden = isPrivate; password.input.required = !isPrivate; password.input.disabled = isPrivate;
      consent.checked = false; consentText.textContent = isPrivate ? "I confirm that I want to send this message privately to the person shown." : "I agree to publish my nickname and message on the internet."; updateContext();
    }
    function updateOptions() { options.replaceChildren(); ["Original post", ...replies.filter(r => !r.deleted).map(summary)].forEach(value => { const option = node('option'); option.value = value; options.append(option); }); updateContext(); }
    function choose(reply, visibility) { if (visibility) { privateRadio.checked = visibility === 'private'; publicRadio.checked = !privateRadio.checked; updateMode(); } target.value = reply ? summary(reply) : "Original post"; consent.checked = false; updateContext(); scrollTo(form, body.input); }
    function render() {
      const visibleReplies = replies.filter(reply => !reply.deleted);
      list.replaceChildren(); if (!visibleReplies.length) list.append(node('p', "No public replies yet."));
      visibleReplies.forEach(reply => {
        const card = node('article', undefined, 'cm-reply'); card.id = 'reply-' + reply.id; card.dataset.replyId = reply.id;
        card.append(node('h3', '#' + reply.number + ' ' + reply.nickname + (reply.is_post_author ? " (post author, email verified)" : '')));
        if (reply.reply_to) {
          const parent = visibleReplies.find(item => item.id === reply.reply_to);
          const n = parent?.number || reply.reply_to_number;
          const label = '#' + (n || '?') + (parent ? ' ' + parent.nickname + "" : '') + " (reply in this thread)";
          const relation = node(parent ? 'a' : 'p', label);
          if (parent) {
            relation.href = '#reply-' + parent.id;
            relation.addEventListener('click', event => { const el = [...list.children].find(item => item.id === 'reply-' + parent.id); if (!el) return; event.preventDefault(); scrollTo(el); el.classList.add('cm-highlight'); setTimeout(() => el.classList.remove('cm-highlight'), 2200); });
          }
          card.append(relation);
        } else card.append(node('p', "Reply to the original post", 'cm-muted'));
        card.append(node('p', reply.body, 'cm-body'));
        const dateLabel = formatTime(reply.published_at); if (dateLabel) { const time = node('time', dateLabel); time.dateTime = reply.published_at; card.append(time); }
        const actions = node('div', undefined, 'cm-actions'); const respond = node('button', "Reply"); respond.type = 'button'; respond.disabled = Boolean(closed); respond.addEventListener('click', () => choose(reply));
        const remove = node('button', "Delete"); remove.type = 'button'; remove.addEventListener('click', () => deleteForm(card, reply, refresh));
        const report = node('button', "Report"); report.type = 'button'; report.addEventListener('click', () => reportForm(card, reply)); actions.append(respond, remove, report); card.append(actions);
        list.append(card);
      }); updateOptions();
    }
    async function refresh(changedId, deleted = false) {
      reload.disabled = true;
      if (deleted) { replies = replies.map(reply => reply.id === changedId ? { ...reply, deleted: true, nickname: "Deleted", body: '' } : reply); render(); }
      try { const data = await api('communityPublicReplies', { post_id: postId }); replies = Array.isArray(data.replies) ? data.replies : replies; render(); liveStatus.textContent = ''; }
      catch (_) { liveStatus.textContent = "We could not fetch the latest replies. You can still read the replies already displayed."; }
      finally { reload.disabled = false; }
    }
    reload.addEventListener('click', () => refresh());
    [publicRadio, privateRadio].forEach(radio => radio.addEventListener('change', updateMode));
    target.addEventListener('input', () => { consent.checked = false; updateContext(); }); clear.addEventListener('click', () => { target.value = "Original post"; consent.checked = false; updateContext(); });
    form.addEventListener('submit', async event => {
      event.preventDefault(); const reply = selectedReply(); if (!ready || reply === undefined || !form.reportValidity()) return;
      const values = Object.fromEntries(new FormData(form)); const isPrivate = privateRadio.checked;
      const fingerprint = JSON.stringify([values, reply?.id, isPrivate, isPrivate ? '' : password.input.value]);
      if (!draft || draft.fingerprint !== fingerprint) draft = { fingerprint, request: id(), salt: secret(), creation: secret() };
      send.disabled = true; status.textContent = "Sending…";
      try {
        const extra = isPrivate ? { private_consent: 'true', creation_key: draft.creation } : { public_consent: 'true', deletion_salt: draft.salt, deletion_key: await deletionKey(password.input.value, draft.salt) };
        const data = await api(isPrivate ? 'communityCreateConversation' : 'communityCreateReply', { ...values, ...extra, post_id: postId, reply_to: reply?.id || '', request_id: draft.request, form_started_at: String(started) });
        if (isPrivate) {
          const url = "/germany/en/community/conversation/?kind=conversation&id=" + encodeURIComponent(data.id);
          if (/^[a-f0-9]{64}$/.test(data.session || '')) {
            try { sessionStorage.setItem('jconnect:conversation:conversation:' + data.id, data.session); location.assign(url); return; } catch (_) {}
          }
          fieldset.disabled = true; ready = false; status.textContent = "Message sent. Open the private link in your email to view the conversation. Notifications will be sent in turn.";
          const link = node('a', "Open the conversation or request a new link"); link.href = url; status.append(node('br'), link);
        } else {
          if (data.reply) { replies = [...replies.filter(item => item.id !== data.reply.id), data.reply].sort((a,b) => a.number - b.number); render(); }
          body.input.value = ''; password.input.value = ''; consent.checked = false; draft = null; started = Date.now();
          status.textContent = "Your reply is public. A confirmation email will follow."; const card = [...list.children].find(item => item.id === 'reply-' + data.id); if (card) scrollTo(card);
        }
      } catch (error) { status.textContent = replyErrorMessage(error); }
      finally { send.disabled = false; }
    });
    updateMode(); render();
    if (initial.replyTo) { const found = replies.find(r => r.id === initial.replyTo); if (found) target.value = summary(found); }
    if (initial.visibility === 'private') { privateRadio.checked = true; publicRadio.checked = false; updateMode(); }
    status.textContent = closed ? "This post is closed to new replies." : "Checking whether replies are open…";
    if (closed) return;
    try { await available(true); await refresh(); if (initial.replyTo) { const chosen = replies.find(r => r.id === initial.replyTo && !r.deleted); if (chosen) target.value = summary(chosen); } fieldset.disabled = false; password.input.disabled = privateRadio.checked; ready = true; status.textContent = ''; updateContext(); }
    catch (error) { status.textContent = error.message; }
    root.dispatchEvent(new CustomEvent('cm:ready'));
  }
  async function startContact() {
    const root = document.getElementById('contactMessaging'); if (!root) return;
    const params = new URLSearchParams(location.search);
    try { const payload = await sources.fetchJsonWithTimeout(sources.staticData.communityPosts, 8000).catch(() => null); const match = data => sources.normalizePayload(data).find(p => String(p.post_id || p.id) === params.get('post_id'));
      const post = (payload && match(payload)) || match(await sources.fetchLiveCommunityPosts(payload, 8000).catch(error => { if (!payload) throw error; return []; }));
      if (!post) throw new Error("Post not found."); await mount(root, post, { visibility: params.get('visibility'), replyTo: params.get('reply_to') });
    } catch (error) { root.textContent = error.message; }
  }
  window.JConnectMessaging = Object.freeze({ api, available, formatTime, mode: () => 'public', mount, node, requestId: id });
  document.querySelectorAll('[data-community-replies]').forEach(root => {
    mount(root, { id: root.dataset.communityReplies, title: root.dataset.postTitle, status: root.dataset.postStatus || 'active' });
  });
  startContact();
})();
