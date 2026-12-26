(() => {
  'use strict';
  let variantCatalogueRequest;
  function loadVariantCatalogue() {
    if (!variantCatalogueRequest) {
      variantCatalogueRequest = fetch("/assets/data/learn-german/conversation-variants-en.json?v=20261203").then(response => {
        if (!response.ok) throw new Error('Conversation variants unavailable');
        return response.json();
      }).catch(error => { variantCatalogueRequest = undefined; throw error; });
    }
    return variantCatalogueRequest;
  }
  function mount(article) {
    if (!article) return;

    const audio = window.JCGermanAudio;
    const speechAvailable = audio.hasClips || audio.available();
    const speedKey = 'jconnect-learn-playback-rate';
    const speedControls = [];
    let speed = 1;
    try { speed = Number(localStorage.getItem(speedKey) || 1); } catch {}
    speed = audio.setRate(speed);
    function playbackSpeedControl() {
      const label = document.createElement('label');
      label.className = 'learn-playback-speed';
      const text = document.createElement('span');
      text.textContent = "Playback speed";
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '0.6';
      input.max = '1.5';
      input.step = '0.1';
      input.value = String(speed);
      input.setAttribute('aria-label', "Playback speed");
      const value = document.createElement('output');
      function update() {
        input.value = String(speed);
        value.textContent = speed.toFixed(1) + "×";
        input.setAttribute('aria-valuetext', value.textContent);
      }
      update();
      speedControls.push(update);
      input.addEventListener('input', () => {
        speed = audio.setRate(input.value);
        try { localStorage.setItem(speedKey, String(speed)); } catch {}
        speedControls.forEach(sync => sync());
      });
      label.append(text, input, value);
      return label;
    }
    // Only offer a page-wide rate control for actual dialogue or dedicated language study.
    // Ordinary guides may contain isolated German phrases with their own play/copy buttons.
    const hasPlayablePhrase = selector => [...article.querySelectorAll(selector)].some(element => element.textContent.trim());
    const isLearningPage = /^\/germany\/(?:ja|en)\/learn-german\//.test(window.location.pathname);
    const hasConversation = hasPlayablePhrase('[data-learn-dialogue] [data-learn-de]');
    if (speechAvailable && (hasConversation || (isLearningPage && hasPlayablePhrase('[data-learn-de]')))) {
      const controls = document.createElement('div');
      controls.className = 'learn-playback-settings';
      controls.append(playbackSpeedControl());
      if (article.querySelector('[data-learn-spoken]')) {
        const note = document.createElement('span');
        note.className = 'learn-playback-note';
        note.textContent = "The recording uses sample names and dates. Open the template to see which details you can change.";
        controls.append(note);
      }
      article.prepend(controls);
    }
    const icons = {
      speech: '<path d="M3 9v6h4l5 4V5L7 9H3Zm13 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
      copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
      play: '<path d="m8 5 12 7-12 7V5Z"/>',
      stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
      scroll: '<path d="M6 4v16m0 0-3-3m3 3 3-3m6-12h6m-6 5h6m-6 5h6m-6 5h6"/>',
      eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'
    };
    const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
    const status = document.createElement('div');
    status.className = 'learn-action-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    document.body.append(status);
    let statusTimer;
    function announce(message, duration = 2500) {
      clearTimeout(statusTimer);
      status.textContent = message;
      statusTimer = setTimeout(() => { status.textContent = ''; }, duration);
    }
    function button(label, symbol, iconOnly = false) {
      const control = document.createElement('button');
      control.type = 'button';
      control.lang = document.documentElement.lang;
      control.className = `learn-action${iconOnly ? ' learn-action--icon' : ''}`;
      control.setAttribute('aria-label', label);
      control.title = label;
      control.innerHTML = `${icon(symbol)}${iconOnly ? '' : `<span>${label}</span>`}`;
      return control;
    }
    function setPlaybackButton(control, playing) {
      control.setAttribute('aria-pressed', String(playing));
      const label = playing ? "Stop playback" : control.dataset.label;
      control.setAttribute('aria-label', label);
      control.title = label;
      const labelVisible = !control.classList.contains('learn-action--icon');
      control.innerHTML = `${icon(playing ? 'stop' : control.dataset.icon)}${labelVisible ? `<span>${label}</span>` : ''}`;
    }
    let activeControl;
    let activeTurn;
    let followFrame;
    let manualScrollUntil = 0;
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    const scrollKey = 'jconnect-learn-follow-dialogue';
    let followEnabled = !motionPreference.matches;
    try { followEnabled = localStorage.getItem(scrollKey) !== 'off' && !motionPreference.matches; } catch {}
    const followControls = [];
    function cancelFollow() { if (followFrame) cancelAnimationFrame(followFrame); followFrame = undefined; }
    function pauseFollow() { cancelFollow(); manualScrollUntil = performance.now() + 2500; }
    window.addEventListener('wheel', pauseFollow, { passive: true });
    window.addEventListener('touchstart', pauseFollow, { passive: true });
    function followTurn(turn) {
      cancelFollow();
      if (!followEnabled || performance.now() < manualScrollUntil || !turn?.getClientRects().length || !activeControl?.hasAttribute('data-learn-play-dialogue')) return;
      const rect = turn.getBoundingClientRect();
      const stickyCast = turn.closest('.learn-dialogue-stage')?.querySelector('.learn-dialogue-cast');
      const castBottom = stickyCast && getComputedStyle(stickyCast).position === 'sticky' ? Math.min(stickyCast.getBoundingClientRect().bottom + 12, window.innerHeight * .55) : 0;
      const top = Math.max(110, castBottom);
      const bottom = window.innerHeight - 80;
      if (rect.top >= top && rect.bottom <= bottom) return;
      const start = window.scrollY;
      const offset = Math.max(top + 10, window.innerHeight * .36);
      const target = Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, start + rect.top - offset));
      const distance = target - start;
      if (Math.abs(distance) < 4) return;
      if (motionPreference.matches) return;
      const beginning = performance.now();
      const duration = Math.min(1150, Math.max(650, Math.abs(distance) * 1.35));
      function step(now) {
        const progress = Math.min((now - beginning) / duration, 1);
        const easing = progress < .5 ? 2 * progress ** 2 : 1 - (-2 * progress + 2) ** 2 / 2;
        window.scrollTo({ top: start + distance * easing, behavior: 'instant' });
        followFrame = progress < 1 ? requestAnimationFrame(step) : undefined;
      }
      followFrame = requestAnimationFrame(step);
    }
    function followButton() {
      const control = button("Auto-scroll", 'scroll');
      const sync = () => control.setAttribute('aria-pressed', String(followEnabled));
      sync();
      followControls.push(sync);
      control.addEventListener('click', () => {
        followEnabled = !followEnabled;
        try { localStorage.setItem(scrollKey, followEnabled ? 'on' : 'off'); } catch {}
        followControls.forEach(update => update());
        if (!followEnabled) cancelFollow();
      });
      return control;
    }
    function setActiveTurn(turn) {
      if (activeTurn) {
        activeTurn.classList.remove('is-speaking');
        delete activeTurn.closest('.learn-dialogue--photo').dataset.activeSpeaker;
      }
      activeTurn = turn?.closest('.learn-dialogue--photo') ? turn : null;
      if (activeTurn) {
        activeTurn.classList.add('is-speaking');
        activeTurn.closest('.learn-dialogue--photo').dataset.activeSpeaker = activeTurn.classList.contains('is-own') ? 'own' : 'other';
        followTurn(activeTurn);
      }
    }
    let generation = 0;
    function stopReading() {
      generation += 1;
      cancelFollow();
      audio.stop();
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
        clearTimeout(statusTimer);
        status.textContent = '';
        const token = generation;
        const entries = typeof texts === 'function' ? texts() : texts;
        activeControl = control;
        setPlaybackButton(control, true);
        function speak(index) {
          if (token !== generation) return;
          if (index >= entries.length) {
            stopReading();
            return;
          }
          const entry = entries[index];
          setActiveTurn(typeof entry === 'string' ? null : entry.turn);
          const phrase = typeof entry === 'string' ? entry : entry.text;
          const own = typeof entry !== 'string' && entry.own;
          audio.play(phrase, {
            own,
            ended: () => speak(index + 1),
            failed: () => {
              if (token !== generation) return;
              stopReading();
              const hasRecording = audio.hasClip?.(phrase, own);
              const message = hasRecording === false
                ? "This example does not have a recording yet. Enable German text-to-speech on your device and try again."
                : "Unable to play the audio. Check your connection or your device’s audio settings.";
              announce(message, 6000);
            }
          });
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
    function copyButton(text, label = "Copy German text", iconOnly = true) {
      const control = button(label, 'copy', iconOnly);
      control.addEventListener('click', async () => {
        try { await copyText(text); announce("Copied"); }
        catch { announce("Could not copy. Select the text and copy it manually."); }
      });
      return control;
    }
    function dialogueSpeechEntry(element) {
      const text = element.dataset.learnSpoken || element.textContent.trim();
      const turn = element.closest('.learn-dialogue-turn');
      if (!turn) return text;
      // Explicit voice slots keep the generated audio aligned with the portrait.
      const voice = element.dataset.learnVoice;
      const own = voice ? voice === 'dialogue' : turn.classList.contains('is-own');
      return { text, own, turn };
    }
    function setupPhrase(element) {
      const text = element.textContent.trim();
      if (!text) return;
      if (element.hasAttribute('data-learn-inline')) {
        if (speechAvailable) element.after(speechButton(`Listen to “${text}”`, 'speech', [text], true));
        return;
      }
      const actions = document.createElement('div');
      actions.className = 'learn-inline-actions';
      const speechEntry = dialogueSpeechEntry(element);
      if (speechAvailable) actions.append(speechButton("Listen in German", 'speech', [speechEntry], true));
      actions.append(copyButton(text));
      const container = element.closest('.learn-dialogue-bubble') || element.parentElement;
      if (speechAvailable && element.dataset.learnSpoken) {
        const example = document.createElement('details');
        example.className = 'learn-spoken-example';
        const summary = document.createElement('summary');
        summary.lang = document.documentElement.lang;
        const template = element.dataset.learnTemplate;
        summary.textContent = template ? "Show the template" : "Show the spoken example";
        const phrase = document.createElement('p');
        phrase.lang = 'de';
        phrase.textContent = template || element.dataset.learnSpoken;
        example.append(summary, phrase);
        if (template) example.append(copyButton(template, "Copy template", false));
        container.append(example);
      }
      container.append(actions);
    }
    article.querySelectorAll('[data-learn-de]').forEach(setupPhrase);
    article.querySelectorAll('[data-learn-dialogue]').forEach(dialogue => {
      const toolbar = dialogue.querySelector('[data-learn-dialogue-toolbar]');
      const phrases = () => [...dialogue.querySelectorAll('[data-learn-de]')].map(dialogueSpeechEntry);
      if (speechAvailable) {
        const play = speechButton("Play the whole conversation", 'play', phrases);
        play.dataset.learnPlayDialogue = '';
        toolbar.append(play);
      }
      const toggle = button("Hide English", 'eye');
      toggle.setAttribute('aria-pressed', 'false');
      toggle.addEventListener('click', () => {
        const hidden = toggle.getAttribute('aria-pressed') !== 'true';
        dialogue.querySelectorAll('[data-learn-translation]').forEach(element => { element.hidden = hidden; });
        toggle.setAttribute('aria-pressed', String(hidden));
        const label = hidden ? "Show English" : "Hide English";
        toggle.setAttribute('aria-label', label);
        toggle.title = label;
        toggle.querySelector('span').textContent = label;
      });
      toolbar.append(toggle);
      if (speechAvailable) toolbar.append(playbackSpeedControl(), followButton());
      const variantKey = dialogue.dataset.learnVariantKey;
      if (!variantKey) return;
      const tabs = [...dialogue.querySelectorAll('[data-learn-variant]')];
      const panel = dialogue.querySelector('[data-learn-variant-panel]');
      const turnList = panel.querySelector('.learn-dialogue-turns');
      const nodes = [[...turnList.children]];
      let selectedVariant = 0;
      let variantRequestVersion = 0;
      function createTurn(entry) {
        const turn = document.createElement('li');
        turn.className = `learn-dialogue-turn${entry.own ? ' is-own' : ''}`;
        const message = document.createElement('div');
        message.className = 'learn-dialogue-message';
        const role = document.createElement('span');
        role.className = 'learn-dialogue-role';
        role.textContent = entry.role;
        const bubble = document.createElement('div');
        bubble.className = 'learn-dialogue-bubble';
        const german = document.createElement('p');
        german.className = 'learn-dialogue-german';
        german.lang = 'de';
        german.dataset.learnDe = '';
        german.dataset.learnVoice = entry.voice;
        german.textContent = entry.de;
        const japanese = document.createElement('p');
        japanese.className = 'learn-dialogue-japanese';
        japanese.dataset.learnTranslation = '';
        japanese.textContent = entry.ja;
        bubble.append(german, japanese);
        message.append(role, bubble);
        turn.append(message);
        setupPhrase(german);
        return turn;
      }
      async function selectVariant(index) {
        const request = ++variantRequestVersion;
        if (index === selectedVariant) { panel.removeAttribute('aria-busy'); return; }
        stopReading();
        if (!nodes[index]) {
          panel.setAttribute('aria-busy', 'true');
          try {
            const catalogue = await loadVariantCatalogue();
            if (request !== variantRequestVersion || !dialogue.isConnected) return;
            const variant = catalogue[variantKey]?.[index - 1];
            if (!variant) throw new Error('Unknown conversation variant');
            nodes[index] = variant.turns.map(createTurn);
          } catch {
            if (request === variantRequestVersion && dialogue.isConnected) announce("We couldn't load the conversation. Please try again.");
            return;
          } finally {
            if (request === variantRequestVersion) panel.removeAttribute('aria-busy');
          }
        } else panel.removeAttribute('aria-busy');
        // Stop playback again if the reader started the old set while loading.
        stopReading();
        turnList.replaceChildren(...nodes[index]);
        const hiddenTranslations = toggle.getAttribute('aria-pressed') === 'true';
        turnList.querySelectorAll('[data-learn-translation]').forEach(element => { element.hidden = hiddenTranslations; });
        selectedVariant = index;
        tabs.forEach((tab, position) => {
          tab.setAttribute('aria-selected', String(position === index));
          tab.tabIndex = position === index ? 0 : -1;
        });
        panel.setAttribute('aria-labelledby', tabs[index].id);
      }
      tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => selectVariant(index));
        tab.addEventListener('keydown', event => {
          const keys = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
          if (!(event.key in keys)) return;
          event.preventDefault();
          selectVariant(keys[event.key]);
          tabs[keys[event.key]].focus();
        });
      });
    });
    article.querySelectorAll('[data-learn-mail]').forEach(template => {
      const lines = [...template.querySelectorAll('.article-quote-line')].map(line => line.textContent);
      const preceding = template.previousElementSibling;
      const subject = preceding?.textContent?.match(/^(?:件名|Betreff|Subject)[：:]\s*(.+)$/u)?.[1];
      const text = `${subject ? `Betreff: ${subject}\n\n` : ''}${lines.join('\n')}`;
      const actions = document.createElement('div');
      actions.className = 'learn-inline-actions';
      actions.append(copyButton(text, "Copy email text", false));
      template.append(actions);
    });
    window.addEventListener('pagehide', stopReading);
    return {
      destroy() {
        stopReading();
        clearTimeout(statusTimer);
        status.remove();
        window.removeEventListener('pagehide', stopReading);
        window.removeEventListener('wheel', pauseFollow);
        window.removeEventListener('touchstart', pauseFollow);
      }
    };
  }
  window.JCLearnArticle = { mount };
  const article = document.querySelector('.article-body');
  if (article?.querySelector('[data-learn-de], [data-learn-mail]')) mount(article);
})();
