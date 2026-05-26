import { ec as EC } from 'elliptic';

const ec = new EC('secp256k1');

/** Decodes a base64 JSON wallet string. */
function decodeBase64Json(value) {
  return JSON.parse(window.atob(value));
}

/** Converts base64url text used inside JWK values to hex. */
function base64UrlToHex(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = window.atob(normalized);
  return Array.from(binary, (char) => char.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}

/** Converts an ArrayBuffer to a hex string. */
function arrayBufferToHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Converts a hex string to base64. */
function hexToBase64(hex) {
  const bytes = hex.match(/.{1,2}/g).map((byte) => String.fromCharCode(parseInt(byte, 16)));
  return window.btoa(bytes.join(''));
}

/** Creates the canonical payload matching Transaction.getSigningPayload on the backend. */
function getSigningPayload(fromAddress, toAddress, amount, timestamp) {
  return `${fromAddress}|${toAddress}|${Number(amount)}|${Number(timestamp)}`;
}

/** Signs a transaction with the browser-held secp256k1 private key. */
export async function signTransaction(privateKeyBase64, fromAddress, toAddress, amount, timestamp) {
  const privateJwk = decodeBase64Json(privateKeyBase64);
  const key = ec.keyFromPrivate(base64UrlToHex(privateJwk.d), 'hex');
  const payload = getSigningPayload(fromAddress, toAddress, amount, timestamp);
  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  const signature = key.sign(arrayBufferToHex(digest), { canonical: true });
  const r = signature.r.toString('hex').padStart(64, '0');
  const s = signature.s.toString('hex').padStart(64, '0');
  return hexToBase64(r + s);
}
