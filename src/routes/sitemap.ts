import { fetchFromSite } from '@/api/fetch.server';
import type { components } from '@/api/schema';
import i18n, { defaultLang, supportedLanguageCodes } from '@/i18n/config';

const API_TIMEOUT_MS = 5000;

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

export const loader = async () => {
  let opportunities: Opportunity[];
  try {
    const response = await fetchFromSite('/yksilo/api/mahdollisuudet/aktiiviset', API_TIMEOUT_MS);
    if (!response.ok) {
      return new Response(null, { status: 503 });
    }
    opportunities = await response.json();
  } catch {
    return new Response(null, { status: 503 });
  }

  const site = `${process.env.SITE_URL}/yksilo`;
  const versions = [
    Object.fromEntries(supportedLanguageCodes.map((lng) => [lng, `${site}/${lng}`])),
    ...opportunities.map(({ id, tyyppi }) =>
      Object.fromEntries(
        supportedLanguageCodes.map((lng) => [lng, `${site}/${lng}/${getOpportunitySlug(tyyppi, lng)}/${id}`]),
      ),
    ),
  ];

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${versions.flatMap(toUrls).join('\n')}\n</urlset>\n`,
    {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=60, stale-if-error=86400',
      },
    },
  );
};
