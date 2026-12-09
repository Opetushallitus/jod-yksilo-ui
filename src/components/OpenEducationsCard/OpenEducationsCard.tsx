import React from 'react';
import { useTranslation } from 'react-i18next';

import { Button, useMediaQueries } from '@jod/design-system';
import { JodOpenInNew } from '@jod/design-system/icons';

import opintopolkuLogo from '@/../assets/opintopolku.svg';
import { useEnvironment } from '@/hooks/useEnvironment';
import { getLinkTo } from '@/utils/routeUtils';

interface OpenEducationsCardProps {
  /** Search term used for the Opintopolku search, e.g. the localized title of the education opportunity */
  searchTerm: string;
}

export const OpenEducationsCard = ({ searchTerm }: OpenEducationsCardProps) => {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { isPrd } = useEnvironment();
  const { sm } = useMediaQueries();

  const opintopolkuUrl = React.useMemo(
    () =>
      new URL(
        encodeURI(`https://${isPrd ? 'opintopolku.fi' : 'testiopintopolku.fi'}/konfo/${language}/haku/${searchTerm}`),
      ).href,
    [language, searchTerm, isPrd],
  );

  return (
    <div className="flex flex-col gap-4 rounded-lg bg-[#3A7A10] p-6 text-white">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-heading-2-mobile sm:text-heading-2">{t('education-opportunity.opintopolku.title')}</h3>
        {sm && (
          <img
            src={opintopolkuLogo}
            alt={t('education-opportunity.opintopolku.banner-alt-text')}
            className="mt-1 h-6 shrink-0"
          />
        )}
      </div>
      <div className="flex flex-col gap-6">
        <p className="text-body-md sm:text-body-lg">{t('education-opportunity.opintopolku.description')}</p>
        <Button
          testId="education-opportunity-open-opintopolku"
          label={t('education-opportunity.opintopolku.button-label')}
          icon={<JodOpenInNew size={24} ariaLabel={t('common:external-link')} />}
          iconSide="right"
          variant="white"
          linkComponent={getLinkTo(opintopolkuUrl, { useAnchor: true, target: '_blank' })}
          className="w-fit"
        />
      </div>
    </div>
  );
};
