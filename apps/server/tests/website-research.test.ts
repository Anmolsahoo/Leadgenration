import { describe, expect, it, vi } from 'vitest';
import { WebsiteResearchService } from '../src/modules/ai-intelligence/research/website-research.service.js';

describe('WebsiteResearchService Crawler & Resilience', () => {
  const service = new WebsiteResearchService();

  describe('URL & SSRF Validation Error Handling', () => {
    it('handles completely invalid URLs gracefully without crashing', async () => {
      const result = await service.researchWebsite('not a valid url &&&');
      expect(result.isReachable).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('INVALID_WEBSITE_URL');
      expect(result.pagesScanned).toBe(0);
    });

    it('blocks SSRF localhost and private IP attempts gracefully', async () => {
      const result = await service.researchWebsite('http://localhost:4100/admin');
      expect(result.isReachable).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('SSRF_BLOCKED');
      expect(result.error?.message).toMatch(/strictly prohibited|restricted/i);
    });

    it('blocks 127.0.0.1 loopback', async () => {
      const result = await service.researchWebsite('http://127.0.0.1:8000');
      expect(result.isReachable).toBe(false);
      expect(result.error?.code).toBe('SSRF_BLOCKED');
    });

    it('blocks AWS/GCP metadata IP (169.254.169.254)', async () => {
      const result = await service.researchWebsite('http://169.254.169.254/latest/meta-data');
      expect(result.isReachable).toBe(false);
      expect(result.error?.code).toBe('SSRF_BLOCKED');
    });
  });

  describe('Crawl Resilience with Network Failures', () => {
    it('handles unreachable domains gracefully without throwing unhandled exceptions', async () => {
      // Non-existent domain that fails DNS resolution
      const result = await service.researchWebsite('https://thisdomainwillneverexist999888777123.org');
      expect(result.isReachable).toBe(false);
      expect(result.error).toBeDefined();
      expect(['WEBSITE_UNREACHABLE', 'INVALID_URL', 'WEBSITE_RESEARCH_ERROR']).toContain(
        result.error?.code,
      );
    });

    it('handles simulated timeout gracefully without crashing', async () => {
      const customService = new WebsiteResearchService();
      vi.spyOn(customService, 'assertSafeTargetUrl').mockResolvedValue(
        new URL('https://slow-site.com'),
      );
      vi.spyOn(customService as any, 'checkRobotsTxt').mockResolvedValue(true);
      vi.spyOn(customService as any, 'safeFetchHtml').mockResolvedValue({
        ok: false,
        finalUrl: 'https://slow-site.com',
        statusCode: 408,
        html: '',
        headers: {},
        responseTimeMs: 12000,
        sslValid: true,
        error: 'Website timed out after 12 seconds.',
      });

      const result = await customService.researchWebsite('https://slow-site.com');
      expect(result.isReachable).toBe(false);
      expect(result.statusCode).toBe(408);
      expect(result.error?.code).toBe('TIMEOUT');
      expect(result.error?.message).toMatch(/timed out/i);
    });

    it('handles simulated SSL failure gracefully', async () => {
      const customService = new WebsiteResearchService();
      vi.spyOn(customService, 'assertSafeTargetUrl').mockResolvedValue(
        new URL('https://expired-ssl.com'),
      );
      vi.spyOn(customService as any, 'checkRobotsTxt').mockResolvedValue(true);
      vi.spyOn(customService as any, 'safeFetchHtml').mockResolvedValue({
        ok: false,
        finalUrl: 'https://expired-ssl.com',
        statusCode: 495,
        html: '',
        headers: {},
        responseTimeMs: 350,
        sslValid: false,
        error: 'SSL certificate verification failed for this website.',
      });

      const result = await customService.researchWebsite('https://expired-ssl.com');
      expect(result.isReachable).toBe(false);
      expect(result.error?.code).toBe('SSL_ERROR');
    });
  });

  describe('Successful Crawl & Data Aggregation', () => {
    it('aggregates homepage and discovered subpages into a structured result', async () => {
      const mockHomeHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Apex Dynamics - Robotics & Automation</title>
          <meta name="description" content="Industrial robotic automation systems for modern manufacturing." />
        </head>
        <body>
          <nav>
            <a href="https://apexdynamics-test.com/about">About</a>
            <a href="https://apexdynamics-test.com/services">Services</a>
            <a href="https://apexdynamics-test.com/contact">Contact</a>
          </nav>
          <h1>Next-Gen Industrial Robotics</h1>
          <p>We build agile robotic arms for automotive and electronics assembly.</p>
          <a href="mailto:hello@apexdynamics-test.com">hello@apexdynamics-test.com</a>
        </body>
        </html>
      `;

      const mockAboutHtml = `
        <!DOCTYPE html>
        <html>
        <head><title>About Apex Dynamics</title></head>
        <body>
          <h1>Our Story & Mission</h1>
          <p>Founded in 2018, Apex Dynamics provides industrial engineering services.</p>
          <address>120 Technology Drive, Detroit, MI</address>
        </body>
        </html>
      `;

      const customService = new WebsiteResearchService();
      vi.spyOn(customService, 'assertSafeTargetUrl').mockResolvedValue(
        new URL('https://apexdynamics-test.com'),
      );
      vi.spyOn(customService as any, 'checkRobotsTxt').mockResolvedValue(true);

      vi.spyOn(customService as any, 'safeFetchHtml').mockImplementation((...args: any[]) => {
        const url = String(args[0] ?? '');
        if (url.includes('/about')) {
          return Promise.resolve({
            ok: true,
            finalUrl: 'https://apexdynamics-test.com/about',
            statusCode: 200,
            html: mockAboutHtml,
            headers: { server: 'nginx' },
            responseTimeMs: 180,
            sslValid: true,
          });
        }
        return Promise.resolve({
          ok: true,
          finalUrl: 'https://apexdynamics-test.com',
          statusCode: 200,
          html: mockHomeHtml,
          headers: { server: 'nginx' },
          responseTimeMs: 220,
          sslValid: true,
        });
      });

      const result = await customService.researchWebsite('https://apexdynamics-test.com');
      expect(result.isReachable).toBe(true);
      expect(result.statusCode).toBe(200);
      expect(result.title).toBe('Apex Dynamics - Robotics & Automation');
      expect(result.headline).toBe('Next-Gen Industrial Robotics');
      expect(result.contactInfo.emails).toContain('hello@apexdynamics-test.com');
      expect(result.contactInfo.addresses).toContain('120 Technology Drive, Detroit, MI');
      expect(result.pagesScanned).toBeGreaterThanOrEqual(2);
      expect(result.pages.some((p) => p.pageType === 'HOMEPAGE')).toBe(true);
      expect(result.pages.some((p) => p.pageType === 'ABOUT')).toBe(true);
      expect(result.rawSummary).toContain('Industrial robotic automation systems');
    });
  });
});
