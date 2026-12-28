/** What the person typed as their server's address, as an address. */
export type Address =
  | { url: string; insecure: 'no' | 'local' | 'public' }
  | { error: 'empty' | 'invalid' };

/** `ismou.example.org`, `https://ismou.example.org:8443`, `192.168.1.4/`: a scheme is added. */
const SHAPE = /^(?:(https?):\/\/)?(\[[0-9a-f:]+\]|[^\s/:?#@[\]]+)(:\d{1,5})?(\/[^\s?#]*)?$/i;

/** A name or number only the local network resolves. */
export function isLocalHost(host: string): boolean {
  const name = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (name.includes(':')) return name === '::1' || /^(f[cd]|fe[89ab])/.test(name);
  if (/^\d+\.\d+\.\d+\.\d+$/.test(name)) {
    return /^(10|127)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(name);
  }
  return !name.includes('.') || /\.(local|localhost|lan|home\.arpa)$/.test(name);
}

export function parseAddress(typed: string): Address {
  const trimmed = typed.trim();
  if (!trimmed) return { error: 'empty' };
  const [, scheme = 'https', host, port = '', path = ''] = SHAPE.exec(trimmed) ?? [];
  if (!host) return { error: 'invalid' };
  const secure = scheme.toLowerCase() === 'https';
  return {
    url: `${scheme.toLowerCase()}://${host}${port}${path.replace(/\/+$/, '')}`,
    insecure: secure ? 'no' : isLocalHost(host) ? 'local' : 'public',
  };
}
