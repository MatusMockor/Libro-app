export type DigestEncoding = 'hex' | 'base64' | 'base64url';

export async function sha256(data: string, encoding: DigestEncoding): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data)),
  );
  if (encoding === 'hex') {
    return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  const base64 = btoa(String.fromCharCode(...digest));
  if (encoding === 'base64') {
    return base64;
  }

  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
