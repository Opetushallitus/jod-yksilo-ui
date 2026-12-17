import { data, type LoaderFunction } from 'react-router';

import { fetchActiveOpportunity } from '@/api/fetch.server';
import type { components } from '@/api/schema';
import type { LangCode } from '@/i18n/config';
import type { TyomahdollisuusJakaumat } from '@/routes/types';

import { getCodesetValues, type LoaderData, sortJakaumat } from './loader';

// Only the detail and the bundled codesets, so that the page renders from one API call.
export const loader = (async ({ params: { id, lng } }) => {
  const tyomahdollisuus = await fetchActiveOpportunity<components['schemas']['TyomahdollisuusFullDto']>(
    'tyomahdollisuudet',
    id,
  );
  if (typeof tyomahdollisuus === 'number') {
    return data(null, { status: tyomahdollisuus });
  }

  const jakaumat = tyomahdollisuus.jakaumat as unknown as TyomahdollisuusJakaumat;
  sortJakaumat(jakaumat);

  return {
    tyomahdollisuus,
    osaamiset: [],
    ammatit: [],
    ammattiryhma: undefined,
    jakaumat,
    codesetValues: await getCodesetValues(jakaumat, lng as LangCode),
    profiiliOsaamisetUris: [],
    kohtaantoOpportunities: undefined,
  } satisfies LoaderData;
}) satisfies LoaderFunction;
