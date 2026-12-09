import { createAdminClient } from '@/lib/supabase/admin';
import { ACCESS_TTL_S, CORS, REFRESH_TTL_S, SCOPE, newToken, oauthError, s256, sameRedirect, tokenHash } from '@/lib/oauth';

export const dynamic = 'force-dynamic';

async function params(request: Request): Promise<Record<string, string>> {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    const j = await request.json().catch(() => ({}));
    return Object.fromEntries(Object.entries(j || {}).map(([k, v]) => [k, String(v)]));
  }
  const f = new URLSearchParams(await request.text().catch(() => ''));
  return Object.fromEntries(f.entries());
}

function issued(access: string, refresh: string) {
  return Response.json(
    { access_token: access, token_type: 'Bearer', expires_in: ACCESS_TTL_S, refresh_token: refresh, scope: SCOPE },
    { headers: { ...CORS, 'Cache-Control': 'no-store', Pragma: 'no-cache' } },
  );
}
const later = (s: number) => new Date(Date.now() + s * 1000).toISOString();

// Token endpoint: swaps a code (with its PKCE verifier) or a refresh token for new tokens.
// Refresh tokens rotate: each one works once.
export async function POST(request: Request) {
  const p = await params(request);
  const db = createAdminClient();

  if (p.grant_type === 'authorization_code') {
    if (!p.code || !p.code_verifier || !p.client_id || !p.redirect_uri) return oauthError('invalid_request', 'Send code, code_verifier, client_id and redirect_uri.');
    const { data: c } = await db.from('oauth_codes').select('*').eq('code_hash', tokenHash(p.code)).maybeSingle();
    if (!c || c.used_at || new Date(c.expires_at) < new Date()) return oauthError('invalid_grant', 'This sign-in code is unknown, already used or expired. Start the sign-in again.');
    // Mark it used first, so the same code can't be swapped twice.
    const { data: took } = await db.from('oauth_codes').update({ used_at: new Date().toISOString() }).eq('code_hash', c.code_hash).is('used_at', null).select('code_hash');
    if (!took?.length) return oauthError('invalid_grant', 'This sign-in code was already used. Start the sign-in again.');
    if (c.client_id !== p.client_id) return oauthError('invalid_grant', 'This code was issued to a different client.');
    if (!sameRedirect(c.redirect_uri, p.redirect_uri)) return oauthError('invalid_grant', 'redirect_uri doesn’t match the one used to sign in.');
    if (s256(p.code_verifier) !== c.code_challenge) return oauthError('invalid_grant', 'code_verifier doesn’t match the code_challenge.');

    const { data: client } = await db.from('oauth_clients').select('client_name').eq('client_id', c.client_id).maybeSingle();
    const access = newToken('mat_'), refresh = newToken('mrt_');
    const { error } = await db.from('api_keys').insert({
      user_id: c.user_id, name: `${client?.client_name || 'Claude'} (signed in)`.slice(0, 40), prefix: 'sign-in', kind: 'oauth', client_id: c.client_id,
      key_hash: tokenHash(access), expires_at: later(ACCESS_TTL_S), refresh_hash: tokenHash(refresh), refresh_expires_at: later(REFRESH_TTL_S),
    });
    if (error) return oauthError('server_error', `Couldn’t issue tokens: ${error.message}`, 500);
    return issued(access, refresh);
  }

  if (p.grant_type === 'refresh_token') {
    if (!p.refresh_token) return oauthError('invalid_request', 'Send refresh_token.');
    const { data: k } = await db.from('api_keys').select('id, client_id, refresh_expires_at').eq('kind', 'oauth').eq('refresh_hash', tokenHash(p.refresh_token)).maybeSingle();
    if (!k || !k.refresh_expires_at || new Date(k.refresh_expires_at) < new Date()) return oauthError('invalid_grant', 'This refresh token is unknown, expired or was turned off in Mise. Sign in again.');
    if (p.client_id && p.client_id !== k.client_id) return oauthError('invalid_grant', 'This refresh token was issued to a different client.');
    const access = newToken('mat_'), refresh = newToken('mrt_');
    // Rotate: only succeeds if the old refresh token is still the current one.
    const { data: rotated, error } = await db.from('api_keys')
      .update({ key_hash: tokenHash(access), expires_at: later(ACCESS_TTL_S), refresh_hash: tokenHash(refresh), refresh_expires_at: later(REFRESH_TTL_S) })
      .eq('id', k.id).eq('refresh_hash', tokenHash(p.refresh_token)).select('id');
    if (error) return oauthError('server_error', `Couldn’t refresh: ${error.message}`, 500);
    if (!rotated?.length) return oauthError('invalid_grant', 'This refresh token was already used. Sign in again.');
    return issued(access, refresh);
  }

  return oauthError('unsupported_grant_type', 'Supported grant types: authorization_code and refresh_token.');
}
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
