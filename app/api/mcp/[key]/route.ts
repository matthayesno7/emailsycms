import { createAdminClient } from '@/lib/supabase/admin';
import { hashKey } from '@/lib/keys';
import { runMcp } from '@/lib/mcp/http';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// MCP endpoint (streamable HTTP, stateless, JSON responses).
// The connector URL carries the user's personal key: /api/mcp/<key>
export async function POST(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const db = createAdminClient();
  const { data: apiKey } = await db.from('api_keys').select('id, user_id').eq('kind', 'link').eq('key_hash', hashKey(key || '')).maybeSingle();
  if (!apiKey) {
    return Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'This connector link is not valid. Create a new one in Mise → Claude connector.' } },
      { status: 401 },
    );
  }
  return runMcp(request, db, apiKey);
}

export function GET() {
  // No server-initiated stream; clients fall back to plain request/response.
  return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}
