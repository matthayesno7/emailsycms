// Runs one MCP HTTP request for a signed-in person (shared by /api/mcp and /api/mcp/<key>).
import { createAdminClient } from '@/lib/supabase/admin';
import { handleBody } from './server';
import { supabaseRepo } from './repo';
import { publicOrigin } from '@/lib/origin';

export async function runMcp(request: Request, db: ReturnType<typeof createAdminClient>, key: { id: string; user_id: string }) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: the request body must be JSON-RPC 2.0 JSON.' } }, { status: 400 });
  }
  await db.from('api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', key.id);
  const result = await handleBody(body, { repo: supabaseRepo(db), userId: key.user_id, db, appUrl: publicOrigin(request) });
  if (!result) return new Response(null, { status: 202 });
  return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
