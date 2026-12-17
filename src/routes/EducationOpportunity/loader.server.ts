import { data, type LoaderFunction } from 'react-router';

import { fetchActiveOpportunity } from '@/api/fetch.server';
import type { components } from '@/api/schema';
import type { LangCode } from '@/i18n/config';
import type { KoulutusmahdollisuusJakaumat } from '@/routes/types';

import { getPlaceCodesetValues, type LoaderData, normalizeJakaumat } from './loader';

// Only the detail and the bundled places, so that the page renders from one API call.
export const loader = (async ({ params: { id, lng } }) => {
  const koulutusmahdollisuus = await fetchActiveOpportunity<components['schemas']['KoulutusmahdollisuusFullDto']>(
    'koulutusmahdollisuudet',
    id,
  );
  if (typeof koulutusmahdollisuus === 'number') {
    return data(null, { status: koulutusmahdollisuus });
  }

  const jakaumat = koulutusmahdollisuus.jakaumat as unknown as KoulutusmahdollisuusJakaumat;
  normalizeJakaumat(jakaumat);

  return {
    codesetValues: {
      aika: [],
      opetustapa: [],
      koulutusala: [],
      ...(await getPlaceCodesetValues(jakaumat, lng as LangCode)),
    },
    jakaumat,
    koulutusmahdollisuus,
    osaamiset: [],
    profiiliKiinnostuksetUris: [],
    kohtaantoOpportunities: undefined,
  } satisfies LoaderData;
}) satisfies LoaderFunction;
