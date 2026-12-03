(function () {
  'use strict';
  const { api, available, formatTime, node, requestId } = window.JConnectMessaging;
  const query = new URLSearchParams(location.search); const kind = query.get('kind'); const scopeId = query.get('id') || '';
  let access = window.JCONNECT_PENDING_ACCESS || ''; delete window.JCONNECT_PENDING_ACCESS;
  const linkWasPresent = Boolean(window.JCONNECT_LINK_FRAGMENT); delete window.JCONNECT_LINK_FRAGMENT;
  let session = ''; let before = ''; let sendingDraft = null; const opened = Date.now();
  let generation = 0; let tasks = 0; let loads = 0; let loadQueue = Promise.resolve();
  let history = []; let unread = 0; let refreshTimer; let conversationState = '';
  const refreshDelay = 60000;
  const key = 'jconnect:conversation:' + kind + ':' + scopeId;
  const el = (id) => document.getElementById(id);
  const status = el('conversationStatus');
  const closedMessage = "This conversation is unavailable because the original post was deleted or made private. Resending the link will not restore access.";
  const brokenLinkMessage = "Part of the link is missing. Open the full link from your email or use the form below to have it sent again.";
  function store(value) { session = value; try { sessionStorage.setItem(key, value); } catch (_) {} }
  function recover(message, options = {}) {
    clearTimeout(refreshTimer);
    const canResend = options.canResend !== false;
    status.textContent = message;
    el('recoveryPanel').hidden = false;
    el('recoveryTitle').textContent = canResend ? "Resend the link" : "This conversation is unavailable";
    el('recoveryHelp').hidden = !canResend;
    el('recoveryForm').hidden = !canResend;
    el('recoveryNoResend').hidden = canResend;
    el('conversationPanel').hidden = true; el('replyPanel').hidden = true;
    el('conversationIntro').hidden = false;
  }
  function forget() {
    generation++; history = []; unread = 0; before = ''; sendingDraft = null;
    session = ''; access = ''; try { sessionStorage.removeItem(key); } catch (_) {}
    el('privateMessages').replaceChildren(); el('replyBody').textContent = ''; el('messageBody').value = ''; el('messageStatus').textContent = '';
    recover("You closed this conversation on this device. Open it again at any time using the same email link.");
  }
  async function scoped(action, values = {}) {
    const current = generation;
    try { return await api(action, { ...values, kind, id: scopeId, session }); }
    catch (error) {
      if (error.code === 'INVALID_ACCESS' && current === generation) { forget(); recover(error.message); }
      else if (error.code === 'CLOSED' && current === generation) recover(closedMessage, { canResend: false });
      throw error;
    }
  }
  function latest() {
    const list = el('privateMessages'); list.scrollTop = list.scrollHeight; unread = 0; el('showNewMessages').hidden = true;
  }
  function showMessages(messages, older, followLatest) {
    const list = el('privateMessages'); const top = list.scrollTop; const height = list.scrollHeight;
    const atEnd = height - list.clientHeight - top < 64; const first = history.length === 0;
    const known = new Set(history.map(message => message.id));
    const incoming = messages.filter(message => !known.has(message.id) && !message.mine).length;
    const combined = new Map((older ? [...messages, ...history] : [...history, ...messages]).map(message => [message.id, message]));
    const next = [...combined.values()];
    if (JSON.stringify(next) === JSON.stringify(history)) return;
    history = next;
    const fragment = document.createDocumentFragment();
    history.forEach((message) => {
      const card = node('article', undefined, 'cm-entry' + (message.mine ? ' cm-entry--mine' : ''));
      card.append(node('h3', message.nickname + (message.mine ? " (you)" : '')));
      const dateLabel = formatTime(message.created_at); if (dateLabel) { const label = node('time', dateLabel); label.dateTime = message.created_at; card.append(label); }
      card.append(node('p', message.deleted ? "This message has been deleted." : message.body, 'cm-body'));
      if (message.mine && !message.deleted) {
        const remove = node('button', "Delete this message"); remove.type = 'button';
        remove.addEventListener('click', () => { if (confirm("Delete this message?")) task(remove, async () => { await scoped('communityDeleteMessage', { message_id: message.id }); await load(); }); }); card.append(remove);
      }
      fragment.append(card);
    });
    list.replaceChildren(fragment);
    if (older) list.scrollTop = top + list.scrollHeight - height;
    else if (first || followLatest || atEnd) latest();
    else {
      list.scrollTop = top; unread += incoming;
      el('showNewMessages').textContent = "Show new messages (" + unread + ")"; el('showNewMessages').hidden = !unread;
    }
  }
  function load(older = false, followLatest = false) {
    const current = generation; loads++;
    const pending = loadQueue.catch(() => {}).then(() => current === generation && session ? loadData(older, followLatest, current) : undefined);
    loadQueue = pending;
    return pending.finally(() => { loads--; });
  }
  async function loadData(older, followLatest, current) {
    if (kind === 'reply') {
      const reply = await scoped('communityGetReply'); if (current !== generation) return;
      el('recoveryPanel').hidden = true; el('replyPanel').hidden = false;
      el('replyBody').textContent = reply.body;
      el('replyState').textContent = ({ pending: "Email verified. Awaiting moderation.", approved: "Published.", published: "Published.", hidden: "Hidden." })[reply.status] || "Awaiting verification.";
      el('deleteReply').disabled = reply.status === 'hidden'; el('replyPostLink').href = '../post/?id=' + encodeURIComponent(reply.post_id); status.textContent = ''; return;
    }
    const data = await scoped('communityGetConversation', older && before ? { before } : {});
    if (current !== generation) return;
    el('recoveryPanel').hidden = true; el('conversationPanel').hidden = false;
    el('conversationIntro').hidden = true;
    el('conversationTitle').textContent = "Private conversation"; el('privatePostTitle').textContent = data.post_title;
    conversationState = data.status;
    el('conversationState').textContent = data.status === 'active' ? "You are talking to " + data.other_nickname + ". " + (data.target_reply_id ? "This private conversation started from a public reply. " : "This private conversation is about the original post. ") + "Neither participant can see the other's email address." : data.status === 'blocked' ? "New messages are disabled because a participant has been blocked." : "This conversation has ended.";
    el('messageForm').hidden = data.status !== 'active';
    el('closeConversation').disabled = data.status !== 'active'; el('blockConversation').disabled = data.status === 'blocked';
    if (older || !history.length) { before = data.before || ''; el('olderMessages').hidden = !data.has_more; }
    showMessages(data.messages || [], older, followLatest); status.textContent = '';
    el('conversationUpdates').textContent = data.status === 'active' ? "New messages are checked every minute while this page is open." : '';
    scheduleRefresh();
  }
  async function task(button, action, options = {}) {
    if (button.disabled) return;
    const output = options.output || status; const label = button.textContent; const current = generation;
    tasks++; button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = options.label || "Working…";
    output.textContent = options.pending || "Processing your request…";
    if (output === el('messageStatus')) output.scrollIntoView({ block: 'nearest' });
    try { await action(); }
    catch (error) {
      if (current === generation) { output.textContent = options.failed ? options.failed + '（' + error.message + ")" : error.message; output.classList.toggle('is-error', Boolean(options.failed)); }
      button.disabled = false;
    }
    finally {
      tasks--; button.textContent = label; button.removeAttribute('aria-busy');
      if (!['closeConversation', 'blockConversation', 'deleteReply'].includes(button.id)) button.disabled = false;
      if (current === generation && output === el('messageStatus') && !el('conversationPanel').hidden) output.scrollIntoView({ block: 'nearest' });
    }
  }
  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    if (!session || kind !== 'conversation' || conversationState !== 'active') return;
    refreshTimer = setTimeout(async () => {
      if (!document.hidden && !tasks && !loads) {
        const current = generation;
        try { await load(); }
        catch (_) { if (current === generation && session) el('conversationUpdates').textContent = "We could not check for new messages. Select “Refresh conversation” to try again."; }
      }
      scheduleRefresh();
    }, refreshDelay);
  }
  // Email links are reusable, so opening one exchanges it without a confirmation step.
  async function openLink() {
    status.textContent = "Checking the link from your email…";
    let result;
    try { result = await api('communityUseAccess', { kind, id: scopeId, access }); }
    catch (error) {
      access = '';
      if (error.code === 'CLOSED') recover(closedMessage, { canResend: false });
      else recover(error.message);
      return;
    }
    access = '';
    if (result.scope !== kind || result.id !== scopeId || !/^[a-f0-9]{64}$/.test(result.session)) { recover("We could not verify the response. Open the link in your email again."); return; }
    store(result.session);
    try { await load(); }
    catch (error) {
      if (error.code === 'CLOSED') recover(closedMessage, { canResend: false });
      else recover(error.message);
    }
  }
  el('recoveryForm').addEventListener('submit', (event) => {
    event.preventDefault(); const form = event.currentTarget; const button = form.querySelector('button');
    task(button, async () => { await api('communityRequestAccess', { kind, id: scopeId, ...Object.fromEntries(new FormData(form)), form_started_at: String(opened) }); status.textContent = "If the details match, we will email the conversation link again. Check your spam folder too."; });
  });
  el('refreshMessages').addEventListener('click', () => task(el('refreshMessages'), () => load(), { output: el('conversationUpdates'), label: "Refreshing…", pending: "Checking for new messages…" }));
  el('olderMessages').addEventListener('click', () => task(el('olderMessages'), () => load(true), { output: el('conversationUpdates'), label: "Loading…", pending: "Loading earlier messages…" }));
  el('showNewMessages').addEventListener('click', latest);
  el('privateMessages').addEventListener('scroll', () => {
    const list = el('privateMessages'); if (list.scrollHeight - list.scrollTop - list.clientHeight < 64) { unread = 0; el('showNewMessages').hidden = true; }
  });
  document.addEventListener('visibilitychange', scheduleRefresh);
  el('messageForm').addEventListener('submit', (event) => {
    event.preventDefault(); const button = event.currentTarget.querySelector('button'); if (button.disabled) return;
    const body = el('messageBody').value; const current = generation;
    if (!sendingDraft || sendingDraft.body !== body) sendingDraft = { body, id: requestId() };
    task(button, async () => {
      el('messageFields').disabled = true;
      const result = await scoped('communitySendMessage', { body, request_id: sendingDraft.id });
      if (current !== generation) return;
      sendingDraft = null; el('messageBody').value = ''; el('messageStatus').classList.remove('is-error');
      const saved = result.notification_pending ? "Your reply has been saved. We are retrying the email notification." : "Your reply has been sent and the other person has been notified by email.";
      try { await load(false, true); if (current === generation) el('messageStatus').textContent = saved; }
      catch (_) { if (current === generation) el('messageStatus').textContent = saved + " We could not refresh the conversation. Select “Refresh conversation”."; }
    }, { output: el('messageStatus'), label: "Sending…", pending: "Sending your reply. Please wait.", failed: "Not sent. Your message is still here. Select “Reply” again to resend without creating a duplicate." }).finally(() => { el('messageFields').disabled = false; });
  });
  ['closeConversation', 'blockConversation'].forEach((name) => el(name).addEventListener('click', () => {
    if (!confirm(name === 'blockConversation' ? "Block the other person and end this conversation?" : "End this conversation? Neither person will be able to send further messages.")) return;
    task(el(name), async () => { await scoped('communityEndConversation', { block: name === 'blockConversation' ? 'true' : 'false' }); await load(); });
  }));
  el('revokeAccess').addEventListener('click', () => {
    if (!confirm("Invalidate previous email links and sessions on other devices? This page will stay open and a new link will be sent to your registered email address.")) return;
    task(el('revokeAccess'), async () => {
      const result = await scoped('communityRevokeAccess');
      if (!/^[a-f0-9]{64}$/.test(result.session || '')) throw new Error("We could not read the revocation result.");
      store(result.session); status.textContent = "Previous links have been revoked. A new link has been sent to your registered email address.";
    });
  });
  el('privateReportForm').addEventListener('submit', (event) => { event.preventDefault(); const button = event.currentTarget.querySelector('button');
    task(button, async () => { await scoped('communityReport', { reason: el('reportReason').value }); status.textContent = "Your report has been received and will be reviewed."; el('reportReason').value = ''; });
  });
  el('deleteReply').addEventListener('click', () => {
    if (!confirm("Hide this reply? The public page may take a little while to update.")) return;
    task(el('deleteReply'), async () => { await scoped('communityDeleteReply'); await load(); });
  });
  el('leaveConversation').addEventListener('click', forget); el('leaveReply').addEventListener('click', forget);
  (async () => {
    if (!['reply', 'conversation'].includes(kind) || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,159}$/.test(scopeId)) { status.textContent = "Open the private link from your email or the confirmation page shown after sending."; return; }
    try {
      await available();
      if (/^[a-f0-9]{64}$/.test(access)) { await openLink(); return; }
      if (linkWasPresent) { recover(brokenLinkMessage); return; }
      try { session = sessionStorage.getItem(key) || ''; } catch (_) {}
      if (session) await load(); else recover("Open the link from your email. You can reuse it. If you cannot find the email, request another copy below.");
    } catch (error) { recover(error.message); }
  })();
})();
