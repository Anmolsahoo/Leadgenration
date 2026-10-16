export interface ExtractedPageMetadata {
  title: string;
  metaDescription: string;
  headline: string;
  businessName: string;
  emails: string[];
  phones: string[];
  addresses: string[];
  socialLinks: Array<{ platform: string; url: string }>;
  navigation: Array<{ label: string; url: string }>;
  services: string[];
  products: string[];
  detectedTech: string[];
  cms?: string | undefined;
  serverHeader?: string | undefined;
  cleanText: string;
  highlights: string[];
}

export interface DiscoveredSubpages {
  aboutUrl?: string | undefined;
  servicesUrl?: string | undefined;
  productsUrl?: string | undefined;
  contactUrl?: string | undefined;
}

/**
 * Decodes standard HTML entities into plain text.
 */
export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x2F;/g, '/')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number.parseInt(dec, 10)))
    .trim();
}

/**
 * Strips HTML tags and extraneous whitespace from raw HTML.
 */
export function stripHtmlTags(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, ' ')
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts meta tag attribute content by name or property.
 */
function getMetaContent(html: string, nameOrProperty: string): string {
  const regex = new RegExp(
    `<meta\\s+[^>]*(?:name|property)=["']${nameOrProperty}["'][^>]*content=["']([^"']*)["']`,
    'i',
  );
  const match = html.match(regex);
  if (match?.[1]) {
    return decodeHtmlEntities(match[1]);
  }

  // Reverse attribute order: content="..." name="..."
  const reverseRegex = new RegExp(
    `<meta\\s+[^>]*content=["']([^"']*)["'][^>]*(?:name|property)=["']${nameOrProperty}["']`,
    'i',
  );
  const reverseMatch = html.match(reverseRegex);
  return reverseMatch?.[1] ? decodeHtmlEntities(reverseMatch[1]) : '';
}

/**
 * Extracts title tag.
 */
export function extractTitle(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) {
    return decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim());
  }
  const ogTitle = getMetaContent(html, 'og:title');
  if (ogTitle) return ogTitle;
  return '';
}

/**
 * Extracts meta description.
 */
export function extractMetaDescription(html: string): string {
  const desc = getMetaContent(html, 'description');
  if (desc) return desc;
  const ogDesc = getMetaContent(html, 'og:description');
  if (ogDesc) return ogDesc;
  const twitterDesc = getMetaContent(html, 'twitter:description');
  return twitterDesc || '';
}

/**
 * Extracts first primary H1 or main hero headline.
 */
export function extractHeadline(html: string): string {
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1Match?.[1]) {
    const clean = stripHtmlTags(h1Match[1]);
    if (clean.length > 2) return clean;
  }
  const h2Match = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
  if (h2Match?.[1]) {
    const clean = stripHtmlTags(h2Match[1]);
    if (clean.length > 2) return clean;
  }
  return '';
}

/**
 * Attempts to infer business name from title, og:site_name, or schema.org JSON-LD.
 */
export function extractBusinessName(html: string, fallbackName?: string): string {
  const ogSiteName = getMetaContent(html, 'og:site_name');
  if (ogSiteName && ogSiteName.length < 80) return ogSiteName;

  // Check JSON-LD
  const jsonLdMatch = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  if (jsonLdMatch) {
    for (const tag of jsonLdMatch) {
      try {
        const jsonContent = tag.replace(/<script[^>]*>/i, '').replace(/<\/script>/i, '');
        const data = JSON.parse(jsonContent);
        if (data && typeof data === 'object') {
          if (data.name && typeof data.name === 'string') {
            return data.name.trim();
          }
          if (Array.isArray(data['@graph'])) {
            const org = data['@graph'].find(
              (item: any) =>
                item['@type'] === 'Organization' ||
                item['@type'] === 'LocalBusiness' ||
                item['@type'] === 'Corporation',
            );
            if (org?.name && typeof org.name === 'string') {
              return org.name.trim();
            }
          }
        }
      } catch {
        // Ignore invalid JSON-LD blocks
      }
    }
  }

  // Parse title: "Acme Corp | Premium Solutions" -> "Acme Corp"
  const title = extractTitle(html);
  if (title) {
    const parts = title.split(/[|–—:•·-]/);
    const firstPart = parts[0]?.trim();
    if (parts.length > 1 && firstPart && firstPart.length >= 2 && firstPart.length <= 50) {
      return firstPart;
    }
  }

  return fallbackName || title || '';
}

/**
 * Extracts emails from mailto: links and raw text.
 */
export function extractEmails(html: string): string[] {
  const emails = new Set<string>();

  // mailto: links
  const mailtoRegex = /href=["']mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})["']/gi;
  let match: RegExpExecArray | null;
  while ((match = mailtoRegex.exec(html)) !== null) {
    const rawEmail = match[1];
    if (rawEmail) {
      emails.add(rawEmail.toLowerCase());
    }
  }

  // Raw text regex
  const text = stripHtmlTags(html);
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  const rawMatches = text.match(emailRegex) || [];
  for (const email of rawMatches) {
    const lower = email.toLowerCase();
    // Exclude common file extension artifacts or placeholders
    if (!lower.endsWith('.png') && !lower.endsWith('.jpg') && !lower.endsWith('.webp') && !lower.includes('example.com')) {
      emails.add(lower);
    }
  }

  return Array.from(emails).slice(0, 10);
}

/**
 * Extracts phone numbers from tel: links and common phone patterns.
 */
export function extractPhones(html: string): string[] {
  const phones = new Set<string>();

  // tel: links
  const telRegex = /href=["']tel:([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = telRegex.exec(html)) !== null) {
    const rawPhone = match[1];
    if (rawPhone) {
      const clean = rawPhone.replace(/[^\d+]/g, '').trim();
      if (clean.length >= 7 && clean.length <= 16) {
        phones.add(rawPhone.trim());
      }
    }
  }

  // Common international and domestic phone patterns in text
  const phonePattern = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g;
  const rawMatches = html.match(phonePattern) || [];
  for (const raw of rawMatches) {
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 13) {
      phones.add(raw.trim());
      if (phones.size >= 5) break;
    }
  }

  return Array.from(phones).slice(0, 5);
}

/**
 * Extracts social media URLs found on the page.
 */
export function extractSocialLinks(html: string): Array<{ platform: string; url: string }> {
  const platforms = [
    { platform: 'LinkedIn', pattern: /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[^"'\s>]+/i },
    { platform: 'Twitter/X', pattern: /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[^"'\s>]+/i },
    { platform: 'Facebook', pattern: /https?:\/\/(?:www\.)?facebook\.com\/[^"'\s>]+/i },
    { platform: 'Instagram', pattern: /https?:\/\/(?:www\.)?instagram\.com\/[^"'\s>]+/i },
    { platform: 'YouTube', pattern: /https?:\/\/(?:www\.)?youtube\.com\/(?:c\/|user\/|channel\/|@)?[^"'\s>]+/i },
    { platform: 'GitHub', pattern: /https?:\/\/(?:www\.)?github\.com\/[^"'\s>]+/i },
  ];

  const results: Array<{ platform: string; url: string }> = [];
  const seen = new Set<string>();

  for (const { platform, pattern } of platforms) {
    const match = html.match(pattern);
    if (match?.[0] && !seen.has(platform)) {
      results.push({ platform, url: match[0].replace(/["'>].*$/, '').trim() });
      seen.add(platform);
    }
  }

  return results;
}

/**
 * Extracts physical addresses from <address> tags or structured microdata.
 */
export function extractAddresses(html: string): string[] {
  const addresses: string[] = [];

  const addressTagMatches = html.match(/<address[^>]*>([\s\S]*?)<\/address>/gi);
  if (addressTagMatches) {
    for (const tag of addressTagMatches) {
      const clean = stripHtmlTags(tag);
      if (clean.length > 8 && clean.length < 250) {
        addresses.push(clean);
      }
    }
  }

  return addresses.slice(0, 3);
}

/**
 * Extracts main navigation links from <nav> or <header> tags.
 */
export function extractNavigation(html: string, baseUrl: string): Array<{ label: string; url: string }> {
  const navigation: Array<{ label: string; url: string }> = [];
  const seenUrls = new Set<string>();

  // Extract from <nav> tags or fallback to header links
  const navBlocks = html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi) || [];
  const contentToSearch = navBlocks.length > 0 ? navBlocks.join(' ') : html;

  const linkRegex = /<a\s+[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(contentToSearch)) !== null) {
    const href = match[1]?.trim();
    const labelRaw = match[2];
    if (!href || !labelRaw) continue;

    const label = stripHtmlTags(labelRaw).trim();
    if (!label || label.length > 40 || label.length < 2) continue;
    if (href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) continue;

    try {
      const absoluteUrl = new URL(href, baseUrl).toString();
      if (!seenUrls.has(absoluteUrl)) {
        seenUrls.add(absoluteUrl);
        navigation.push({ label, url: absoluteUrl });
        if (navigation.length >= 10) break;
      }
    } catch {
      // Ignore invalid URL parsing
    }
  }

  return navigation;
}

/**
 * Extracts potential service and product offerings mentioned in headings and lists.
 */
export function extractServicesAndProducts(html: string): {
  services: string[];
  products: string[];
} {
  const services = new Set<string>();
  const products = new Set<string>();

  // Scan for service keywords in list items following service/solution headings
  const sectionRegex =
    /<h[2-4][^>]*>(.*?(?:service|solution|what we do|our expertise|capabilities|offerings|products|features).*?)<\/h[2-4]>([\s\S]*?)(?=<h[1-4]|$)/gi;

  let sectionMatch: RegExpExecArray | null;
  while ((sectionMatch = sectionRegex.exec(html)) !== null) {
    const headingGroup = sectionMatch[1];
    const sectionBody = sectionMatch[2];
    if (!headingGroup || !sectionBody) continue;

    const headingText = stripHtmlTags(headingGroup).toLowerCase();
    const isProductSection = headingText.includes('product') || headingText.includes('feature') || headingText.includes('store');
    const targetSet = isProductSection ? products : services;

    // Extract bullet items
    const liMatches = sectionBody.match(/<li[^>]*>([\s\S]*?)<\/li>/gi) || [];
    for (const li of liMatches) {
      const clean = stripHtmlTags(li).trim();
      if (clean.length >= 3 && clean.length <= 80 && !clean.toLowerCase().includes('copyright')) {
        targetSet.add(clean);
        if (targetSet.size >= 8) break;
      }
    }

    // Extract subheadings (H3/H4/H5) in this section
    const subHeadings = sectionBody.match(/<h[3-5][^>]*>([\s\S]*?)<\/h[3-5]>/gi) || [];
    for (const sh of subHeadings) {
      const clean = stripHtmlTags(sh).trim();
      if (clean.length >= 3 && clean.length <= 60) {
        targetSet.add(clean);
        if (targetSet.size >= 8) break;
      }
    }
  }

  return {
    services: Array.from(services).slice(0, 10),
    products: Array.from(products).slice(0, 10),
  };
}

/**
 * Detects technologies, CMS, and frameworks from HTML source and HTTP headers.
 */
export function detectTechnologies(
  html: string,
  headers?: Record<string, string | string[] | undefined>,
): {
  detectedTech: string[];
  cms?: string | undefined;
  serverHeader?: string | undefined;
} {
  const tech = new Set<string>();
  let cms: string | undefined;

  const lowerHtml = html.toLowerCase();

  // WordPress
  if (lowerHtml.includes('/wp-content/') || lowerHtml.includes('/wp-includes/') || lowerHtml.includes('wp-json')) {
    tech.add('WordPress');
    cms = 'WordPress';
  }

  // Shopify
  if (lowerHtml.includes('cdn.shopify.com') || lowerHtml.includes('shopify.theme') || lowerHtml.includes('myshopify.com')) {
    tech.add('Shopify');
    cms = 'Shopify';
  }

  // Wix
  if (lowerHtml.includes('wix.com') || lowerHtml.includes('wix-warmup-data') || lowerHtml.includes('_wix_')) {
    tech.add('Wix');
    cms = 'Wix';
  }

  // Webflow
  if (lowerHtml.includes('webflow.com') || lowerHtml.includes('html data-wf-page')) {
    tech.add('Webflow');
    cms = 'Webflow';
  }

  // Squarespace
  if (lowerHtml.includes('squarespace.com') || lowerHtml.includes('static1.squarespace.com')) {
    tech.add('Squarespace');
    cms = 'Squarespace';
  }

  // Next.js & React
  if (lowerHtml.includes('__next_data__') || lowerHtml.includes('/_next/')) {
    tech.add('Next.js');
    tech.add('React');
  } else if (lowerHtml.includes('data-reactroot') || lowerHtml.includes('react.production.min.js')) {
    tech.add('React');
  }

  // Vue & Nuxt
  if (lowerHtml.includes('__nuxt__') || lowerHtml.includes('/_nuxt/')) {
    tech.add('Nuxt.js');
    tech.add('Vue');
  } else if (lowerHtml.includes('data-v-') || lowerHtml.includes('vue.min.js')) {
    tech.add('Vue');
  }

  // Tailwind CSS
  if (/class=["'][^"']*\b(?:flex|grid|hidden|inline-flex|rounded-lg|items-center)\b[^"']*["']/.test(html)) {
    tech.add('Tailwind CSS');
  }

  // Bootstrap
  if (lowerHtml.includes('bootstrap.min.css') || lowerHtml.includes('class="container-fluid"') || lowerHtml.includes('class="col-md-')) {
    tech.add('Bootstrap');
  }

  // Analytics & Tracking
  if (lowerHtml.includes('googletagmanager.com') || lowerHtml.includes('gtag(')) {
    tech.add('Google Tag Manager / GA4');
  }

  // Server headers
  let serverHeader: string | undefined;
  if (headers) {
    const rawServer = headers['server'];
    if (typeof rawServer === 'string') {
      serverHeader = rawServer;
      if (serverHeader.toLowerCase().includes('cloudflare')) tech.add('Cloudflare');
      if (serverHeader.toLowerCase().includes('nginx')) tech.add('Nginx');
      if (serverHeader.toLowerCase().includes('apache')) tech.add('Apache');
      if (serverHeader.toLowerCase().includes('vercel')) tech.add('Vercel');
    }
  }

  return {
    detectedTech: Array.from(tech),
    cms,
    serverHeader,
  };
}

/**
 * Discovers subpage candidate URLs (About, Services/Products, Contact) from links on the homepage.
 */
export function discoverKeyLinks(html: string, baseUrlStr: string): DiscoveredSubpages {
  const discovered: DiscoveredSubpages = {};
  let baseUrl: URL;
  try {
    baseUrl = new URL(baseUrlStr);
  } catch {
    return discovered;
  }

  const linkRegex = /<a\s+[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(html)) !== null) {
    const href = match[1]?.trim();
    const linkRaw = match[2];
    if (!href || !linkRaw) continue;

    const linkText = stripHtmlTags(linkRaw).toLowerCase().trim();
    if (href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) continue;

    let targetUrl: URL;
    try {
      targetUrl = new URL(href, baseUrl);
    } catch {
      continue;
    }

    // Only internal links on same hostname
    if (targetUrl.hostname !== baseUrl.hostname) continue;

    const path = targetUrl.pathname.toLowerCase();
    const fullHint = `${path} ${linkText}`;

    // About Page
    if (!discovered.aboutUrl) {
      if (
        fullHint.includes('about-us') ||
        fullHint.includes('/about') ||
        fullHint.includes('who-we-are') ||
        fullHint.includes('our-story') ||
        linkText === 'about' ||
        linkText === 'about us'
      ) {
        discovered.aboutUrl = targetUrl.toString();
      }
    }

    // Services Page
    if (!discovered.servicesUrl) {
      if (
        fullHint.includes('/services') ||
        fullHint.includes('what-we-do') ||
        fullHint.includes('/solutions') ||
        linkText === 'services' ||
        linkText === 'our services'
      ) {
        discovered.servicesUrl = targetUrl.toString();
      }
    }

    // Products Page
    if (!discovered.productsUrl) {
      if (
        fullHint.includes('/products') ||
        fullHint.includes('/shop') ||
        fullHint.includes('/store') ||
        linkText === 'products' ||
        linkText === 'store'
      ) {
        discovered.productsUrl = targetUrl.toString();
      }
    }

    // Contact Page
    if (!discovered.contactUrl) {
      if (
        fullHint.includes('/contact') ||
        fullHint.includes('contact-us') ||
        fullHint.includes('get-in-touch') ||
        linkText === 'contact' ||
        linkText === 'contact us'
      ) {
        discovered.contactUrl = targetUrl.toString();
      }
    }

    // If all 4 slots are found, stop searching early
    if (
      discovered.aboutUrl &&
      discovered.servicesUrl &&
      discovered.productsUrl &&
      discovered.contactUrl
    ) {
      break;
    }
  }

  return discovered;
}

export interface DiscoveredPageCandidate {
  url: string;
  type: 'ABOUT' | 'SERVICES' | 'PRODUCTS' | 'CONTACT' | 'OTHER';
  priority: number;
}

const STATIC_ASSET_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.webp',
  '.ico',
  '.bmp',
  '.tiff',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.rar',
  '.7z',
  '.mp3',
  '.mp4',
  '.avi',
  '.mov',
  '.wmv',
  '.webm',
  '.css',
  '.js',
  '.map',
  '.json',
  '.xml',
  '.txt',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.otf',
]);

/**
 * Discovers and prioritizes all internal links on a website for full deep crawl.
 */
export function discoverAllInternalLinks(
  html: string,
  baseUrlStr: string,
  maxLinks: number = 15,
): DiscoveredPageCandidate[] {
  let baseUrl: URL;
  try {
    baseUrl = new URL(baseUrlStr);
  } catch {
    return [];
  }

  const candidatesMap = new Map<string, DiscoveredPageCandidate>();
  const linkRegex = /<a\s+[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(html)) !== null) {
    const href = match[1]?.trim();
    const linkRaw = match[2];
    if (!href || !linkRaw) continue;

    if (
      href.startsWith('javascript:') ||
      href.startsWith('mailto:') ||
      href.startsWith('tel:') ||
      href.startsWith('#')
    ) {
      continue;
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(href, baseUrl);
    } catch {
      continue;
    }

    // Only internal links on same hostname
    if (targetUrl.hostname !== baseUrl.hostname) continue;

    // Filter out static asset extensions
    const pathnameLower = targetUrl.pathname.toLowerCase();
    const lastDotIdx = pathnameLower.lastIndexOf('.');
    if (lastDotIdx !== -1) {
      const ext = pathnameLower.slice(lastDotIdx);
      if (STATIC_ASSET_EXTENSIONS.has(ext)) continue;
    }

    // Strip hash and tracking params
    targetUrl.hash = '';
    targetUrl.searchParams.delete('utm_source');
    targetUrl.searchParams.delete('utm_medium');
    targetUrl.searchParams.delete('utm_campaign');
    targetUrl.searchParams.delete('utm_term');
    targetUrl.searchParams.delete('utm_content');
    targetUrl.searchParams.delete('ref');

    const cleanUrl = targetUrl.toString();
    const cleanPath = targetUrl.pathname.replace(/\/+$/, '') || '/';
    const basePath = baseUrl.pathname.replace(/\/+$/, '') || '/';

    // Ignore exact homepage link
    if (cleanPath === basePath && targetUrl.search === baseUrl.search) {
      continue;
    }

    const linkText = stripHtmlTags(linkRaw).toLowerCase().trim();
    const fullHint = `${pathnameLower} ${linkText}`;

    let type: 'ABOUT' | 'SERVICES' | 'PRODUCTS' | 'CONTACT' | 'OTHER' = 'OTHER';
    let priority = 4;

    if (
      fullHint.includes('/services') ||
      fullHint.includes('/solutions') ||
      fullHint.includes('what-we-do') ||
      fullHint.includes('/capabilities') ||
      fullHint.includes('/offerings')
    ) {
      type = 'SERVICES';
      priority = 1;
    } else if (
      fullHint.includes('/products') ||
      fullHint.includes('/pricing') ||
      fullHint.includes('/plans') ||
      fullHint.includes('/platform') ||
      fullHint.includes('/features') ||
      fullHint.includes('/store') ||
      fullHint.includes('/shop')
    ) {
      type = 'PRODUCTS';
      priority = 1;
    } else if (
      fullHint.includes('/about') ||
      fullHint.includes('about-us') ||
      fullHint.includes('who-we-are') ||
      fullHint.includes('our-story') ||
      fullHint.includes('/company') ||
      fullHint.includes('/team')
    ) {
      type = 'ABOUT';
      priority = 2;
    } else if (
      fullHint.includes('/contact') ||
      fullHint.includes('contact-us') ||
      fullHint.includes('get-in-touch') ||
      fullHint.includes('/support')
    ) {
      type = 'CONTACT';
      priority = 2;
    } else if (
      fullHint.includes('/case-studies') ||
      fullHint.includes('/portfolio') ||
      fullHint.includes('/projects') ||
      fullHint.includes('/clients') ||
      fullHint.includes('/testimonials') ||
      fullHint.includes('/faq') ||
      fullHint.includes('/industries')
    ) {
      type = 'OTHER';
      priority = 3;
    }

    if (!candidatesMap.has(cleanUrl) || (candidatesMap.get(cleanUrl)?.priority ?? 5) > priority) {
      candidatesMap.set(cleanUrl, { url: cleanUrl, type, priority });
    }
  }

  return Array.from(candidatesMap.values())
    .sort((a, b) => a.priority - b.priority)
    .slice(0, maxLinks);
}

/**
 * Extracts high-value copy highlights and summary paragraphs.
 */
export function extractHighlights(html: string): string[] {
  const highlights: string[] = [];

  // Look for meaningful paragraphs or mission statements
  const pMatches = html.match(/<p[^>]*>([\s\S]*?)<\/p>/gi) || [];
  for (const p of pMatches) {
    const clean = stripHtmlTags(p).trim();
    if (
      clean.length >= 40 &&
      clean.length <= 300 &&
      !clean.toLowerCase().includes('cookie') &&
      !clean.toLowerCase().includes('copyright') &&
      !clean.toLowerCase().includes('privacy policy')
    ) {
      highlights.push(clean);
      if (highlights.length >= 4) break;
    }
  }

  return highlights;
}

/**
 * Master parser function for a single page HTML string.
 */
export function parsePageHtml(
  html: string,
  url: string,
  headers?: Record<string, string | string[] | undefined>,
): ExtractedPageMetadata {
  const title = extractTitle(html);
  const metaDescription = extractMetaDescription(html);
  const headline = extractHeadline(html);
  const businessName = extractBusinessName(html);
  const emails = extractEmails(html);
  const phones = extractPhones(html);
  const addresses = extractAddresses(html);
  const socialLinks = extractSocialLinks(html);
  const navigation = extractNavigation(html, url);
  const { services, products } = extractServicesAndProducts(html);
  const { detectedTech, cms, serverHeader } = detectTechnologies(html, headers);
  const highlights = extractHighlights(html);
  const cleanText = stripHtmlTags(html).slice(0, 2500);

  return {
    title,
    metaDescription,
    headline,
    businessName,
    emails,
    phones,
    addresses,
    socialLinks,
    navigation,
    services,
    products,
    detectedTech,
    cms,
    serverHeader,
    cleanText,
    highlights,
  };
}
