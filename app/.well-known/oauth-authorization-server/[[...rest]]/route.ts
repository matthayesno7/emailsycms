import { CORS, metadata } from '@/lib/oauth';
import { publicOrigin } from '@/lib/origin';

export const dynamic = 'force-dynamic';

// OAuth authorisation server metadata (RFC 8414), so Claude can find the sign-in endpoints.
export function GET(request: Request) {
  return Response.json(metadata(publicOrigin(request)), { headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' } });
}
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
