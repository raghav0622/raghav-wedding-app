// Sign-in handoff between the wedding app and the page on the Firebase auth host.
// Google only accepts https://wedding-3dd04.firebaseapp.com/__/auth/handler.
// A redirect started on the Vercel origin cannot read that host's storage, so the
// app sends the person to auth-bridge.html (same site as the handler) and comes
// back with the Google token in the hash plus a nonce saved on this device.

export const FIREBASE_AUTH_HOST = 'wedding-3dd04.firebaseapp.com';
export const APP_HOST = 'raghav-wedding-app.vercel.app';

export function allowedAuthReturn(href) {
  let u;
  try { u = new URL(href); } catch (e) { return false; }
  if (u.username || u.password) return false;
  if (u.protocol === 'https:' && u.hostname === APP_HOST) return true;
  if (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) return true;
  return false;
}

export function authBridgeUrl(returnHref, nonce) {
  const u = new URL(`https://${FIREBASE_AUTH_HOST}/auth-bridge.html`);
  u.searchParams.set('return', returnHref);
  u.searchParams.set('nonce', nonce);
  return u.href;
}

export function parseAuthBridgeHash(hash, expectedNonce) {
  const q = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const idToken = q.get('g_id') || '';
  const accessToken = q.get('g_at') || '';
  const nonce = q.get('nonce') || '';
  if ((!idToken && !accessToken) || !expectedNonce || nonce !== expectedNonce) return null;
  return { idToken, accessToken };
}

export function bridgeHandoffUrl(returnHref, nonce, idToken, accessToken) {
  if (!allowedAuthReturn(returnHref) || !nonce || (!idToken && !accessToken)) return '';
  const u = new URL(returnHref);
  const q = new URLSearchParams();
  if (idToken) q.set('g_id', idToken);
  if (accessToken) q.set('g_at', accessToken);
  q.set('nonce', nonce);
  u.hash = q.toString();
  return u.href;
}
