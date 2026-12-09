import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { readUpload } from '@/lib/uploadToken';
import DropZone from './DropZone';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Add files to Mise' };

// A drop zone for one brand and folder, from a link Claude gives (get_upload_link).
export default async function Drop({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { t = '', n } = await searchParams;
  const g = readUpload(t);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let problem = '';
  let brand = '', folder = '';
  if (!g) problem = 'This link has expired (they last an hour). Ask Claude for a new one.';
  else if (!user || user.id !== g.u) problem = 'This link belongs to someone else’s Mise account. Sign in as them, or ask Claude for your own link.';
  else {
    const db = createAdminClient();
    const [{ data: w }, { data: f }] = await Promise.all([
      db.from('workspaces').select('name').eq('id', g.w).maybeSingle(),
      g.f ? db.from('folders').select('name').eq('id', g.f).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    brand = (w as any)?.name || 'your brand';
    folder = (f as any)?.name || '';
  }
  return (
    <main className="auth">
      <div className="auth-card">
        <div className="org"><span className="wordmark">Mise<i aria-hidden /></span></div>
        {problem ? (
          <><h1>Can’t add files with this link</h1><p className="tip">{problem}</p></>
        ) : (
          <>
            <h1>Add {n && /^\d{1,3}$/.test(n) ? `${n} ` : ''}files to {brand}</h1>
            <p className="tip">{folder ? <>They go into the <b>{folder}</b> folder. </> : null}Mise tags them and writes alt text. Then go back to Claude and say they’re in.</p>
            <DropZone token={t} />
          </>
        )}
      </div>
    </main>
  );
}
