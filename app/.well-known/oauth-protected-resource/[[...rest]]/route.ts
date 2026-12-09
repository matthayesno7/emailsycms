import { CORS, resourceMetadata } from '@/lib/oauth';
import { publicOrigin } from '@/lib/origin';

export const dynamic = 'force-dynamic';

// Protected resource metadata (RFC 9728) for the MCP endpoint at /api/mcp.
export function GET(request: Request) {
  return Response.json(resourceMetadata(publicOrigin(request)), { headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' } });
}
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
