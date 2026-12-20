import { clientFor, configuration } from './my-sync-auth.js';

export async function connectAccount() {
  const config = await configuration();
  if (!config) return null;
  const client = await clientFor(config);
  return {
    auth: client.auth,
    async rpc(session, name, args = {}, signal = AbortSignal.timeout(15000)) {
      const response = await fetch(config.url + '/rest/v1/rpc/' + name, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: {
          apikey: config.publishableKey,
          Authorization: 'Bearer ' + session.access_token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(args),
        signal
      });
      if (!response.ok) throw new AccountRequestError(response.status);
      return response.json();
    }
  };
}

export class AccountRequestError extends Error {
  constructor(status) {
    super('My J-Connect request failed');
    this.status = status;
  }
}
