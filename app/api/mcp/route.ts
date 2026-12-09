import { createAdminClient } from '@/lib/supabase/admin';
import { hashKey } from '@/lib/keys';
import { runMcp } from '@/lib/mcp/http';
import { CORS } from '@/lib/oauth';
import { publicOrigin } from '@/lib/origin';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// MCP endpoint for the directory-listed connector: people sign in with Mise (OAuth) and Claude
// sends the access token as a Bearer token. Personal connector links (/api/mcp/<key>) also work here as a Bearer token.
function unauthorised(request: Request, why: string, error = 'invalid_token') {
  const meta = `${publicOrigin(request)}/.well-known/oauth-protected-resource`;
  return Response.json(
    { jsonrpc: '2.0', id: null, error: { code: -32001, message: why } },
    { status: 401, headers: { ...CORS, 'WWW-Authenticate': `Bearer resource_metadata="${meta}"${error ? `, error="${error}", error_description="${why.replace(/[^\x20-\x7e]/g, "'").replace(/"/g, "'")}"` : ''}` } },
  );
}

export async function POST(request: Request) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return unauthorised(request, 'Sign in to Mise to use this connector.', '');
  const db = createAdminClient();
  const { data: key } = await db.from('api_keys').select('id, user_id, kind, expires_at').eq('key_hash', hashKey(token)).maybeSingle();
  if (!key) return unauthorised(request, 'This Mise sign-in isn’t valid any more. Connect Mise again.');
  if (key.kind === 'oauth' && (!key.expires_at || new Date(key.expires_at) < new Date())) return unauthorised(request, 'The access token has expired. Refresh it or sign in again.');
  const res = await runMcp(request, db, key);
  for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
  return res;
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
export function GET() {
  // No server-initiated stream; clients fall back to plain request/response.
  return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
}
export function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}
