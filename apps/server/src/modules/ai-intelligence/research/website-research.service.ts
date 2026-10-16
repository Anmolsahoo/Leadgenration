import type {
  WebsiteContactInfo,
  WebsitePageScanned,
  WebsiteResearchResult,
  WebsiteTechnicalObservations,
} from '@leadsphere/contracts';
import { assertSafeTargetUrl } from './ssrf-filter.js';
import {
  discoverAllInternalLinks,
  discoverKeyLinks,
  parsePageHtml,
  type ExtractedPageMetadata,
} from './html-metadata-extractor.js';

const MAX_PAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB cap
const PAGE_TIMEOUT_MS = 12000; // 12 seconds
const MAX_REDIRECTS = 3;
const USER_AGENT =
  'LeadSphere-AuditBot/1.0 (+https://leadsphere.app/bot; sales-intelligence-crawler)';

interface FetchPageResult {
  ok: boolean;
  finalUrl: string;
  statusCode: number;
  html: string;
  headers: Record<string, string>;
  responseTimeMs: number;
  sslValid: boolean;
  error?: string | undefined;
}

export class WebsiteResearchService {
  /**
   * Asserts that a target URL is safe (http/https and non-private IP).
   */
  public async assertSafeTargetUrl(url: string): Promise<URL> {
    return assertSafeTargetUrl(url);
  }

  /**
   * Safe fetcher with SSRF protection, size caps, and manual redirect validation.
   */
  private async safeFetchHtml(
    targetUrl: string,
    timeoutMs: number = PAGE_TIMEOUT_MS,
  ): Promise<FetchPageResult> {
    let currentUrl = targetUrl;
    let redirectCount = 0;
    const startTime = Date.now();

    while (redirectCount <= MAX_REDIRECTS) {
      // 1. SSRF and protocol assertion before every hop
      const parsedUrl = await this.assertSafeTargetUrl(currentUrl);
      const isHttps = parsedUrl.protocol === 'https:';

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(currentUrl, {
          method: 'GET',
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Cache-Control': 'no-cache',
          },
          redirect: 'manual',
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        const responseTimeMs = Date.now() - startTime;

        // Convert headers into record
        const headersRecord: Record<string, string> = {};
        response.headers.forEach((val, key) => {
          headersRecord[key.toLowerCase()] = val;
        });

        // 2. Handle HTTP Redirects (301, 302, 303, 307, 308)
        if (
          [301, 302, 303, 307, 308].includes(response.status) &&
          response.headers.has('location')
        ) {
          const redirectLocation = response.headers.get('location')!;
          currentUrl = new URL(redirectLocation, currentUrl).toString();
          redirectCount++;
          if (redirectCount > MAX_REDIRECTS) {
            return {
              ok: false,
              finalUrl: currentUrl,
              statusCode: response.status,
              html: '',
              headers: headersRecord,
              responseTimeMs,
              sslValid: isHttps,
              error: 'Exceeded maximum redirect limit (3 hops).',
            };
          }
          continue;
        }

        // 3. Verify Content-Type is HTML
        const contentType = response.headers.get('content-type') || '';
        if (
          !contentType.toLowerCase().includes('text/html') &&
          !contentType.toLowerCase().includes('application/xhtml+xml')
        ) {
          return {
            ok: false,
            finalUrl: currentUrl,
            statusCode: response.status,
            html: '',
            headers: headersRecord,
            responseTimeMs,
            sslValid: isHttps,
            error: `Skipped non-HTML content type: ${contentType}`,
          };
        }

        // 4. Stream response body up to 2MB cap
        let html = '';
        if (response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let totalBytes = 0;

          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                totalBytes += value.byteLength;
                html += decoder.decode(value, { stream: true });
                if (totalBytes >= MAX_PAGE_SIZE_BYTES) {
                  await reader.cancel();
                  break;
                }
              }
            }
            html += decoder.decode(); // flush
          } catch {
            // If stream interrupted, keep what was received
          }
        } else {
          html = await response.text();
        }

        return {
          ok: response.ok,
          finalUrl: currentUrl,
          statusCode: response.status,
          html,
          headers: headersRecord,
          responseTimeMs,
          sslValid: isHttps,
          error: !response.ok ? `HTTP status ${response.status} returned.` : undefined,
        };
      } catch (err: any) {
        clearTimeout(timeoutId);
        const responseTimeMs = Date.now() - startTime;

        if (err.name === 'AbortError' || err.code === 20) {
          return {
            ok: false,
            finalUrl: currentUrl,
            statusCode: 408,
            html: '',
            headers: {},
            responseTimeMs,
            sslValid: isHttps,
            error: `Website timed out after ${Math.round(timeoutMs / 1000)} seconds.`,
          };
        }

        if (
          err.code === 'CERT_HAS_EXPIRED' ||
          err.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
          err.message?.includes('SSL') ||
          err.message?.includes('certificate')
        ) {
          return {
            ok: false,
            finalUrl: currentUrl,
            statusCode: 495,
            html: '',
            headers: {},
            responseTimeMs,
            sslValid: false,
            error: 'SSL certificate verification failed for this website.',
          };
        }

        if (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED' || err.code === 'EHOSTUNREACH') {
          return {
            ok: false,
            finalUrl: currentUrl,
            statusCode: 503,
            html: '',
            headers: {},
            responseTimeMs,
            sslValid: isHttps,
            error: `Unable to connect to website server (${err.code}).`,
          };
        }

        return {
          ok: false,
          finalUrl: currentUrl,
          statusCode: 500,
          html: '',
          headers: {},
          responseTimeMs,
          sslValid: isHttps,
          error: err.message || 'Network request failed.',
        };
      }
    }

    return {
      ok: false,
      finalUrl: currentUrl,
      statusCode: 500,
      html: '',
      headers: {},
      responseTimeMs: Date.now() - startTime,
      sslValid: false,
      error: 'Unexpected request loop.',
    };
  }

  /**
   * Checks robots.txt to see if crawling is allowed for all bots.
   */
  private async checkRobotsTxt(origin: string): Promise<boolean> {
    try {
      const robotsUrl = `${origin}/robots.txt`;
      const result = await this.safeFetchHtml(robotsUrl, 3000);
      if (result.ok && result.html) {
        // Look for simple wildcard disallow
        const isDisallowed = /User-agent:\s*\*\s*\n(?:.*\n)*?Disallow:\s*\/\s*(?:\n|$)/i.test(
          result.html,
        );
        return !isDisallowed;
      }
      return true;
    } catch {
      return true; // proceed if robots.txt check fails
    }
  }

  /**
   * Main research orchestrator.
   * Crawls homepage and discovers up to 3 key pages (About, Services/Products, Contact).
   */
  public async researchWebsite(
    targetUrl: string,
    fallbackBusinessName?: string,
  ): Promise<WebsiteResearchResult> {
    // 1. Validate URL & SSRF
    let validatedUrlObj: URL;
    try {
      validatedUrlObj = await this.assertSafeTargetUrl(targetUrl);
    } catch (error: any) {
      return {
        isReachable: false,
        statusCode: 400,
        responseTimeMs: 0,
        title: '',
        metaDescription: '',
        headline: '',
        detectedTech: [],
        pagesScanned: 0,
        pages: [],
        services: [],
        products: [],
        contactInfo: { emails: [], phones: [], addresses: [], socialLinks: [] },
        navigation: [],
        technicalObservations: { technologies: [], sslValid: false, responseTimeMs: 0 },
        extractedHighlights: [],
        rawSummary: '',
        error: {
          code: error.code || 'INVALID_URL',
          message: error.message || 'Invalid website URL provided.',
        },
      };
    }

    const normalizedUrl = validatedUrlObj.toString();
    const origin = validatedUrlObj.origin;

    // 2. Check robots.txt (informational)
    await this.checkRobotsTxt(origin);

    // 3. Fetch Homepage
    const homeResult = await this.safeFetchHtml(normalizedUrl, PAGE_TIMEOUT_MS);

    if (!homeResult.ok && !homeResult.html) {
      return {
        isReachable: false,
        statusCode: homeResult.statusCode,
        responseTimeMs: homeResult.responseTimeMs,
        title: '',
        metaDescription: '',
        headline: '',
        detectedTech: [],
        pagesScanned: 1,
        pages: [
          {
            url: normalizedUrl,
            pageType: 'HOMEPAGE',
            title: 'Unreachable',
            statusCode: homeResult.statusCode,
            contentSnippet: homeResult.error || 'Connection failed',
          },
        ],
        services: [],
        products: [],
        contactInfo: { emails: [], phones: [], addresses: [], socialLinks: [] },
        navigation: [],
        technicalObservations: {
          technologies: [],
          sslValid: homeResult.sslValid,
          responseTimeMs: homeResult.responseTimeMs,
        },
        extractedHighlights: [],
        rawSummary: '',
        error: {
          code:
            homeResult.statusCode === 408
              ? 'TIMEOUT'
              : homeResult.statusCode === 495
                ? 'SSL_ERROR'
                : 'WEBSITE_UNREACHABLE',
          message:
            homeResult.error ||
            'Website could not be reached. Please check the URL or try again later.',
        },
      };
    }

    // 4. Parse Homepage HTML
    const homeMeta: ExtractedPageMetadata = parsePageHtml(
      homeResult.html,
      homeResult.finalUrl,
      homeResult.headers,
    );

    const scannedPages: WebsitePageScanned[] = [
      {
        url: homeResult.finalUrl,
        pageType: 'HOMEPAGE',
        title: homeMeta.title || 'Homepage',
        statusCode: homeResult.statusCode,
        contentSnippet: homeMeta.cleanText.slice(0, 300),
      },
    ];

    const aggregatedServices = new Set<string>(homeMeta.services);
    const aggregatedProducts = new Set<string>(homeMeta.products);
    const aggregatedEmails = new Set<string>(homeMeta.emails);
    const aggregatedPhones = new Set<string>(homeMeta.phones);
    const aggregatedAddresses = new Set<string>(homeMeta.addresses);
    const aggregatedSocials = new Map<string, { platform: string; url: string }>();
    homeMeta.socialLinks.forEach((s) => aggregatedSocials.set(s.platform, s));
    const aggregatedTech = new Set<string>(homeMeta.detectedTech);
    const aggregatedHighlights = [...homeMeta.highlights];

    // 5. Discover Subpages across the full website
    const subpages = discoverKeyLinks(homeResult.html, homeResult.finalUrl);
    const subpageTargets: Array<{
      url: string;
      type: 'ABOUT' | 'SERVICES' | 'PRODUCTS' | 'CONTACT' | 'OTHER';
    }> = [];

    // Prioritize essential pages first
    if (subpages.aboutUrl) subpageTargets.push({ url: subpages.aboutUrl, type: 'ABOUT' });
    if (subpages.servicesUrl) subpageTargets.push({ url: subpages.servicesUrl, type: 'SERVICES' });
    if (subpages.productsUrl && subpages.productsUrl !== subpages.servicesUrl) {
      subpageTargets.push({ url: subpages.productsUrl, type: 'PRODUCTS' });
    }
    if (subpages.contactUrl) subpageTargets.push({ url: subpages.contactUrl, type: 'CONTACT' });

    // Deep discovery: find all additional internal links (pricing, case studies, solutions, portfolio, etc.)
    const deepCandidates = discoverAllInternalLinks(homeResult.html, homeResult.finalUrl, 15);
    for (const cand of deepCandidates) {
      if (!subpageTargets.some((t) => t.url === cand.url)) {
        subpageTargets.push({ url: cand.url, type: cand.type });
      }
    }

    // Crawl up to 10 comprehensive subpages
    const pagesToCrawl = subpageTargets.slice(0, 10);

    // Concurrently crawl in small batches of 3 for fast, safe scanning
    const BATCH_SIZE = 3;
    for (let i = 0; i < pagesToCrawl.length; i += BATCH_SIZE) {
      const batch = pagesToCrawl.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(async (target) => {
          const subResult = await this.safeFetchHtml(target.url, 7000);
          return { target, subResult };
        }),
      );

      for (const res of results) {
        if (res.status === 'fulfilled' && res.value.subResult.ok && res.value.subResult.html) {
          const { target, subResult } = res.value;
          const subMeta = parsePageHtml(subResult.html, subResult.finalUrl, subResult.headers);
          scannedPages.push({
            url: subResult.finalUrl,
            pageType: target.type,
            title: subMeta.title || target.type,
            statusCode: subResult.statusCode,
            contentSnippet: subMeta.cleanText.slice(0, 300),
          });

          subMeta.services.forEach((s) => aggregatedServices.add(s));
          subMeta.products.forEach((p) => aggregatedProducts.add(p));
          subMeta.emails.forEach((e) => aggregatedEmails.add(e));
          subMeta.phones.forEach((p) => aggregatedPhones.add(p));
          subMeta.addresses.forEach((a) => aggregatedAddresses.add(a));
          subMeta.socialLinks.forEach((s) => aggregatedSocials.set(s.platform, s));
          subMeta.detectedTech.forEach((t) => aggregatedTech.add(t));
          const firstHighlight = subMeta.highlights[0];
          if (firstHighlight && aggregatedHighlights.length < 10) {
            aggregatedHighlights.push(firstHighlight);
          }
        }
      }
    }

    const contactInfo: WebsiteContactInfo = {
      emails: Array.from(aggregatedEmails),
      phones: Array.from(aggregatedPhones),
      addresses: Array.from(aggregatedAddresses),
      socialLinks: Array.from(aggregatedSocials.values()),
    };

    const technicalObservations: WebsiteTechnicalObservations = {
      cms: homeMeta.cms,
      technologies: Array.from(aggregatedTech),
      sslValid: homeResult.sslValid,
      responseTimeMs: homeResult.responseTimeMs,
      serverHeader: homeResult.headers['server'],
    };

    const rawSummary = [
      homeMeta.headline ? `Value Proposition: ${homeMeta.headline}` : '',
      homeMeta.metaDescription ? `Description: ${homeMeta.metaDescription}` : '',
      aggregatedServices.size > 0
        ? `Identified Services: ${Array.from(aggregatedServices).join(', ')}`
        : '',
      aggregatedProducts.size > 0
        ? `Identified Products: ${Array.from(aggregatedProducts).join(', ')}`
        : '',
      contactInfo.emails.length > 0 ? `Contact Emails: ${contactInfo.emails.join(', ')}` : '',
      contactInfo.phones.length > 0 ? `Contact Phones: ${contactInfo.phones.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      isReachable: true,
      statusCode: homeResult.statusCode,
      responseTimeMs: homeResult.responseTimeMs,
      title: homeMeta.title || homeMeta.businessName || fallbackBusinessName || '',
      metaDescription: homeMeta.metaDescription,
      headline: homeMeta.headline,
      detectedTech: Array.from(aggregatedTech),
      pagesScanned: scannedPages.length,
      pages: scannedPages,
      services: Array.from(aggregatedServices),
      products: Array.from(aggregatedProducts),
      contactInfo,
      navigation: homeMeta.navigation,
      technicalObservations,
      extractedHighlights: aggregatedHighlights,
      rawSummary,
    };
  }
}
