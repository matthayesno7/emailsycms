import { createAdminClient } from '@/lib/supabase/admin';
import { supabaseRepo } from '@/lib/mcp/repo';
import { storeFile, sniffType } from '@/lib/mcp/more';
import { readUpload } from '@/lib/uploadToken';
import { can, NEEDS } from '@/lib/roles';
import { MAX_IMPORT_BYTES } from '@/lib/plans';
import { publicOrigin } from '@/lib/origin';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const json = (data: object, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

// Upload one file to a brand with a signed upload link (from create_upload_urls or the drop page).
// Send the raw file as the body; name it with ?filename=. Example:
//   curl -X PUT --data-binary @hero.jpg "https://app.misedam.com/api/upload/<token>?filename=hero.jpg"
async function handle(request: Request, token: string) {
  const g = readUpload(token);
  if (!g) return json({ ok: false, error: 'This upload link has expired or isn’t valid. Ask Claude for a new one.' }, 401);
  const size = Number(request.headers.get('content-length') || 0);
  if (size > MAX_IMPORT_BYTES) return json({ ok: false, error: `The file is over the ${Math.round(MAX_IMPORT_BYTES / 1e6)} MB limit.` }, 413);

  const db = createAdminClient();
  const repo = supabaseRepo(db);
  const role = (await repo.workspacesForUser(g.u)).find((w) => w.id === g.w)?.role;
  if (!role) return json({ ok: false, error: 'You’re no longer a member of this brand.' }, 403);
  if (!can.add(role)) return json({ ok: false, error: NEEDS.add }, 403);

  const buf = Buffer.from(await request.arrayBuffer());
  if (buf.length > MAX_IMPORT_BYTES) return json({ ok: false, error: `The file is over the ${Math.round(MAX_IMPORT_BYTES / 1e6)} MB limit.` }, 413);
  const url = new URL(request.url);
  const filename = (url.searchParams.get('filename') || request.headers.get('x-filename') || 'Uploaded file').slice(0, 200);
  const r = await storeFile({ repo, userId: g.u, db, appUrl: publicOrigin(request) }, db, g.w, {
    buf, type: sniffType(buf) || request.headers.get('content-type') || '', filename, folderId: g.f,
    provenance: { via: url.searchParams.get('via') === 'drop' ? 'drop_link' : 'claude_upload_url', filename, at: new Date().toISOString() },
  });
  if ('error' in r) return json({ ok: false, filename, error: r.error }, 415);
  return json({ ok: true, ...r, note: 'Added. Mise is tagging it and writing alt text.' }, 201);
}

export async function PUT(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(request, (await params).token);
}
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(request, (await params).token);
}
