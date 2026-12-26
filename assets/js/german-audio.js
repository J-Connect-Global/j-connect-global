// The publication step fills the catalogue with verified audio files.
(() => {
  'use strict';
  let active;
  let rate = 1;
  let rateSelected = false;
  function setRate(value) {
    const parsed = Number(value);
    rate = Number.isFinite(parsed) ? Math.min(1.5, Math.max(0.6, parsed)) : 1;
    rateSelected = true;
    if (active?.audio) active.audio.playbackRate = rate;
    return rate;
  }
  const catalogue = window.JCGermanClips || {};
  const normalize = text => text.normalize('NFC').replace(/\s+/gu, ' ').trim();
  const nativeSpeech = () => typeof window.speechSynthesis?.speak === 'function'
    && typeof window.SpeechSynthesisUtterance === 'function';
  const clip = (text, own) => catalogue[(own ? 'dialogue:' : 'standard:') + normalize(text)];

  function stop() {
    const previous = active;
    active = null;
    if (previous?.audio) {
      previous.audio.onended = previous.audio.onerror = null;
      previous.audio.pause();
      previous.audio.removeAttribute('src');
      previous.audio.load();
    }
    previous?.controller.abort();
    if (previous?.utterance) window.speechSynthesis?.cancel();
  }

  function play(text, { own = false, remote, ended = () => {}, failed = () => {} } = {}) {
    stop();
    const session = { controller: new AbortController() };
    active = session;
    function finish(callback, event) {
      if (active !== session) return;
      active = null;
      callback(event);
    }
    function fallback() {
      if (active !== session) return;
      if (!nativeSpeech()) return finish(failed);
      const utterance = new SpeechSynthesisUtterance(text.replace(/\[[^\]]+\]/g, '…'));
      session.utterance = utterance;
      utterance.lang = 'de-DE';
      utterance.rate = rateSelected ? rate : 0.9;
      const voices = (window.speechSynthesis.getVoices?.() || []).filter(v => /^de(?:[-_]|$)/i.test(v.lang));
      utterance.voice = (own ? voices[1] : null) || voices[0] || null;
      utterance.onend = () => finish(ended);
      utterance.onerror = event => finish(failed, event);
      try { window.speechSynthesis.speak(utterance); } catch { finish(failed); }
    }
    async function start() {
      const file = clip(text, own);
      if (!file && !remote) return fallback();
      try {
        const source = file ? '/assets/audio/de/' + file + '.mp3' : await remote(text, session.controller.signal);
        if (active !== session) return;
        const audio = new Audio(source);
        session.audio = audio;
        audio.playbackRate = rate;
        audio.preservesPitch = true;
        let recovered = false;
        function recover() {
          if (recovered || active !== session) return;
          recovered = true;
          audio.onended = audio.onerror = null;
          fallback();
        }
        audio.onended = () => finish(ended);
        audio.onerror = recover;
        try { await audio.play(); } catch { recover(); }
      } catch { fallback(); }
    }
    void start();
  }

  window.JCGermanAudio = {
    play, stop, setRate, available: (text, own = false) => nativeSpeech() || Boolean(text && clip(text, own)),
    hasClip: (text, own = false) => Boolean(text && clip(text, own)),
    hasClips: Object.keys(catalogue).length > 0
  };
  window.addEventListener('pagehide', stop);
})();
