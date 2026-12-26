import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { spokenGermanExample } from './german-spoken-examples.mjs';

const source = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const played = [];
class FakeAudio {
  constructor(url) { this.url = url; }
  async play() { played.push(this); }
  pause() { this.paused = true; }
  removeAttribute() {}
  load() {}
}
const window = { addEventListener() {}, JCGermanClips: { 'standard:der Termin': 'word', 'dialogue:Hallo': 'own' } };
vm.runInNewContext(source('../assets/js/german-audio.js'), { window, Audio: FakeAudio, AbortController });
const player = window.JCGermanAudio;
assert.equal(player.available('der Termin'), true);
assert.equal(player.available('unknown'), false);
assert.equal(player.hasClip(' der  Termin '), true);
assert.equal(player.hasClip('Hallo'), false);
assert.equal(player.hasClip('Hallo', true), true);
assert.equal(player.hasClip('unknown'), false);
player.play(' der  Termin ');
assert.equal(played[0].url, '/assets/audio/de/word.mp3');
assert.equal(played[0].playbackRate, 1);
assert.equal(player.setRate(0.7), 0.7);
assert.equal(played[0].playbackRate, 0.7);
player.play('Hallo', { own: true });
assert.ok(played[0].paused);
assert.equal(played[1].url, '/assets/audio/de/own.mp3');
assert.equal(played[1].playbackRate, 0.7);
assert.equal(player.setRate(2), 1.5);
assert.equal(played[1].playbackRate, 1.5);
assert.equal(spokenGermanExample('Arztpraxis [Name], guten Morgen.', 'hospital-phrases'), 'Arztpraxis Dr. Weber, guten Morgen.');
assert.equal(spokenGermanExample('Passt Ihnen [Datum] um [Uhrzeit]?'), 'Passt Ihnen der 11. August um 10 Uhr?');
assert.equal(spokenGermanExample('Ich bin seit [Datum] krank.'), 'Ich bin seit dem 11. August krank.');
assert.equal(spokenGermanExample('Guten Morgen.'), null);
let resolve;
player.play('dynamic', { remote: () => new Promise(settle => { resolve = settle; }) });
player.stop();
resolve('stale-audio');
await new Promise(settle => setImmediate(settle));
assert.equal(played.length, 2);

// A missing static clip can only use device speech; no remote call is made.
let lastUtterance;
let nativeFailure = false;
let nativeEnd = false;
class FakeUtterance { constructor(text) { this.text = text; } }
const nativeWindow = {
  addEventListener() {}, JCGermanClips: {}, SpeechSynthesisUtterance: FakeUtterance,
  speechSynthesis: { getVoices: () => [], cancel() {}, speak(utterance) { lastUtterance = utterance; } }
};
vm.runInNewContext(source('../assets/js/german-audio.js'), {
  window: nativeWindow, SpeechSynthesisUtterance: FakeUtterance, Audio: FakeAudio, AbortController
});
const nativePlayer = nativeWindow.JCGermanAudio;
const missingPhrase = 'Können Sie den Namen bitte noch einmal sagen?';
assert.equal(nativePlayer.hasClip(missingPhrase), false);
assert.equal(nativePlayer.available(missingPhrase), true);
nativePlayer.play(missingPhrase, { failed: () => { nativeFailure = true; } });
assert.equal(lastUtterance.lang, 'de-DE');
assert.equal(lastUtterance.text, missingPhrase);
lastUtterance.onerror({ error: 'voice-unavailable' });
assert.equal(nativeFailure, true);
nativePlayer.play(missingPhrase, { ended: () => { nativeEnd = true; } });
lastUtterance.onend();
assert.equal(nativeEnd, true);
assert.equal(played.length, 2);

const settings = new Map([['TTS_API_KEY', 'test'], ['CONVERSATION_MONTHLY_CHARACTERS', '5']]);
const props = { getProperty: key => settings.get(key), setProperty: (key, value) => settings.set(key, value) };
let providerCalls = 0;
const context = vm.createContext({
  PropertiesService: { getScriptProperties: () => props },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  Utilities: { formatDate: () => '2026-12' },
  CacheService: { getScriptCache: () => ({ get: () => 0, put() {} }) },
  ContentService: { MimeType: {JSON: 'json'}, createTextOutput: json => ({ setMimeType: () => JSON.parse(json) }) },
  UrlFetchApp: { fetchAll() { providerCalls++; return [{ getResponseCode: () => 503 }]; } }
});
vm.runInContext(source('../apps-script/german-audio/Code.gs'), context);
const request = parameter => context.doPost({ parameter });
assert.equal(request({ mode: 'editorial', token: 'wrong' }).code, 'DENIED');
assert.equal(request({ mode: 'conversation', text: 'Hallo' }).code, 'DENIED');
const conversation = { mode: 'conversation', consent: 'yes', text: 'Hallo' };
assert.equal(request(conversation).ok, false);
assert.equal(request(conversation).code, 'LIMIT');
assert.equal(providerCalls, 1);
assert.deepEqual([...settings.keys()], ['TTS_API_KEY', 'CONVERSATION_MONTHLY_CHARACTERS', 'CONVERSATION_USAGE_2026-12']);
console.log('Audio catalogue, role, cancellation, consent and quota tests passed.');
