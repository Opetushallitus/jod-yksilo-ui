import React from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Spinner } from '@jod/design-system';
import { JodOpenInNew, JodPathDuration } from '@jod/design-system/icons';

import { components } from '@/api/schema';
import i18n, { LangCode } from '@/i18n/config';
import { getOpintopolkuKoulutus, OpintopolkuKoulutusResponse } from '@/utils/opintopolku';

interface OpintopolkuKoulutusProps {
  oid: string;
  title: string;
  description: string;
  credits: string | undefined;
  creditUnit: string;
}

const stripHtmlTags = (text: string) => {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const textLines: string[] = [];
  doc.body.childNodes.forEach((childNode) => {
    if ((childNode.textContent ?? '').trim().length > 0) {
      textLines.push(childNode.textContent?.trim() ?? '');
    }
  });
  const result = textLines.join('\n');
  return result;
};

const fallbackLanguages: Record<LangCode, LangCode[]> = {
  fi: ['en', 'sv'],
  sv: ['fi', 'en'],
  en: ['fi', 'sv'],
};

const getLocalizedOpintopolkuText = (text: Record<LangCode, string | undefined> | undefined) => {
  const language = i18n.language as LangCode;
  return text?.[language] ?? fallbackLanguages[language]?.map((lang) => text?.[lang]).find((t) => !!t) ?? '';
};

const getCredits = (metadata: OpintopolkuKoulutusResponse['metadata']): string | undefined => {
  if (metadata.opintojenLaajuusNumero !== undefined && Number.isFinite(metadata.opintojenLaajuusNumero)) {
    return String(metadata.opintojenLaajuusNumero);
  } else if (metadata.opintojenLaajuusNumeroMin !== undefined || metadata.opintojenLaajuusNumeroMax !== undefined) {
    const min = metadata.opintojenLaajuusNumeroMin ?? metadata.opintojenLaajuusNumeroMax;
    const max = metadata.opintojenLaajuusNumeroMax ?? metadata.opintojenLaajuusNumeroMin;
    return min === max ? String(min) : `${min} - ${max}`;
  }
  return undefined;
};

const OpintopolkuKoulutus = ({ oid, title, description, credits, creditUnit }: OpintopolkuKoulutusProps) => {
  const { t } = useTranslation();
  const plainDescription = stripHtmlTags(description);

  return (
    <li className="relative flex flex-col gap-5 overflow-hidden rounded-md bg-white p-7 text-primary-gray shadow-[0_4px_10px_0_rgba(0,0,0,0.15)] before:absolute before:inset-x-0 before:top-0 before:h-[5px] before:bg-[#397B0F]">
      <h4 className="text-heading-2 hover:text-accent">
        <a
          href={`https://opintopolku.fi/konfo/${i18n.language}/koulutus/${oid}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {title}
          &nbsp;
          <JodOpenInNew ariaLabel={t('common:external-link')} className="mb-1 inline-flex align-middle" />
        </a>
      </h4>
      <p className="line-clamp-3 font-arial text-body-md whitespace-pre-line text-primary-gray">{plainDescription}</p>
      {credits && (
        <div className="flex items-center gap-2 text-secondary-gray">
          <JodPathDuration size={24} />
          <span className="font-arial text-body-sm">
            {credits} {creditUnit}
          </span>
        </div>
      )}
    </li>
  );
};

const PAGE_SIZE = 5;

export const OpintopolkuKoulutusList = ({
  koulutukset,
}: {
  koulutukset: components['schemas']['KoulutusmahdollisuusFullDto']['koulutukset'];
}) => {
  const { t } = useTranslation();
  const headingId = React.useId();

  const [fetchedKoulutukset, setFetchedKoulutukset] = React.useState<OpintopolkuKoulutusProps[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const nextIndexRef = React.useRef(0);
  const fetchIdRef = React.useRef(0);
  const listRef = React.useRef<HTMLUListElement>(null);
  // Index of the item to move focus to once "show more" has rendered the next page
  const focusIndexRef = React.useRef<number | null>(null);

  const oids = React.useMemo(
    () => koulutukset?.map((koulutus) => koulutus.oid).filter((oid): oid is string => !!oid) ?? [],
    [koulutukset],
  );

  // How many items to display
  const displayCount = PAGE_SIZE * page;

  // Check if we have more items to show (fetched more than displayed)
  const hasMore = fetchedKoulutukset.length > displayCount;

  // Items to display (limited to displayCount)
  const displayedKoulutukset = fetchedKoulutukset.slice(0, displayCount);

  const fetchBatch = async (oids: string[], fetchId: number) => {
    const results = await Promise.all(oids.map((oid) => getOpintopolkuKoulutus(oid)));
    // If fetchId doesn't match, it means a new fetch has started and we should discard these results
    if (fetchId !== fetchIdRef.current) return [];
    return results
      .map((data, i) =>
        data
          ? {
              oid: oids[i],
              title: getLocalizedOpintopolkuText(data.nimi),
              description: getLocalizedOpintopolkuText(data.metadata?.kuvaus),
              credits: getCredits(data.metadata),
              creditUnit: getLocalizedOpintopolkuText(data.metadata?.opintojenLaajuusyksikko?.nimi),
            }
          : undefined,
      )
      .filter(Boolean) as OpintopolkuKoulutusProps[];
  };

  const fetchMore = React.useCallback(async () => {
    // If we've already fetched all items, do nothing
    if (nextIndexRef.current >= oids.length) return;

    // Increment fetchId to invalidate any ongoing fetches
    const currentFetchId = fetchIdRef.current;
    setLoading(true);

    const fetchCount = PAGE_SIZE + 1;
    const newKoulutukset: OpintopolkuKoulutusProps[] = [];

    while (nextIndexRef.current < oids.length && newKoulutukset.length < fetchCount) {
      const batchSize = Math.min(fetchCount - newKoulutukset.length, PAGE_SIZE);
      const batchOids = oids.slice(nextIndexRef.current, nextIndexRef.current + batchSize);
      nextIndexRef.current += batchOids.length;

      const batchResults = await fetchBatch(batchOids, currentFetchId);
      newKoulutukset.push(...batchResults);

      if (currentFetchId !== fetchIdRef.current) return;
    }

    setFetchedKoulutukset((prev) => [...prev, ...newKoulutukset]);
    setLoading(false);
  }, [oids]);

  const handleShowMore = React.useCallback(() => {
    const newPage = page + 1;
    // The button is removed while loading and after the last page, so move focus to the first new item instead
    focusIndexRef.current = PAGE_SIZE * page;
    setPage(newPage);
    // Fetch more if we don't have enough items for the next page + 1 to check hasMore
    const neededCount = PAGE_SIZE * newPage + 1;
    if (fetchedKoulutukset.length < neededCount && nextIndexRef.current < oids.length) {
      void fetchMore();
    }
  }, [page, fetchedKoulutukset.length, oids.length, fetchMore]);

  React.useEffect(() => {
    if (loading || focusIndexRef.current === null) return;
    const links = listRef.current?.querySelectorAll<HTMLAnchorElement>(':scope > li h4 a');
    if (!links?.length) return;
    // If some of the fetched items failed, there may be fewer new items than expected
    links[Math.min(focusIndexRef.current, links.length - 1)].focus();
    focusIndexRef.current = null;
  }, [loading, displayedKoulutukset.length]);

  React.useEffect(() => {
    fetchIdRef.current++;
    nextIndexRef.current = 0;
    focusIndexRef.current = null;
    setFetchedKoulutukset([]);
    setPage(1);
    setLoading(false);
  }, [oids]);

  React.useEffect(() => {
    if (fetchedKoulutukset.length === 0 && oids.length > 0 && !loading) {
      void fetchMore();
    }
  }, [fetchedKoulutukset.length, oids.length, loading, fetchMore]);

  return fetchedKoulutukset.length > 0 || loading ? (
    <div className="mt-9 flex flex-col gap-4">
      <h3 id={headingId} className="text-heading-2-mobile sm:text-heading-2">
        {t('education-opportunity.open-educations')}
      </h3>
      {/* Safari drops list semantics when list-style is none, so the role is needed */}
      {/* oxlint-disable-next-line jsx_a11y/no-redundant-roles */}
      <ul ref={listRef} role="list" aria-labelledby={headingId} className="flex flex-col gap-4">
        {displayedKoulutukset.map((koulutus) => (
          <OpintopolkuKoulutus key={koulutus.oid} {...koulutus} />
        ))}
      </ul>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <output> is not reliably exposed as a live region */}
      <div role="status" aria-live="polite" className="sr-only">
        {loading ? t('education-opportunity.loading-educations') : ''}
      </div>
      {loading && (
        <div className="flex justify-center">
          <Spinner size={32} color="accent" />
        </div>
      )}
      {!loading && hasMore && (
        <div className="flex justify-start pl-4">
          <Button label={t('show-more')} variant="plain" onClick={handleShowMore} />
        </div>
      )}
    </div>
  ) : null;
};
