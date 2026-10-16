import { describe, expect, it } from 'vitest';
import {
  detectTechnologies,
  discoverKeyLinks,
  extractAddresses,
  extractBusinessName,
  extractEmails,
  extractHeadline,
  extractMetaDescription,
  extractNavigation,
  extractPhones,
  extractServicesAndProducts,
  extractSocialLinks,
  extractTitle,
  parsePageHtml,
} from '../src/modules/ai-intelligence/research/html-metadata-extractor.js';

describe('HTML Metadata & Business Signal Extractor', () => {
  describe('Normal Business Website Extraction', () => {
    const normalHtml = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <title>Acme Global Solutions | Enterprise Cloud & Consulting</title>
        <meta name="description" content="Acme Global Solutions delivers world-class enterprise software and workflow automation for modern corporations." />
        <meta property="og:site_name" content="Acme Global Solutions" />
        <meta property="og:title" content="Acme Global Solutions" />
        <link rel="canonical" href="https://acmeglobal.com" />
      </head>
      <body>
        <header>
          <nav>
            <a href="/about">About Us</a>
            <a href="/services">Our Services</a>
            <a href="/contact">Contact</a>
          </nav>
        </header>
        <main>
          <h1>Empowering Global Enterprises Through Cloud Excellence</h1>
          <p>We partner with Fortune 500 companies to modernize their legacy software systems with zero downtime and ironclad compliance.</p>
          <div class="contact-box">
            <a href="mailto:info@acmeglobal.com">Email Us</a>
            <a href="tel:+18005550199">Call Support</a>
            <address>100 Market Street, Suite 400, San Francisco, CA 94105</address>
          </div>
          <footer>
            <a href="https://linkedin.com/company/acmeglobal">LinkedIn</a>
            <a href="https://twitter.com/acmeglobal">Twitter</a>
            <a href="https://facebook.com/acmeglobal">Facebook</a>
          </footer>
        </main>
      </body>
      </html>
    `;

    it('extracts title, meta description, and headline', () => {
      expect(extractTitle(normalHtml)).toBe(
        'Acme Global Solutions | Enterprise Cloud & Consulting',
      );
      expect(extractMetaDescription(normalHtml)).toBe(
        'Acme Global Solutions delivers world-class enterprise software and workflow automation for modern corporations.',
      );
      expect(extractHeadline(normalHtml)).toBe(
        'Empowering Global Enterprises Through Cloud Excellence',
      );
      expect(extractBusinessName(normalHtml)).toBe('Acme Global Solutions');
    });

    it('extracts contact points (email, phone, address, social links)', () => {
      expect(extractEmails(normalHtml)).toContain('info@acmeglobal.com');
      expect(extractPhones(normalHtml)).toContain('+18005550199');
      expect(extractAddresses(normalHtml)).toContain(
        '100 Market Street, Suite 400, San Francisco, CA 94105',
      );

      const socials = extractSocialLinks(normalHtml);
      expect(socials.some((s) => s.platform === 'LinkedIn')).toBe(true);
      expect(socials.some((s) => s.platform === 'Twitter/X')).toBe(true);
      expect(socials.some((s) => s.platform === 'Facebook')).toBe(true);
    });

    it('extracts navigation links and discovers subpages', () => {
      const nav = extractNavigation(normalHtml, 'https://acmeglobal.com');
      expect(nav.some((n) => n.label === 'About Us')).toBe(true);
      expect(nav.some((n) => n.label === 'Our Services')).toBe(true);

      const subpages = discoverKeyLinks(normalHtml, 'https://acmeglobal.com');
      expect(subpages.aboutUrl).toBe('https://acmeglobal.com/about');
      expect(subpages.servicesUrl).toBe('https://acmeglobal.com/services');
      expect(subpages.contactUrl).toBe('https://acmeglobal.com/contact');
    });
  });

  describe('Service Business Website Extraction', () => {
    const serviceHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Apex Digital Marketing Agency</title>
        <meta name="description" content="Full-service performance marketing, SEO, and paid media management for fast-growing B2B brands." />
      </head>
      <body>
        <h1>Grow Your Pipeline With Precision B2B Marketing</h1>
        <section>
          <h2>Our Core Services</h2>
          <ul>
            <li>Search Engine Optimization (SEO)</li>
            <li>Paid Search & Google Ads Management</li>
            <li>Content Strategy & Copywriting</li>
            <li>Conversion Rate Optimization (CRO)</li>
          </ul>
        </section>
        <p>Inquiries: contact@apexdigital.io or call 212-555-0144.</p>
        <p>Headquarters: 450 Lexington Ave, New York, NY 10017.</p>
      </body>
      </html>
    `;

    it('extracts services list from service sections', () => {
      const { services } = extractServicesAndProducts(serviceHtml);
      expect(services).toContain('Search Engine Optimization (SEO)');
      expect(services).toContain('Paid Search & Google Ads Management');
      expect(services).toContain('Content Strategy & Copywriting');
      expect(services).toContain('Conversion Rate Optimization (CRO)');
    });

    it('extracts email and phone from inline text', () => {
      const emails = extractEmails(serviceHtml);
      expect(emails).toContain('contact@apexdigital.io');
      const phones = extractPhones(serviceHtml);
      expect(phones.some((p) => p.includes('212-555-0144'))).toBe(true);
    });
  });

  describe('E-commerce Website Extraction', () => {
    const ecommerceHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>ZenFootwear - Sustainable Running Shoes</title>
        <meta name="description" content="Shop handcrafted eco-friendly running shoes and sneakers made from 100% recycled materials." />
        <link rel="stylesheet" href="https://cdn.shopify.com/s/files/1/0001/theme.css" />
      </head>
      <body>
        <div id="shopify-section-header">
          <a href="/products">Shop Products</a>
        </div>
        <h1>Eco-Friendly Performance Footwear</h1>
        <section>
          <h2>Featured Products</h2>
          <ul>
            <li>Zen Runner Pro - $129</li>
            <li>Zen Trailblazer Sneaker - $149</li>
            <li>Zen Recovery Slide - $49</li>
          </ul>
        </section>
        <p>Support: support@zenfootwear.com</p>
      </body>
      </html>
    `;

    it('extracts products and identifies Shopify CMS', () => {
      const { products } = extractServicesAndProducts(ecommerceHtml);
      expect(products).toContain('Zen Runner Pro - $129');
      expect(products).toContain('Zen Trailblazer Sneaker - $149');

      const tech = detectTechnologies(ecommerceHtml);
      expect(tech.cms).toBe('Shopify');
      expect(tech.detectedTech).toContain('Shopify');
    });

    it('discovers product subpages', () => {
      const subpages = discoverKeyLinks(ecommerceHtml, 'https://zenfootwear.com');
      expect(subpages.productsUrl).toBe('https://zenfootwear.com/products');
    });
  });

  describe('Technology Stack & Framework Detection', () => {
    it('detects Next.js and React', () => {
      const html = '<div id="__next"><script id="__NEXT_DATA__" type="application/json">{}</script></div>';
      const result = detectTechnologies(html);
      expect(result.detectedTech).toContain('Next.js');
      expect(result.detectedTech).toContain('React');
    });

    it('detects WordPress CMS', () => {
      const html = '<link rel="stylesheet" href="/wp-content/themes/twentytwentyfour/style.css" />';
      const result = detectTechnologies(html);
      expect(result.cms).toBe('WordPress');
      expect(result.detectedTech).toContain('WordPress');
    });

    it('detects Tailwind CSS', () => {
      const html = '<div class="flex items-center justify-between rounded-lg p-4">';
      const result = detectTechnologies(html);
      expect(result.detectedTech).toContain('Tailwind CSS');
    });

    it('detects Cloudflare from server header', () => {
      const html = '<html><body>Hello</body></html>';
      const result = detectTechnologies(html, { server: 'cloudflare' });
      expect(result.detectedTech).toContain('Cloudflare');
    });
  });

  describe('parsePageHtml master function', () => {
    it('parses full page into unified structured metadata', () => {
      const html = `
        <html>
          <head>
            <title>Acme Test</title>
            <meta name="description" content="Test description" />
          </head>
          <body>
            <h1>Main Test Headline</h1>
            <p>We offer premium consulting services to industry leaders.</p>
            <a href="mailto:test@acme.com">Contact</a>
          </body>
        </html>
      `;
      const parsed = parsePageHtml(html, 'https://acmetest.com');
      expect(parsed.title).toBe('Acme Test');
      expect(parsed.headline).toBe('Main Test Headline');
      expect(parsed.metaDescription).toBe('Test description');
      expect(parsed.emails).toContain('test@acme.com');
      expect(parsed.cleanText).toContain('Main Test Headline');
    });
  });
});
