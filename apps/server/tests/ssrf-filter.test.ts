import { describe, expect, it } from 'vitest';
import {
  assertSafeTargetUrl,
  isPrivateIPv4,
  isPrivateIPv6,
  isPrivateOrReservedIp,
  normalizeTargetUrl,
} from '../src/modules/ai-intelligence/research/ssrf-filter.js';

describe('SSRF Filter & URL Validation', () => {
  describe('normalizeTargetUrl', () => {
    it('prepends https:// when protocol is missing', () => {
      expect(normalizeTargetUrl('example.com')).toBe('https://example.com');
      expect(normalizeTargetUrl('   sub.domain.org/path  ')).toBe('https://sub.domain.org/path');
    });

    it('retains existing http and https protocols', () => {
      expect(normalizeTargetUrl('http://example.com')).toBe('http://example.com');
      expect(normalizeTargetUrl('https://example.com')).toBe('https://example.com');
    });
  });

  describe('isPrivateIPv4', () => {
    it('identifies loopback addresses', () => {
      expect(isPrivateIPv4('127.0.0.1')).toBe(true);
      expect(isPrivateIPv4('127.255.255.254')).toBe(true);
    });

    it('identifies RFC 1918 private subnets', () => {
      expect(isPrivateIPv4('10.0.0.1')).toBe(true);
      expect(isPrivateIPv4('10.254.1.99')).toBe(true);
      expect(isPrivateIPv4('172.16.0.1')).toBe(true);
      expect(isPrivateIPv4('172.31.255.255')).toBe(true);
      expect(isPrivateIPv4('192.168.0.1')).toBe(true);
      expect(isPrivateIPv4('192.168.1.100')).toBe(true);
    });

    it('identifies cloud metadata and link-local addresses (169.254.x.x)', () => {
      expect(isPrivateIPv4('169.254.169.254')).toBe(true);
      expect(isPrivateIPv4('169.254.1.1')).toBe(true);
    });

    it('identifies carrier-grade NAT, broadcast, and multicast', () => {
      expect(isPrivateIPv4('100.64.0.1')).toBe(true);
      expect(isPrivateIPv4('224.0.0.1')).toBe(true);
      expect(isPrivateIPv4('255.255.255.255')).toBe(true);
      expect(isPrivateIPv4('0.0.0.0')).toBe(true);
    });

    it('permits public IPv4 addresses', () => {
      expect(isPrivateIPv4('8.8.8.8')).toBe(false);
      expect(isPrivateIPv4('1.1.1.1')).toBe(false);
      expect(isPrivateIPv4('142.250.190.46')).toBe(false);
    });
  });

  describe('isPrivateIPv6', () => {
    it('identifies loopback and unspecified addresses', () => {
      expect(isPrivateIPv6('::1')).toBe(true);
      expect(isPrivateIPv6('::')).toBe(true);
    });

    it('identifies unique-local (fc00::/7) and link-local (fe80::/10)', () => {
      expect(isPrivateIPv6('fc00::1')).toBe(true);
      expect(isPrivateIPv6('fd12:3456:789a::1')).toBe(true);
      expect(isPrivateIPv6('fe80::1')).toBe(true);
    });

    it('identifies IPv4-mapped private IPv6', () => {
      expect(isPrivateIPv6('::ffff:127.0.0.1')).toBe(true);
      expect(isPrivateIPv6('::ffff:10.0.0.1')).toBe(true);
      expect(isPrivateIPv6('::ffff:192.168.1.1')).toBe(true);
    });

    it('permits public IPv6 addresses', () => {
      expect(isPrivateIPv6('2001:4860:4860::8888')).toBe(false);
      expect(isPrivateIPv6('2606:4700:4700::1111')).toBe(false);
    });
  });

  describe('isPrivateOrReservedIp', () => {
    it('handles both IPv4 and IPv6', () => {
      expect(isPrivateOrReservedIp('192.168.1.1')).toBe(true);
      expect(isPrivateOrReservedIp('::1')).toBe(true);
      expect(isPrivateOrReservedIp('8.8.4.4')).toBe(false);
    });
  });

  describe('assertSafeTargetUrl', () => {
    it('rejects invalid protocol like ftp or file', async () => {
      await expect(assertSafeTargetUrl('ftp://example.com')).rejects.toThrow(
        /Website URL must use http or https protocol/i,
      );
      await expect(assertSafeTargetUrl('file:///etc/passwd')).rejects.toThrow(
        /Website URL must use http or https protocol/i,
      );
    });

    it('rejects localhost and private hostnames', async () => {
      await expect(assertSafeTargetUrl('http://localhost:3000')).rejects.toThrow(
        /strictly prohibited/i,
      );
      await expect(assertSafeTargetUrl('http://app.localhost')).rejects.toThrow(
        /strictly prohibited/i,
      );
      await expect(assertSafeTargetUrl('http://instance-data')).rejects.toThrow(
        /strictly prohibited/i,
      );
    });

    it('rejects direct private IPs in URL', async () => {
      await expect(assertSafeTargetUrl('http://127.0.0.1:4100')).rejects.toThrow(
        /strictly prohibited|restricted network/i,
      );
      await expect(assertSafeTargetUrl('http://192.168.1.1')).rejects.toThrow(
        /strictly prohibited|restricted network/i,
      );
      await expect(assertSafeTargetUrl('http://169.254.169.254/latest/meta-data')).rejects.toThrow(
        /strictly prohibited|restricted network/i,
      );
    });

    it('resolves valid public hostnames safely', async () => {
      const parsed = await assertSafeTargetUrl('https://example.com');
      expect(parsed.hostname).toBe('example.com');
      expect(parsed.protocol).toBe('https:');
    });
  });
});
