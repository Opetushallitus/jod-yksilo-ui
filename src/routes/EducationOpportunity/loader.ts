import { LoaderFunction } from 'react-router';

import { client } from '@/api/client';
import { osaamiset as osaamisetService } from '@/api/osaamiset';
import { getKohtaantoSamankaltaiset } from '@/api/samankaltaiset';
import type { components } from '@/api/schema';
import type { LangCode } from '@/i18n/config';
import type { Jakauma, KoulutusmahdollisuusJakaumat } from '@/routes/types';
import { YksiloLoaderContext, yksiloLoaderContextHasSession } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { sortByProperty } from '@/utils';
import { getCodeset, getEducationCodesetValues } from '@/utils/codes/codes';
import { isFeatureEnabled } from '@/utils/features';

import { Codeset, type EducationCodeSetValues } from '../../utils/jakaumaUtils';

// Koulutusala is always shown on level 1, so the mixed level koulutusala jakauma is replaced
export const normalizeJakaumat = (jakaumat?: KoulutusmahdollisuusJakaumat) => {
  if (jakaumat) {
    if (jakaumat.koulutusalaTaso1) {
      jakaumat.koulutusala = jakaumat.koulutusalaTaso1;
    } else {
      delete jakaumat.koulutusala;
    }
    delete jakaumat.koulutusalaTaso1;
    Object.values(jakaumat).forEach((jakauma: Jakauma) => {
      if (jakauma.arvot) {
        jakauma.arvot.sort(sortByProperty('osuus', true));
      }
    });
  }
};

const mapToArvo = (arvo: components['schemas']['ArvoDto']) => arvo.arvo;

const mapJakaumaToCodeValue = async (codeset: Codeset, lang: LangCode, jakauma?: Jakauma) => {
  if (!jakauma || !jakauma.arvot || jakauma.arvot.length === 0) {
    return [];
  }
  const codes = await getCodeset(codeset, lang);
  return jakauma.arvot.map((arvo) => ({ code: arvo.arvo, value: codes.get(arvo.arvo) ?? arvo.arvo }));
};

// The places come from the bundled codesets, so the server can render them too.
export const getPlaceCodesetValues = async (jakaumat: KoulutusmahdollisuusJakaumat, lng: LangCode) => ({
  kunta: await mapJakaumaToCodeValue('kunta', lng, jakaumat.kunta),
  maakunta: await mapJakaumaToCodeValue('maakunta', lng, jakaumat.maakunta),
});
const loader = (async ({ request, params, context }) => {
  if (!params.id) {
    throw new Response('Bad request', { status: 400 });
  }

  const { data } = await client.GET('/api/koulutusmahdollisuudet/{id}', {
    signal: request.signal,
    params: { path: { id: params.id } },
  });
  const koulutusmahdollisuus = data as components['schemas']['KoulutusmahdollisuusFullDto'];
  const jakaumat = koulutusmahdollisuus?.jakaumat as unknown as KoulutusmahdollisuusJakaumat;

  normalizeJakaumat(jakaumat);

  const codesetValues: EducationCodeSetValues = {
    aika: jakaumat.aika ? await getEducationCodesetValues(jakaumat.aika.arvot.map(mapToArvo)) : [],
    opetustapa: jakaumat.opetustapa ? await getEducationCodesetValues(jakaumat.opetustapa.arvot.map(mapToArvo)) : [],
    koulutusala: jakaumat.koulutusala ? await getEducationCodesetValues(jakaumat.koulutusala.arvot.map(mapToArvo)) : [],
    ...(await getPlaceCodesetValues(jakaumat, params.lng as LangCode)),
  };
  // Not awaited: the suggestions are slow, so the page is shown while they are still loading
  const kohtaantoOpportunities = isFeatureEnabled('SAMANKALTAISET_MAHDOLLISUUDET')
    ? getKohtaantoSamankaltaiset({ id: params.id, tyyppi: 'KOULUTUSMAHDOLLISUUS' }, request.signal)
    : undefined;

  const [osaamiset] = await Promise.all([
    osaamisetService.combine(
      koulutusmahdollisuus?.jakaumat?.osaaminen?.arvot,
      (value) => value.arvo,
      (_, osaaminen) => osaaminen,
      request.signal,
    ),
  ]);

  let profiiliKiinnostuksetUris: string[] = [];
  if (yksiloLoaderContextHasSession(context)) {
    const [, profiiliOsaamisetRes] = await Promise.all([
      useToolStore.getState().updateSuosikit(true),
      client.GET('/api/profiili/kiinnostukset/osaamiset', { signal: request.signal }),
    ]);
    profiiliKiinnostuksetUris = (profiiliOsaamisetRes.data?.kiinnostukset ?? []).filter(Boolean);
  }

  return {
    codesetValues,
    jakaumat,
    koulutusmahdollisuus,
    osaamiset,
    profiiliKiinnostuksetUris,
    kohtaantoOpportunities,
  };
}) satisfies LoaderFunction<YksiloLoaderContext>;

export type LoaderData = Awaited<ReturnType<typeof loader>>;
export default loader;
