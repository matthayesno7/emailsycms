// Checks an authorisation request (the query on /oauth/authorize, or the form posted back from it).
import type { SupabaseClient } from '@supabase/supabase-js';
import { SCOPE, sameRedirect } from './oauth';

export type AuthRequest = {
  client_id: string; client_name: string; redirect_uri: string; state: string | null;
  code_challenge: string; scope: string; resource: string | null;
};

// fatal: show the error on the page (we can't trust the redirect). redirect: send the error back to the client.
export async function checkAuthRequest(db: SupabaseClient, q: URLSearchParams):
  Promise<{ ok: AuthRequest } | { fatal: string } | { redirect: string }> {
  const client_id = q.get('client_id') || '';
  const redirect_uri = q.get('redirect_uri') || '';
  if (!client_id) return { fatal: 'The sign-in request has no client_id.' };
  const { data: client } = await db.from('oauth_clients').select('client_name, redirect_uris').eq('client_id', client_id).maybeSingle();
  if (!client) return { fatal: 'This app isn’t registered with Mise. Try connecting again from Claude.' };
  const uris: string[] = client.redirect_uris || [];
  const match = redirect_uri ? uris.find((u) => sameRedirect(u, redirect_uri)) : uris.length === 1 ? uris[0] : undefined;
  if (!match) return { fatal: 'The return address in this sign-in request doesn’t match the app’s registration.' };
  const back = redirect_uri || match;

  const state = q.get('state');
  const err = (error: string, description: string) => {
    const u = new URL(back);
    u.searchParams.set('error', error);
    u.searchParams.set('error_description', description);
    if (state) u.searchParams.set('state', state);
    return { redirect: u.toString() };
  };
  if (q.get('response_type') !== 'code') return err('unsupported_response_type', 'Only response_type=code is supported.');
  const code_challenge = q.get('code_challenge') || '';
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(code_challenge)) return err('invalid_request', 'A PKCE code_challenge is required.');
  if ((q.get('code_challenge_method') || 'plain') !== 'S256') return err('invalid_request', 'code_challenge_method must be S256.');
  // There's one level of access ("mise"); other requested scopes (e.g. offline_access) are ignored.
  return { ok: { client_id, client_name: client.client_name, redirect_uri: back, state, code_challenge, scope: SCOPE, resource: q.get('resource') } };
}
