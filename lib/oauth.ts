// OAuth 2.1 for the Mise connector: Claude registers itself, the person signs in to Mise and
// says yes, and Claude gets a short-lived access token plus a refresh token. Public clients
// with PKCE (S256) only. Tokens are stored as hashes in api_keys (kind 'oauth').
import { createHash, randomBytes } from 'crypto';
import { hashKey } from './keys';

export const SCOPE = 'mise';
export const ACCESS_TTL_S = 60 * 60; // 1 hour
export const REFRESH_TTL_S = 90 * 24 * 60 * 60; // 90 days, renewed on every refresh
export const CODE_TTL_S = 10 * 60;

export const newToken = (prefix: string) => prefix + randomBytes(32).toString('base64url');
export const tokenHash = hashKey;

export function s256(verifier: string) {
  return createHash('sha256').update(verifier).digest('base64url');
}

// Redirect URIs we accept: https anywhere, or http on the loopback address (desktop and CLI clients).
export function okRedirect(uri: string) {
  try {
    const u = new URL(uri);
    if (u.hash) return false;
    if (u.protocol === 'https:') return true;
    return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  } catch {
    return false;
  }
}

// Loopback redirects may use any port (RFC 8252), so compare them without it.
export function sameRedirect(registered: string, given: string) {
  if (registered === given) return true;
  try {
    const a = new URL(registered), b = new URL(given);
    const loop = (u: URL) => u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
    return loop(a) && loop(b) && a.hostname === b.hostname && a.pathname === b.pathname && a.search === b.search;
  } catch {
    return false;
  }
}

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, MCP-Protocol-Version',
};

export function oauthError(error: string, description: string, status = 400) {
  return Response.json({ error, error_description: description }, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
}

export function metadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    revocation_endpoint: `${origin}/api/oauth/revoke`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [SCOPE],
    service_documentation: `${origin}/help`,
  };
}

export function resourceMetadata(origin: string) {
  return {
    resource: `${origin}/api/mcp`,
    authorization_servers: [origin],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'Mise',
    resource_documentation: `${origin}/help`,
  };
}
