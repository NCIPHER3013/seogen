// กัน SSRF: URL ที่ผู้ใช้กำหนดต้องเป็นเว็บสาธารณะเท่านั้น
export function isPrivateOrUnsafeUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return true;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
    // IPv6 loopback / link-local / private (เช็กเฉพาะ IP จริง ไม่ใช่โดเมนที่ขึ้นต้น fc/fd)
    if (host.includes(':')) return host === '::' || host === '::1' || /^(fe80|f[cd]|::ffff:)/.test(host);
    const ip = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ip) {
      const [a, b] = ip.slice(1).map(Number);
      if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;       // carrier-grade NAT
      if (a === 169 && b === 254) return true;                 // link-local / cloud metadata
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
    }
    return false;
  } catch {
    return true;
  }
}
