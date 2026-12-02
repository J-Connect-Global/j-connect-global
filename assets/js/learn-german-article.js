(() => {
  'use strict';
  const article = document.querySelector('.article-body');
  if (!article) return;

  const speechAvailable = typeof window.speechSynthesis?.speak === 'function'
    && typeof window.SpeechSynthesisUtterance === 'function';
  const icons = {
    speech: '<path d="M3 9v6h4l5 4V5L7 9H3Zm13 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    play: '<path d="m8 5 12 7-12 7V5Z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'
  };
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
  const status = document.createElement('div');
  status.className = 'learn-action-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  document.body.append(status);
  let statusTimer;
  function announce(message) {
    clearTimeout(statusTimer);
    status.textContent = message;
    statusTimer = setTimeout(() => { status.textContent = ''; }, 2500);
  }
  function button(label, symbol, iconOnly = false) {
    const control = document.createElement('button');
    control.type = 'button';
    control.lang = 'ja';
    control.className = `learn-action${iconOnly ? ' learn-action--icon' : ''}`;
    control.setAttribute('aria-label', label);
    control.title = label;
    control.innerHTML = `${icon(symbol)}${iconOnly ? '' : `<span>${label}</span>`}`;
    return control;
  }
  function setPlaybackButton(control, playing) {
    control.setAttribute('aria-pressed', String(playing));
    const label = playing ? '読み上げを停止' : control.dataset.label;
    control.setAttribute('aria-label', label);
    control.title = label;
    const labelVisible = !control.classList.contains('learn-action--icon');
    control.innerHTML = `${icon(playing ? 'stop' : control.dataset.icon)}${labelVisible ? `<span>${label}</span>` : ''}`;
  }
  let activeControl;
  let activeTurn;
  function setActiveTurn(turn) {
    if (activeTurn) {
      activeTurn.classList.remove('is-speaking');
      delete activeTurn.closest('.learn-dialogue--photo').dataset.activeSpeaker;
    }
    activeTurn = turn?.closest('.learn-dialogue--photo') ? turn : null;
    if (activeTurn) {
      activeTurn.classList.add('is-speaking');
      activeTurn.closest('.learn-dialogue--photo').dataset.activeSpeaker = activeTurn.classList.contains('is-own') ? 'own' : 'other';
    }
  }
  let generation = 0;
  function stopReading() {
    generation += 1;
    if (speechAvailable) window.speechSynthesis.cancel();
    if (activeControl) setPlaybackButton(activeControl, false);
    activeControl = null;
    setActiveTurn(null);
  }
  function speechButton(label, symbol, texts, iconOnly = false) {
    const control = button(label, symbol, iconOnly);
    control.dataset.label = label;
    control.dataset.icon = symbol;
    control.setAttribute('aria-pressed', 'false');
    control.addEventListener('click', () => {
      if (activeControl === control) {
        stopReading();
        return;
      }
      stopReading();
      const token = generation;
      activeControl = control;
      setPlaybackButton(control, true);
      const voices = (window.speechSynthesis.getVoices?.() || []).filter(entry => /^de(?:[-_]|$)/i.test(entry.lang));
      function speak(index) {
        if (token !== generation) return;
        if (index >= texts.length) {
          stopReading();
          return;
        }
        const entry = texts[index];
        setActiveTurn(typeof entry === 'string' ? null : entry.turn);
        const phrase = typeof entry === 'string' ? entry : entry.text;
        const utterance = new SpeechSynthesisUtterance(phrase.replace(/\[[^\]]+\]/g, '…'));
        const voice = voices[typeof entry === 'string' || !entry.own ? 0 : 1] || voices[0];
        utterance.lang = 'de-DE';
        utterance.rate = 0.9;
        if (voice) utterance.voice = voice;
        utterance.onend = () => speak(index + 1);
        utterance.onerror = () => {
          if (token !== generation) return;
          stopReading();
          announce('音声を再生できませんでした。端末の音声設定を確認してください。');
        };
        try { window.speechSynthesis.speak(utterance); }
        catch { stopReading(); announce('音声を再生できませんでした。'); }
      }
      speak(0);
    });
    return control;
  }
  async function copyText(text) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      const previousFocus = document.activeElement;
      textarea.value = text;
      textarea.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';
      document.body.append(textarea);
      textarea.select();
      try {
        if (!document.execCommand('copy')) throw new Error('Copy unavailable');
      } finally {
        textarea.remove();
        previousFocus?.focus();
      }
    }
  }
  function copyButton(text, label = 'ドイツ語をコピー', iconOnly = true) {
    const control = button(label, 'copy', iconOnly);
    control.addEventListener('click', async () => {
      try { await copyText(text); announce('コピーしました'); }
      catch { announce('コピーできませんでした。文章を選択してコピーしてください。'); }
    });
    return control;
  }
  article.querySelectorAll('[data-learn-de]').forEach(element => {
    const text = element.textContent.trim();
    if (!text) return;
    const actions = document.createElement('div');
    actions.className = 'learn-inline-actions';
    const turn = element.closest('.learn-dialogue-turn');
    const speechEntry = turn ? { text, own: turn.classList.contains('is-own'), turn } : text;
    if (speechAvailable) actions.append(speechButton('ドイツ語を聞く', 'speech', [speechEntry], true));
    actions.append(copyButton(text));
    const container = element.closest('.learn-dialogue-bubble') || element.parentElement;
    container.append(actions);
  });
  article.querySelectorAll('[data-learn-dialogue]').forEach(dialogue => {
    const toolbar = dialogue.querySelector('[data-learn-dialogue-toolbar]');
    const phrases = [...dialogue.querySelectorAll('[data-learn-de]')].map(element => ({
      text: element.textContent.trim(),
      own: Boolean(element.closest('.learn-dialogue-turn.is-own')),
      turn: element.closest('.learn-dialogue-turn')
    }));
    if (speechAvailable) toolbar.append(speechButton('会話を通して聞く', 'play', phrases));
    const toggle = button('日本語を隠す', 'eye');
    toggle.setAttribute('aria-pressed', 'false');
    toggle.addEventListener('click', () => {
      const hidden = toggle.getAttribute('aria-pressed') !== 'true';
      dialogue.querySelectorAll('[data-learn-translation]').forEach(element => { element.hidden = hidden; });
      toggle.setAttribute('aria-pressed', String(hidden));
      const label = hidden ? '日本語を表示' : '日本語を隠す';
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
      toggle.querySelector('span').textContent = label;
    });
    toolbar.append(toggle);
  });
  article.querySelectorAll('[data-learn-mail]').forEach(template => {
    const lines = [...template.querySelectorAll('.article-quote-line')].map(line => line.textContent);
    const preceding = template.previousElementSibling;
    const subject = preceding?.textContent?.match(/^(?:件名[：:]|Betreff[：:])\s*(.+)$/u)?.[1];
    const text = `${subject ? `Betreff: ${subject}\n\n` : ''}${lines.join('\n')}`;
    const actions = document.createElement('div');
    actions.className = 'learn-inline-actions';
    actions.append(copyButton(text, 'メール文をコピー', false));
    template.append(actions);
  });
  window.addEventListener('pagehide', stopReading);
})();
