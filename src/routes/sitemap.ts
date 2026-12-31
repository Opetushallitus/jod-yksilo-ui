import type { LoaderFunctionArgs } from 'react-router';

import { fetchFromApi } from '@/api/fetch.server';
import type { components } from '@/api/schema';
import i18n, { defaultLang, supportedLanguageCodes } from '@/i18n/config';

const API_TIMEOUT_MS = 5000;
const GROUPS_PER_PART = 1000;
const CACHE_CONTROL = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=60, stale-if-error=86400';

type Opportunity = components['schemas']['MahdollisuusDto'];

const getOpportunitySlug = (tyyppi: Opportunity['tyyppi'], lng: string) =>
  tyyppi === 'TYOMAHDOLLISUUS'
    ? i18n.t('slugs.job-opportunity.index', { lng })
    : i18n.t('slugs.education-opportunity.index', { lng });

const toUrls = (versions: Record<string, string>) => {
  const links = [...supportedLanguageCodes, 'x-default']
    .map(
      (hreflang) =>
        `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${versions[hreflang === 'x-default' ? defaultLang : hreflang]}"/>`,
    )
    .join('');
  return supportedLanguageCodes.map((lng) => `<url><loc>${versions[lng]}</loc>${links}</url>`);
};

const xml = (root: string, attributes: string, body: string[]) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<${root} ${attributes}>\n${body.join('\n')}\n</${root}>\n`, {
    headers: { 'Content-Type': 'application/xml', 'Cache-Control': CACHE_CONTROL },
  });

/** Serves the sitemap index, or the part given by the `part` parameter (`{n}.xml`). */
export const loader = async ({ params: { part } }: LoaderFunctionArgs) => {
  const partNumber = part === undefined ? undefined : Number(/^([1-9]\d*)\.xml$/.exec(part)?.[1]);
  if (Number.isNaN(partNumber)) {
    return new Response(null, { status: 404 });
  }

  let opportunities: Opportunity[];
  try {
    const response = await fetchFromApi('/yksilo/api/mahdollisuudet/aktiiviset', API_TIMEOUT_MS);
    if (!response.ok) {
      return new Response(null, { status: 503 });
    }
    opportunities = await response.json();
  } catch {
    return new Response(null, { status: 503 });
  }

  const site = `${process.env.SITE_URL}/yksilo`;
  // The home pages are the first group.
  const groupCount = opportunities.length + 1;

  if (partNumber === undefined) {
    const parts = Array.from({ length: Math.ceil(groupCount / GROUPS_PER_PART) }, (_, i) => i + 1);
    return xml(
      'sitemapindex',
      'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
      parts.map((n) => `<sitemap><loc>${site}/sitemaps/${n}.xml</loc></sitemap>`),
    );
  }

  const start = (partNumber - 1) * GROUPS_PER_PART;
  if (start >= groupCount) {
    return new Response(null, { status: 404 });
  }
  const groups = [undefined, ...opportunities]
    .slice(start, start + GROUPS_PER_PART)
    .map((opportunity) =>
      Object.fromEntries(
        supportedLanguageCodes.map((lng) => [
          lng,
          opportunity
            ? `${site}/${lng}/${getOpportunitySlug(opportunity.tyyppi, lng)}/${opportunity.id}`
            : `${site}/${lng}`,
        ]),
      ),
    );
  return xml(
    'urlset',
    'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml"',
    groups.flatMap(toUrls),
  );
};
