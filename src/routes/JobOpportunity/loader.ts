import { LoaderFunction } from 'react-router';

import { ammatit } from '@/api/ammatit';
import { client } from '@/api/client';
import { osaamiset } from '@/api/osaamiset';
import { getKohtaantoSamankaltaiset } from '@/api/samankaltaiset';
import { components } from '@/api/schema';
import type { LangCode } from '@/i18n/config';
import type { Jakauma, TyomahdollisuusJakaumat } from '@/routes/types';
import { YksiloLoaderContext, yksiloLoaderContextHasSession } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { sortByProperty } from '@/utils';
import { getCodesetValue } from '@/utils/codes/codes';
import { isFeatureEnabled } from '@/utils/features';

import type { Codeset, JobCodesetValues } from '../../utils/jakaumaUtils';

export const sortJakaumat = (jakaumat?: TyomahdollisuusJakaumat) => {
  if (jakaumat) {
    Object.values(jakaumat).forEach((jakauma: Jakauma) => {
      if (jakauma.arvot) {
        jakauma.arvot.sort(sortByProperty('osuus', true));
      }
    });
  }
};

export const getCodesetValues = async (jakaumat: TyomahdollisuusJakaumat, lng: LangCode): Promise<JobCodesetValues> => {
  const mapArvoToCodeValue = (codeset: Codeset) => (arvo: components['schemas']['ArvoDto']) =>
    getCodesetValue(codeset, arvo.arvo, lng).then((value) => ({ code: arvo.arvo, value }));

  return {
    kunta: jakaumat.kunta ? await Promise.all(jakaumat.kunta.arvot.map(mapArvoToCodeValue('kunta'))) : [],
    maa: jakaumat.maa ? await Promise.all(jakaumat.maa.arvot.map(mapArvoToCodeValue('maa'))) : [],
    maakunta: jakaumat.maakunta ? await Promise.all(jakaumat.maakunta.arvot.map(mapArvoToCodeValue('maakunta'))) : [],
    tyokieli: jakaumat.tyokieli ? await Promise.all(jakaumat.tyokieli.arvot.map(mapArvoToCodeValue('tyokieli'))) : [],
    toimiala: jakaumat.toimiala ? await Promise.all(jakaumat.toimiala.arvot.map(mapArvoToCodeValue('toimiala'))) : [],
  };
};

const loader = (async ({ request, params, context }) => {
  if (!params.id) {
    throw new Response('Bad request', { status: 400 });
  }

  const { data } = await client.GET('/api/tyomahdollisuudet/{id}', {
    signal: request.signal,
    params: { path: { id: params.id } },
  });

  const tyomahdollisuus = data as components['schemas']['TyomahdollisuusFullDto'];
  const jakaumat = tyomahdollisuus?.jakaumat as unknown as TyomahdollisuusJakaumat;

  sortJakaumat(jakaumat);
  const codesetValues = await getCodesetValues(jakaumat, params.lng as LangCode);

  // Not awaited: the suggestions are slow, so the page is shown while they are still loading
  const kohtaantoOpportunities = isFeatureEnabled('SAMANKALTAISET_MAHDOLLISUUDET')
    ? getKohtaantoSamankaltaiset({ id: params.id, tyyppi: 'TYOMAHDOLLISUUS' }, request.signal)
    : undefined;

  const [competences, occupations, occupationGroup] = await Promise.all([
    osaamiset.combine(
      tyomahdollisuus?.jakaumat?.osaaminen?.arvot,
      (value) => value.arvo,
      (value, osaaminen) => ({ ...osaaminen, osuus: value.osuus }),
      request.signal,
    ),
    ammatit.combine(
      tyomahdollisuus?.jakaumat?.ammatti?.arvot,
      (value) => value.arvo,
      (value, occupation) => ({ ...occupation, osuus: value.osuus }),
      request.signal,
    ),
    ammatit.get(tyomahdollisuus?.ammattiryhma?.uri ?? '', request.signal),
  ]);

  let profiiliOsaamisetUris: string[] = [];
  if (yksiloLoaderContextHasSession(context)) {
    const [, profiiliOsaamisetRes] = await Promise.all([
      useToolStore.getState().updateSuosikit(true),
      client.GET('/api/profiili/osaamiset', { signal: request.signal }),
    ]);
    profiiliOsaamisetUris = (profiiliOsaamisetRes.data ?? []).map((o) => o.osaaminen?.uri).filter(Boolean);
  }
  return {
    tyomahdollisuus,
    osaamiset: competences,
    ammatit: occupations,
    ammattiryhma: occupationGroup,
    jakaumat,
    codesetValues,
    profiiliOsaamisetUris,
    kohtaantoOpportunities,
  };
}) satisfies LoaderFunction<YksiloLoaderContext>;

export type LoaderData = Awaited<ReturnType<typeof loader>>;
export default loader;
