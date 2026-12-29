import { useTranslation } from 'react-i18next';

import { cx } from '@jod/design-system';

import { components } from '@/api/schema';
import { getLocalizedText } from '@/utils';

export interface CompareCompetencesTableRowData {
  uri: string;
  nimi: components['schemas']['LokalisoituTeksti'];
  kuvaus: components['schemas']['LokalisoituTeksti'];
  profiili?: boolean;
  esiintyvyys?: number;
}

export type CompareCompetencesTableMode = 'osaaminen' | 'kiinnostus';

interface CompareCompetencesTableRowProps {
  row: CompareCompetencesTableRowData;
  mode: CompareCompetencesTableMode;
  className?: string;
}

export const CompareCompetencesTableRow = ({ row, mode, className }: CompareCompetencesTableRowProps) => {
  const { t } = useTranslation();
  const dotColorClassName = mode === 'kiinnostus' ? 'bg-primary-3' : 'bg-primary-1';
  return (
    <tr className={className}>
      <td className="w-full py-3 pr-7 pl-5 text-heading-5 hyphens-auto first-letter:uppercase">
        {getLocalizedText(row.nimi)}
      </td>

      <td className="justify-items-center pr-5">
        {row.profiili && (
          <>
            <div role="img" aria-label={t('found')} className={cx('size-4 rounded-full', dotColorClassName)} />
            <div aria-hidden className="hidden print:block">
              {t('found')}
            </div>
          </>
        )}
      </td>
    </tr>
  );
};
