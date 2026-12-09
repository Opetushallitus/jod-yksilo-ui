import React from 'react';
import { useTranslation } from 'react-i18next';

import { JodInfo } from '@jod/design-system/icons';

import type { components } from '@/api/schema';

import { TooltipWrapper } from '../Tooltip/TooltipWrapper';
import { OpportunityDetail } from './components/OpportunityDetail';
import { OpportunityDetailsWrapper } from './components/OpportunityDetailsWrapper';
import { OpportunityCardWrapper, type OpportunityCardProps } from './OpportunityCard';

type EducationOpportunityCardProps = {
  kesto?: components['schemas']['KoulutusmahdollisuusFullDto']['kesto'];
  yleisinKoulutusala?: string;
} & OpportunityCardProps;

export const EducationOpportunityCard = ({ kesto, yleisinKoulutusala, ...rest }: EducationOpportunityCardProps) => {
  const { t } = useTranslation();

  const duration = React.useMemo(() => {
    if (!kesto?.mediaani || kesto.mediaani === 0) {
      return t('job-opportunity.missing-data');
    }

    return kesto?.mediaani < 12
      ? t('n-months-short', { count: kesto.mediaani })
      : t('n-years', { count: Math.round(kesto.mediaani / 12) });
  }, [kesto?.mediaani, t]);

  return (
    <OpportunityCardWrapper {...rest}>
      <OpportunityDetailsWrapper>
        <OpportunityDetail
          title={t('tool.education-opportunity-duration')}
          value={duration}
          icon={
            <TooltipWrapper
              tooltipPlacement="top"
              tooltipContent={
                <div className="max-w-[290px] text-body-xs leading-5">
                  {t('tool.education-opportunity-duration-tooltip')}
                </div>
              }
            >
              <JodInfo size={18} className="text-primary-5-light-1" />
            </TooltipWrapper>
          }
        />
        <OpportunityDetail
          title={t('tool.education-opportunity-koulutusala')}
          value={yleisinKoulutusala ?? t('job-opportunity.missing-data')}
          icon={
            <TooltipWrapper
              tooltipPlacement="top"
              tooltipContent={
                <div className="max-w-[290px] text-body-xs leading-5">
                  {t('tool.education-opportunity-koulutusala-tooltip')}
                </div>
              }
            >
              <JodInfo size={18} className="text-primary-5-light-1" />
            </TooltipWrapper>
          }
        />
      </OpportunityDetailsWrapper>
      {rest.children}
    </OpportunityCardWrapper>
  );
};
