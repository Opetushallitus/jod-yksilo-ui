import { components } from '@/api/schema';
import type { LangCode } from '@/i18n/config';

export const GROUP_BY_SOURCE = 'GROUP_BY_SOURCE';
export const GROUP_BY_ALPHABET = 'GROUP_BY_ALPHABET';

export interface FilterData {
  label: Record<string, string | undefined>;
  value: string[];
  checked: boolean;
}

export const FILTERS_ORDER = ['TOIMENKUVA', 'KOULUTUS', 'TOIMINTO', 'MUU_OSAAMINEN', 'KIINNOSTUS'] as const;
export type CompetenceSourceType = (typeof FILTERS_ORDER)[number];
export interface FiltersType {
  TOIMENKUVA: FilterData[];
  KOULUTUS: FilterData[];
  TOIMINTO: FilterData[];
  MUU_OSAAMINEN: FilterData[];
  KIINNOSTUS?: FilterData[];
}

export interface GroupByProps {
  filters: FiltersType;
  filterKeys: (keyof FiltersType)[];
  locale: LangCode;
  osaamiset: components['schemas']['YksilonOsaaminenDto'][];
  isOsaaminenVisible: (key: CompetenceSourceType, id?: string) => boolean;
}
export interface MobileFilterButton {
  mobileFilterOpenerComponent: React.ReactNode;
}
