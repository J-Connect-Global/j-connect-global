export const AUTH_KEY = 'jcr-auth-v1';
export const POLICY = '2026-12-03';
export const INTENT = 'jcr-sync-policy';
export const CALLBACK = '/assets/my-jconnect-auth.html';
const sdk = '/assets/js/vendor/supabase-2.120.0/supabase.js';
export async function configuration() {
  const response = await fetch('/assets/data/my-sync.json', {cache:'no-cache'});
  if (!response.ok) throw new Error('config');
  const {url, publishableKey, emailOtp} = await response.json();
  if (!url && !publishableKey) return null;
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !/^sb_publishable_[\w-]+$/.test(publishableKey)) throw new Error('config');
  return {url, publishableKey, emailOtp:emailOtp === true};
}
let clientPromise;
export function clientFor(config) {
  if (!clientPromise) clientPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = sdk;
    script.onload = () => resolve(window.supabase.createClient(config.url, config.publishableKey, {
      auth: {flowType:'pkce', storageKey:AUTH_KEY, detectSessionInUrl:false}
    }));
    script.onerror = () => reject(new Error('sdk'));
    document.head.append(script);
  });
  return clientPromise;
}
export async function otpClientFor(config) {
  await clientFor(config);
  return window.supabase.createClient(config.url, config.publishableKey, {
    auth:{flowType:'pkce', storageKey:AUTH_KEY+'-otp', persistSession:false, autoRefreshToken:false, detectSessionInUrl:false}
  });
}
