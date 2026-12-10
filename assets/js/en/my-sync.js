import {OWNER, owner, queued, snapshot, apply, accept, migrate, purge} from '/assets/js/my-sync-store.js';
import {AUTH_KEY, CALLBACK, INTENT, POLICY, configuration, clientFor, otpClientFor} from '/assets/js/my-sync-auth.js';

const changed = () => window.dispatchEvent(new Event('jcr-personal-changed'));
export async function start(guestData, setProfileSession = () => {}) {
  const box = document.querySelector('[data-jcr-account]');
  const status = box?.querySelector('[role=status]');
  const login = box?.querySelector('[data-login]');
  const controls = box?.querySelector('[data-account-controls]');
  const heading = box?.querySelector('strong');
  const message = text => { if (status && status.textContent !== text) status.textContent = text; };
  const config = await configuration();
  if (!config) return;
  let client, timer, retry = 1000, nextAttempt = 0, lastDisplay, stopping = false;
  function showUser(session) {
    setProfileSession(session);
    if (!box) return;
    box.querySelector('[data-signin]').hidden = !!session;
    controls.hidden = !session;
    heading.textContent = session ? "Account and cross-device sync" : "Saved in this browser";
    box.querySelector('[data-account-info]').textContent = session
      ? (session.user.email || "Signed in")
      : "Sign in to sync your saved articles and checklist items, including due dates and completion status. The first account you use for sync will import the articles and checklist items already saved in this browser.";
  }
  function schedule(delay = 200) {
    clearTimeout(timer);
    if (!stopping && owner()) timer = setTimeout(sync, Math.max(delay, nextAttempt - Date.now()));
  }
  async function localExit(uid, clear = true) {
    stopping = true;
    clearTimeout(timer);
    if (owner() === uid) localStorage.removeItem(OWNER);
    if (clear) purge(uid);
    changed();
    try { if (navigator.onLine) await client.auth.signOut({scope:'local'}); } finally {
      // Explicit logout must also remove the cached session while offline.
      localStorage.removeItem(AUTH_KEY);
      localStorage.removeItem(AUTH_KEY + '-code-verifier');
      location.reload();
    }
  }
  async function sync() {
    const uid = owner();
    if (!uid || stopping) return;
    if (!navigator.onLine) { message("You are offline. Changes are saved on this device and will sync when you reconnect."); return; }
    try {
      await navigator.locks.request('jcr-sync-' + uid, async () => {
        if (stopping || owner() !== uid) return;
        const {data:{session}} = await client.auth.getSession();
        if (!session || session.user.id !== uid) return;
        const base = snapshot(uid), entries = queued(uid);
        const merged = entries.length ? apply(base.items, entries) : null;
        const keys = new Set(entries.flatMap(({batch}) => batch.ops.map(op => op.key)));
        const patch = merged ? Object.fromEntries([...keys].map(key => [key, merged[key]])) : null;
        // Bind this particular request to the session we just checked, even if a different tab switches accounts.
        const response = await fetch(config.url + '/rest/v1/rpc/my_jconnect_sync', {
          method: 'POST', cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer',
          headers:{apikey:config.publishableKey, Authorization:'Bearer ' + session.access_token, 'Content-Type':'application/json'},
          body:JSON.stringify({expected:base.revision, document:patch}), signal:AbortSignal.timeout(15000)
        });
        if (stopping || owner() !== uid) return;
        if (response.status === 403) {
          const error = await response.json();
          if (error.code === '42501' && error.message === 'Session ended') {
            await localExit(uid); return;
          }
        }
        if (response.status === 402 || response.status === 429) {
          nextAttempt = Date.now() + 600000;
          message("The sync service has reached its usage limit. Your changes are saved on this device. We’ll try syncing them again later.");
          schedule(600000);
          return;
        }
        if (!response.ok) throw new Error('sync');
        const remote = await response.json();
        if (owner() !== uid || stopping) return;
        const before = JSON.stringify(apply(base.items, queued(uid)));
        if (remote.accepted) accept(uid, {...remote, items:merged}, entries);
        else if (remote.items !== null) accept(uid, remote, []);
        const after = JSON.stringify(apply(snapshot(uid).items, queued(uid)));
        if (before !== after) changed();
        retry = 1000; nextAttempt = 0;
        if (queued(uid).length) { message("Syncing changes…"); schedule(100); }
        else { message("Up to date"); if (document.visibilityState !== 'hidden') schedule(30000); }
      });
    } catch {
      message("Changes are saved on this device. Sync will retry when a connection is available.");
      schedule(retry); retry = Math.min(retry * 2, 60000);
    }
  }
  window.addEventListener('jcr-sync-pending', () => { message("Saved on this device. Waiting to sync."); schedule(); });
  window.addEventListener('online', () => schedule(0));
  window.addEventListener('offline', () => { if (owner()) message("You are offline. Sync will resume when you reconnect."); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') schedule(0); });
  window.addEventListener('pageshow', () => schedule(0));
  window.addEventListener('storage', e => {
    if (owner() && e.key?.startsWith('jcr:user:' + owner() + ':')) { changed(); }
  });
  async function connect() {
    client = await clientFor(config);
    if (lastDisplay !== undefined) return;
    client.auth.onAuthStateChange((event, session) => {
      // The SDK holds its auth lock during this callback. Network I/O runs after it returns.
      if (stopping) return;
      const uid = session?.user.id;
      if (uid) {
        try {
          const previous = owner();
          if (previous && previous !== uid) purge(previous);
          if (previous !== uid || !localStorage.getItem('jcr:guest-imported')) {
            const guest = guestData();
            migrate(uid, guest.saved, guest.tasks);
            localStorage.setItem(OWNER, uid);
          }
          if (lastDisplay !== uid) { changed(); showUser(session); }
          lastDisplay = uid;
          schedule(0);
        } catch { message("Check the available storage on this device. Your existing data is still here."); }
      } else {
        const previous = owner();
        if (previous && !navigator.onLine) {
          showUser({user:{}});
          message("You are offline. Sync will resume when you reconnect.");
          return;
        }
        if (previous) { localStorage.removeItem(OWNER); if (!queued(previous).length) purge(previous); changed(); }
        lastDisplay = null; showUser(null);
        if (event === 'SIGNED_OUT') message("Sign in with the same account to resume syncing.");
      }
    });
  }
  showUser(null);
  const consent = box?.querySelector('[data-sync-consent]');
  consent?.addEventListener('change', () => { login.disabled = !consent.checked; });
  const form = box?.querySelector('[data-email-otp]');
  if (config.emailOtp && form) {
    form.hidden = false;
    const email = form.querySelector('[data-otp-email]'), code = form.querySelector('[data-otp-code]');
    const send = form.querySelector('[data-otp-send]'), verify = form.querySelector('[data-otp-verify]');
    const resend = form.querySelector('[data-otp-resend]'), change = form.querySelector('[data-otp-change]');
    const fields = form.querySelector('[data-otp-code-fields]');
    let address = '', busy = false, cooldown = 0, ephemeral;
    function update() {
      send.hidden = !!address;
      fields.hidden = !address;
      email.readOnly = !!address || busy;
      code.required = !!address;
      send.disabled = busy || !consent.checked || Date.now() < cooldown;
      verify.disabled = busy || !consent.checked;
      resend.disabled = busy || !consent.checked || Date.now() < cooldown;
      change.disabled = busy;
    }
    async function requestCode() {
      if (busy || !consent.checked || Date.now() < cooldown || !email.reportValidity()) return;
      busy = true; update();
      try {
        ephemeral = await otpClientFor(config);
        const target = email.value.trim();
        const {error} = await ephemeral.auth.signInWithOtp({email:target,options:{shouldCreateUser:true}});
        if (error) throw error;
        address = target;
        code.value = '';
        cooldown = Date.now()+60000;
        setTimeout(update,60010);
        message("Verification code sent. Check your email.");
      } catch {
        cooldown = Date.now()+60000;
        setTimeout(update,60010);
        message("Could not send a verification code. Wait and try again.");
      } finally { busy = false; update(); if (address) code.focus(); }
    }
    form.addEventListener('submit',async event => {
      event.preventDefault();
      if (!address) { await requestCode(); return; }
      if (busy || !consent.checked || !/^[0-9]{6}$/.test(code.value)) return;
      busy = true; update();
      try {
        const {data,error} = await ephemeral.auth.verifyOtp({email:address,token:code.value,type:'email'});
        if (error || !data.session || !consent.checked) throw new Error('verify');
        // Only adopt a persistent session after the authenticated consent RPC succeeds.
        const recorded = await ephemeral.rpc('my_jconnect_consent',{policy:POLICY});
        if (recorded.error || !consent.checked) throw new Error('consent');
        await connect();
        const {error:sessionError} = await client.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
        if (sessionError) throw sessionError;
        code.value = ''; email.value = ''; address = ''; ephemeral = undefined;
      } catch { code.value = ''; message("Could not sign in. Check your code and its expiry, and request a new code if needed."); }
      finally { busy = false; update(); }
    });
    resend.addEventListener('click',requestCode);
    change.addEventListener('click',() => {
      address = ''; code.value = ''; ephemeral = undefined; update(); email.focus();
    });
    consent.addEventListener('change',update);
    update();
  }
  login?.addEventListener('click', async () => {
    if (!consent.checked) return;
    login.disabled = true;
    try {
      sessionStorage.setItem(INTENT, POLICY);
      sessionStorage.setItem('jcr-sync-language', document.documentElement.lang === 'en' ? 'en' : 'ja');
      await connect();
      const {error} = await client.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + CALLBACK, queryParams:{prompt:'select_account'}}});
      if (error) throw error;
    } catch { message("Sign-in could not start. Check your connection and try again."); }
    finally { login.disabled = !consent.checked; }
  });
  document.querySelectorAll('[data-logout]').forEach(button => button.addEventListener('click', async () => {
    const uid = owner();
    if (!uid || (queued(uid).length && !confirm("There are unsynced changes. Remove them from this device and sign out without a backup?"))) return;
    await localExit(uid);
  }));
  controls?.querySelector('[data-delete]').addEventListener('click', async event => {
    const uid = owner();
    if (!uid || !confirm("Delete your My J-Connect account and all synced data? This is permanent.")) return;
    const button = event.currentTarget;
    button.disabled = true;
    stopping = true;
    try {
      await navigator.locks.request('jcr-sync-' + uid, async () => {
        const {data:{session}} = await client.auth.getSession();
        if (owner() !== uid || session?.user.id !== uid) throw new Error('session');
        const response = await fetch(config.url + '/rest/v1/rpc/my_jconnect_delete', {
          method:'POST', headers:{apikey:config.publishableKey, Authorization:'Bearer ' + session.access_token, 'Content-Type':'application/json'},
          body:'{}', credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(15000)
        });
        if (!response.ok) throw new Error('delete');
        await localExit(uid);
      });
    } catch { stopping = false; button.disabled = false; message("Deletion could not be confirmed. Reconnect and try again."); schedule(30000); }
  });
  if (owner() || localStorage.getItem(AUTH_KEY)) await connect();
}
