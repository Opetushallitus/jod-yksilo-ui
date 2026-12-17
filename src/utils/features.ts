type Feature =
  | 'VIRTUAALIOHJAAJA'
  | 'VIRTUAALIOHJAAJA_OSAAMISET'
  | 'KOSKI'
  | 'JAKOLINKKI'
  | 'TMT_INTEGRATION'
  | 'MAHDOLLISUUDET_HAKU'
  | 'CV_IMPORT'
  | 'MPASSID'
  | 'SAMANKALTAISET_MAHDOLLISUUDET'
  | 'KOULUTUSMAHDOLLISUUS_MAKSULLISUUS'
  // Switches the toimiala codeset from TOL 2008 to TOL 2025. Enable when the backend starts
  // serving TOL 2025 codes; see src/utils/codes/codes.ts for why the two cannot coexist.
  | 'TOIMIALA_TOL2025';

//Default to false
export const features: Record<Feature, boolean> = {} as Record<Feature, boolean>;

export const loadFeatures = async () => {
  try {
    const loadedFeatures = await fetch(`${import.meta.env.BASE_URL}config/features.json`).then((res) => res.json());
    Object.assign(features, loadedFeatures);
  } catch (error) {
    // It's safe to ignore this error.
    // If feature loading fails, the app will continue to work with default disabled features.
    console.warn('Failed to load features, using defaults', error);
  }
};

export const isFeatureEnabled = (feature: Feature): boolean => {
  return features[feature] === true;
};
