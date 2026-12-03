// A separate web app. Never store inputs, generated conversations or OAuth tokens.
function doPost(event) {
  function json(value) {
    return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
  }
  try {
    const params = event.parameter;
    const batch = params.mode === 'editorial';
    const props = PropertiesService.getScriptProperties();
    const apiKey = props.getProperty('TTS_API_KEY');
    if (!apiKey) return json({ok: false, code: 'UNCONFIGURED'});
    let items;
    if (batch) {
      const expected = props.getProperty('EDITORIAL_TOKEN');
      if (!expected || expected.length < 32 || params.token !== expected) return json({ok: false, code: 'DENIED'});
      items = JSON.parse(params.items);
    } else {
      if (params.mode !== 'conversation' || params.consent !== 'yes') return json({ok: false, code: 'DENIED'});
      items = [{text: params.text, voice: 'de-DE-Chirp3-HD-Charon'}];
    }
    const voices = ['de-DE-Chirp3-HD-Charon', 'de-DE-Chirp3-HD-Kore'];
    if (!Array.isArray(items) || !items.length || items.length > 10 || !items.every(item =>
      item && voices.includes(item.voice) && typeof item.text === 'string' &&
      item.text.trim() && item.text.length <= (batch ? 1500 : 650))) return json({ok: false, code: 'INVALID'});
    const size = items.reduce((total, item) => total + Array.from(item.text).length, 0);
    if (!reserveCharacters_(props, batch, size)) return json({ok: false, code: 'LIMIT'});
    const headers = {'X-Goog-Api-Key': apiKey};
    const requests = items.map(item => ({
      url: 'https://texttospeech.googleapis.com/v1/text:synthesize',
      method: 'post', contentType: 'application/json', headers, muteHttpExceptions: true,
      payload: JSON.stringify({input: {text: item.text}, voice: {languageCode: 'de-DE', name: item.voice},
        audioConfig: {audioEncoding: 'MP3'}})
    }));
    const responses = UrlFetchApp.fetchAll(requests);
    const audio = responses.map(response => response.getResponseCode() === 200
      ? JSON.parse(response.getContentText()).audioContent || null : null);
    return json({ok: audio.every(Boolean), audio});
  } catch (error) {
    return json({ok: false, code: 'UNAVAILABLE'});
  }
}

// Reserve before sending. Failed or ambiguous provider responses retain their reservation.
function reserveCharacters_(props, batch, count) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return false;
  try {
    const now = new Date();
    const month = Utilities.formatDate(now, 'America/Los_Angeles', 'yyyy-MM');
    const group = batch ? 'EDITORIAL' : 'CONVERSATION';
    const limit = Number(props.getProperty(group + '_MONTHLY_CHARACTERS'));
    const key = group + '_USAGE_' + month;
    const used = Number(props.getProperty(key) || 0);
    if (!Number.isSafeInteger(limit) || !Number.isSafeInteger(used) || used < 0 ||
        limit <= 0 || used + count > limit) return false;
    if (!batch) {
      const cache = CacheService.getScriptCache();
      const bucket = 'conversation-minute-' + Math.floor(now.getTime() / 60000);
      const calls = Number(cache.get(bucket) || 0);
      if (calls >= 12) return false;
      cache.put(bucket, String(calls + 1), 120);
    }
    props.setProperty(key, String(used + count));
    return true;
  } finally { lock.releaseLock(); }
}
