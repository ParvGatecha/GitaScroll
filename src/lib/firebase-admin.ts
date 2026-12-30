// src/lib/firebase-admin.ts
// Lightweight, standards-compliant Firebase ID token verifier using Node's built-in node:crypto
// and Google's official public x509 certificates for Firebase Auth.
// Avoids firebase-admin -> jwks-rsa -> require(jose) ESM/CJS mismatch on serverless Node runtimes.
import crypto from 'node:crypto';
import type { DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> | null = null;
let certsExpiresAt = 0;

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  const secs = match ? Number.parseInt(match[1], 10) : 3600;
  return Number.isFinite(secs) && secs > 0 ? Math.min(secs, 86400) : 3600;
}

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (HTTP ${res.status}).`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
  cachedCerts = certs;
  certsExpiresAt = now + maxAgeSec * 1000;
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

export async function verifyFirebaseIdToken(token: string): Promise<DecodedIdToken> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase ID token header.');
  }

  let certs = await getGooglePublicCerts();
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getGooglePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new Error('Unknown Firebase ID token signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(cert, decodeBase64UrlBuffer(signatureB64));
  if (!signatureValid) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64);
  const projectId = firebaseConfig.projectId;
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload['aud'] !== projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload['iss'] !== expectedIssuer) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  const exp = Number(payload['exp']);
  const iat = Number(payload['iat']);
  const authTime = Number(payload['auth_time'] ?? iat);
  const sub = typeof payload['sub'] === 'string' ? payload['sub'] : '';

  if (!sub || sub.length > 128) {
    throw new Error('Firebase ID token missing valid subject.');
  }
  if (!Number.isFinite(exp) || exp <= nowSec) {
    throw new Error('Firebase ID token expired.');
  }
  if (!Number.isFinite(iat) || iat > nowSec + 300) {
    throw new Error('Firebase ID token issued in the future.');
  }
  if (!Number.isFinite(authTime) || authTime > nowSec + 300) {
    throw new Error('Firebase ID token auth_time invalid.');
  }

  return {
    ...(payload as unknown as DecodedIdToken),
    uid: sub,
  };
}

export const adminAuth = {
  verifyIdToken: verifyFirebaseIdToken,
};
