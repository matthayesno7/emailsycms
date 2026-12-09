import { randomBytes } from 'crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { CODE_TTL_S, tokenHash } from '@/lib/oauth';
import { checkAuthRequest } from '@/lib/oauthAuthorize';
import { publicOrigin } from '@/lib/origin';

export const dynamic = 'force-dynamic';

// The consent form posts here. Allow: a one-time code goes back to the client. Cancel: access_denied.
export async function POST(request: Request) {
  const origin = publicOrigin(request);
  // Only our own consent page may post here.
  const from = request.headers.get('origin');
  if (from && from !== origin) return new Response('This form can only be sent from Mise.', { status: 403 });

  const form = await request.formData().catch(() => null);
  if (!form) return new Response('Missing form.', { status: 400 });
  const q = new URLSearchParams();
  for (const [k, v] of form.entries()) if (typeof v === 'string' && k !== 'decision') q.set(k, v);

  const checked = await checkAuthRequest(createAdminClient(), q);
  if ('fatal' in checked) return new Response(checked.fatal, { status: 400 });
  if ('redirect' in checked) return Response.redirect(checked.redirect, 303);
  const a = checked.ok;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.redirect(`${origin}/login?next=${encodeURIComponent(`/oauth/authorize?${q}`)}`, 303);

  const back = new URL(a.redirect_uri);
  if (a.state) back.searchParams.set('state', a.state);
  back.searchParams.set('iss', origin);
  if (form.get('decision') !== 'allow') {
    back.searchParams.set('error', 'access_denied');
    back.searchParams.set('error_description', 'The person cancelled.');
    return Response.redirect(back.toString(), 303);
  }

  const code = 'mac_' + randomBytes(32).toString('base64url');
  const { error } = await createAdminClient().from('oauth_codes').insert({
    code_hash: tokenHash(code), client_id: a.client_id, user_id: user.id, redirect_uri: a.redirect_uri,
    code_challenge: a.code_challenge, scope: a.scope, resource: a.resource, expires_at: new Date(Date.now() + CODE_TTL_S * 1000).toISOString(),
  });
  if (error) {
    back.searchParams.set('error', 'server_error');
    back.searchParams.set('error_description', 'Mise couldn’t complete the sign-in. Try again.');
    return Response.redirect(back.toString(), 303);
  }
  back.searchParams.set('code', code);
  return Response.redirect(back.toString(), 303);
}
