import React from 'react';
import { useTranslation } from 'react-i18next';

import { Button, useMediaQueries } from '@jod/design-system';
import { JodOpenInNew } from '@jod/design-system/icons';

import tmtLogo from '@/../assets/tyomarkkinatori.svg';
import { getLinkTo } from '@/utils/routeUtils';

interface TMTCardProps {
  /** Occupation group code used to filter the open jobs in Työmarkkinatori */
  ammattiryhmaKoodi?: string;
}

export const TMTCard = ({ ammattiryhmaKoodi }: TMTCardProps) => {
  const { t } = useTranslation();
  const { sm } = useMediaQueries();

  const tmtUrl = React.useMemo(() => {
    const url = new URL(t('job-opportunity.tyomarkkinatori.url'));

    if (ammattiryhmaKoodi) {
      url.searchParams.set('in', ammattiryhmaKoodi);
    }

    return url.href;
  }, [ammattiryhmaKoodi, t]);

  return (
    <div className="flex flex-col gap-4 rounded-lg bg-[#442496] p-6 text-white">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-heading-2-mobile sm:text-heading-2">{t('job-opportunity.tyomarkkinatori.title')}</h3>
        {sm && (
          <img src={tmtLogo} alt={t('job-opportunity.tyomarkkinatori.banner-alt-text')} className="h-7 shrink-0" />
        )}
      </div>
      <div className="flex flex-col gap-6">
        <p className="text-body-md sm:text-body-lg">{t('job-opportunity.tyomarkkinatori.description')}</p>
        <Button
          testId="job-opportunity-open-tyomarkkinatori"
          label={t('job-opportunity.tyomarkkinatori.button-label')}
          icon={<JodOpenInNew size={24} ariaLabel={t('common:external-link')} />}
          iconSide="right"
          variant="white"
          linkComponent={getLinkTo(tmtUrl, { useAnchor: true, target: '_blank' })}
          className="w-fit"
        />
      </div>
    </div>
  );
};
