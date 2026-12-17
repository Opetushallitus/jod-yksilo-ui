import { fetchFromSite } from '@/api/fetch.server';
import type { components } from '@/api/schema';
import i18n, { supportedLanguageCodes } from '@/i18n/config';

const API_TIMEOUT_MS = 5000;

const getOpportunitySlug = ({ tyyppi, kieli }: components['schemas']['AktiivinenMahdollisuusDto']) =>
  tyyppi === 'TYOMAHDOLLISUUS'
    ? i18n.t('slugs.job-opportunity.index', { lng: kieli })
    : i18n.t('slugs.education-opportunity.index', { lng: kieli });

export const loader = async () => {
  let opportunities: components['schemas']['AktiivinenMahdollisuusDto'][];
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
  const urls = [
    ...supportedLanguageCodes.map((lng) => `${site}/${lng}`),
    ...opportunities.map(
      (opportunity) => `${site}/${opportunity.kieli}/${getOpportunitySlug(opportunity)}/${opportunity.id}`,
    ),
  ];

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `<url><loc>${url}</loc></url>`).join('\n')}\n</urlset>\n`,
    {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=60, stale-if-error=86400',
      },
    },
  );
};
