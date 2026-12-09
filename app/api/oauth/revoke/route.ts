import { createAdminClient } from '@/lib/supabase/admin';
import { CORS, tokenHash } from '@/lib/oauth';

export const dynamic = 'force-dynamic';

// Token revocation (RFC 7009): either token turns off the whole sign-in.
export async function POST(request: Request) {
  const type = request.headers.get('content-type') || '';
  const token = type.includes('application/json')
    ? String((await request.json().catch(() => ({})))?.token || '')
    : new URLSearchParams(await request.text().catch(() => '')).get('token') || '';
  if (token) {
    const h = tokenHash(token);
    const db = createAdminClient();
    await db.from('api_keys').delete().eq('kind', 'oauth').eq('key_hash', h);
    await db.from('api_keys').delete().eq('kind', 'oauth').eq('refresh_hash', h);
  }
  // Always 200, whether or not the token was known (RFC 7009 §2.2).
  return new Response(null, { status: 200, headers: CORS });
}
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
