import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkAuthRequest } from '@/lib/oauthAuthorize';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Connect Mise to Claude' };

// The consent screen Claude sends people to when they connect Mise. The middleware has already
// sent anyone signed out to /login and back here.
export default async function Authorize({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) if (typeof v === 'string') q.set(k, v);

  const checked = await checkAuthRequest(createAdminClient(), q);
  if ('redirect' in checked) redirect(checked.redirect);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${q}`)}`);
  const { data: brands } = await supabase.from('workspaces').select('name').order('name').limit(20);

  return (
    <main className="auth">
      <div className="auth-card">
        <div className="org"><span className="wordmark">Mise<i aria-hidden /></span></div>
        {'fatal' in checked ? (
          <>
            <h1>This link didn’t work</h1>
            <p className="tip">{checked.fatal}</p>
          </>
        ) : (
          <form method="post" action="/api/oauth/authorize">
            <h1>Connect Mise to {checked.ok.client_name}</h1>
            <p className="tip">
              {checked.ok.client_name} will be able to find, add, organise, edit and share files in your Mise brands
              {brands?.length ? <> ({brands.map((b) => b.name).join(', ')})</> : null}, with the same permissions you have.
              It asks you before deleting anything or sharing it outside Mise.
            </p>
            <p className="tip">Signed in as <b>{user.email}</b>. You can disconnect at any time in Mise → Claude connector, or in Claude’s connector settings.</p>
            {Object.entries({ ...Object.fromEntries(q.entries()) }).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <button className="primary wide" type="submit" name="decision" value="allow">Allow</button>
            <button className="btn wide quiet" type="submit" name="decision" value="deny">Cancel</button>
            <p className="auth-legal">Not you? <a href="/login">Sign in with a different account</a>.</p>
          </form>
        )}
      </div>
    </main>
  );
}
