// Signed upload tokens: let a sandbox (curl) or the drop page add files to one brand and folder
// for a limited time, without a sign-in cookie. The person's role is checked again on every upload.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export type UploadGrant = { u: string; w: string; f: string | null; exp: number; n: string };
const secret = () => process.env.UPLOAD_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'dev-only';
const mac = (body: string) => createHmac('sha256', secret()).update(`upload:${body}`).digest('base64url');

export function signUpload(userId: string, workspaceId: string, folderId: string | null, ttlSeconds = 3600) {
  const g: UploadGrant = { u: userId, w: workspaceId, f: folderId, exp: Math.floor(Date.now() / 1000) + ttlSeconds, n: randomBytes(6).toString('base64url') };
  const body = Buffer.from(JSON.stringify(g)).toString('base64url');
  return { token: `${body}.${mac(body)}`, expires_at: new Date(g.exp * 1000).toISOString() };
}

export function readUpload(token: string): UploadGrant | null {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const g = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as UploadGrant;
    return g.exp * 1000 > Date.now() ? g : null;
  } catch {
    return null;
  }
}
