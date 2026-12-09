import { randomBytes } from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { CORS, oauthError, okRedirect } from '@/lib/oauth';

export const dynamic = 'force-dynamic';

// Dynamic client registration (RFC 7591). Claude registers itself here before sending the person to sign in.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return oauthError('invalid_client_metadata', 'Send the client metadata as a JSON object.');
  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map(String) : [];
  if (!uris.length || uris.length > 10) return oauthError('invalid_redirect_uri', 'Give between 1 and 10 redirect_uris.');
  const bad = uris.find((u: string) => !okRedirect(u));
  if (bad) return oauthError('invalid_redirect_uri', `Redirect URIs must be https, or http on localhost: ${bad.slice(0, 200)}`);
  const method = body.token_endpoint_auth_method || 'none';
  if (method !== 'none') return oauthError('invalid_client_metadata', 'Only public clients are supported: use token_endpoint_auth_method "none" with PKCE.');
  const grants: string[] = Array.isArray(body.grant_types) ? body.grant_types : ['authorization_code', 'refresh_token'];
  if (grants.some((g) => !['authorization_code', 'refresh_token'].includes(g))) return oauthError('invalid_client_metadata', 'Supported grant types: authorization_code and refresh_token.');

  const client_id = 'mise_' + randomBytes(18).toString('base64url');
  const client_name = String(body.client_name || 'Claude').slice(0, 80);
  const { error } = await createAdminClient().from('oauth_clients').insert({ client_id, client_name, redirect_uris: uris });
  if (error) return oauthError('server_error', `Couldn’t register the client: ${error.message}`, 500);
  return Response.json(
    {
      client_id, client_name, redirect_uris: uris, client_id_issued_at: Math.floor(Date.now() / 1000),
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none',
    },
    { status: 201, headers: { ...CORS, 'Cache-Control': 'no-store' } },
  );
}
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
