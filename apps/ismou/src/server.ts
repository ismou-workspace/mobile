/** How long a server has to say what it is. */
const ANSWER_MS = 10_000;

/** Whether an Ismou answers at an address: its sign-in says where it is. */
export async function probeServer(url: string): Promise<'ismou' | 'none' | 'silent'> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ANSWER_MS);
  try {
    const response = await fetch(`${url}/oidc/.well-known/openid-configuration`, {
      signal: abort.signal,
    });
    if (!response.ok) return 'none';
    const found: unknown = await response.json().catch(() => null);
    return typeof found === 'object' &&
      found !== null &&
      'pushed_authorization_request_endpoint' in found
      ? 'ismou'
      : 'none';
  } catch {
    return 'silent';
  } finally {
    clearTimeout(timer);
  }
}
