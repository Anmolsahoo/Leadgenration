import dns from 'node:dns/promises';
import { isIP } from 'node:net';
import { AppError } from '../../../shared/errors/app-error.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  'metadata.google.internal',
  'metadata.google.com',
  'instance-data',
  '169.254.169.254',
]);

/**
 * Normalizes input URL by trimming and adding https:// if protocol is missing.
 * If the URL already specifies a protocol (e.g. ftp://, http://, file://), it is preserved.
 */
export function normalizeTargetUrl(input: string): string {
  const trimmed = input.trim();
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Checks if an IPv4 address belongs to a private, loopback, link-local, or reserved range.
 */
export function isPrivateIPv4(ip: string): boolean {
  if (isIP(ip) !== 4) return false;

  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  const a = parts[0];
  const b = parts[1];
  const c = parts[2];
  const d = parts[3];

  if (
    parts.length !== 4 ||
    a === undefined ||
    b === undefined ||
    c === undefined ||
    d === undefined ||
    parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)
  ) {
    return true; // invalid IPv4 format treated as unsafe
  }

  // 0.0.0.0/8 (Current network)
  if (a === 0) return true;

  // 10.0.0.0/8 (Private)
  if (a === 10) return true;

  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;

  // 169.254.0.0/16 (Link-local & AWS/GCP/Azure Cloud Metadata)
  if (a === 169 && b === 254) return true;

  // 172.16.0.0/12 (Private: 172.16.0.0 - 172.31.255.255)
  if (a === 172 && b >= 16 && b <= 31) return true;

  // 192.168.0.0/16 (Private)
  if (a === 192 && b === 168) return true;

  // 100.64.0.0/10 (Carrier-Grade NAT)
  if (a === 100 && b >= 64 && b <= 127) return true;

  // 198.18.0.0/15 (Network benchmark testing)
  if (a === 198 && (b === 18 || b === 19)) return true;

  // 224.0.0.0/4 (Multicast)
  if (a >= 224 && a <= 239) return true;

  // 240.0.0.0/4 (Reserved) & 255.255.255.255 (Broadcast)
  if (a >= 240) return true;

  return false;
}

/**
 * Checks if an IPv6 address is loopback, unique local, link-local, or IPv4-mapped private.
 */
export function isPrivateIPv6(ip: string): boolean {
  if (isIP(ip) !== 6) return false;

  const normalized = ip.toLowerCase().trim();

  // Loopback (::1) & Unspecified (::)
  if (normalized === '::1' || normalized === '::') return true;

  // Unique local addresses (fc00::/7 -> fc00... or fd00...)
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;

  // Link-local addresses (fe80::/10)
  if (
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return true;
  }

  // IPv4-mapped IPv6 (::ffff:x.x.x.x)
  const mappedMatch = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedMatch?.[1]) {
    return isPrivateIPv4(mappedMatch[1]);
  }

  return false;
}

/**
 * Checks if an IP is private or reserved (either IPv4 or IPv6).
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isPrivateIPv4(ip);
  if (version === 6) return isPrivateIPv6(ip);
  return false;
}

/**
 * Validates a target website URL format and ensures it does not point to
 * private networks, loopback addresses, or cloud metadata instances (SSRF defense).
 */
export async function assertSafeTargetUrl(rawUrl: string): Promise<URL> {
  const normalized = normalizeTargetUrl(rawUrl);

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new AppError(
      400,
      'INVALID_WEBSITE_URL',
      'The provided website URL is invalid. Please verify the URL format.',
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError(
      400,
      'INVALID_WEBSITE_URL',
      'Website URL must use http or https protocol.',
    );
  }

  const hostname = parsed.hostname.toLowerCase();

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new AppError(
      400,
      'SSRF_BLOCKED',
      'Access to local, internal, or metadata hostnames is strictly prohibited.',
    );
  }

  // Check if hostname is directly an IP literal
  if (isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new AppError(
      400,
      'SSRF_BLOCKED',
      'Target URL points to a private or restricted network address.',
    );
  }

  // Resolve DNS to verify the underlying IPs
  try {
    const addresses = await dns.lookup(hostname, { all: true });
    if (!addresses || addresses.length === 0) {
      throw new AppError(
        400,
        'WEBSITE_UNREACHABLE',
        `Unable to resolve domain "${hostname}". The website may be down or does not exist.`,
      );
    }

    for (const record of addresses) {
      if (isPrivateOrReservedIp(record.address)) {
        throw new AppError(
          400,
          'SSRF_BLOCKED',
          `Domain "${hostname}" resolves to a restricted network IP (${record.address}). Access denied.`,
        );
      }
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    const err = error as NodeJS.ErrnoException;
    if (err.code === 'ENOTFOUND' || err.code === 'EAI_AGAIN') {
      throw new AppError(
        400,
        'WEBSITE_UNREACHABLE',
        `Website domain "${hostname}" could not be resolved. Please check the spelling or domain status.`,
      );
    }
    throw new AppError(
      400,
      'WEBSITE_RESEARCH_ERROR',
      `DNS lookup failed for "${hostname}": ${err.message || 'Unknown network error'}.`,
    );
  }

  return parsed;
}
