import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/shallow';

import { Slider } from '@jod/design-system';

import { getEffectivePainotus, useToolStore } from '@/stores/useToolStore';

const OpportunityWeight = () => {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const painotus = useToolStore(useShallow((state) => getEffectivePainotus(state, language)));
  const setOsaamisKiinnostusPainotus = useToolStore((state) => state.setOsaamisKiinnostusPainotus);

  return (
    <div data-testid="tool-opportunity-slider" className="pt-4 not-sm:mb-5">
      <Slider
        label={t('tool.settings.general.weight-competences')}
        rightLabel={t('tool.settings.general.weight-interests')}
        ariaLabel={t('tool.settings.general.weight-aria-label')}
        getAriaValueText={(val) =>
          t('tool.settings.general.weight-aria-value-text', { competences: 100 - val, interests: val })
        }
        onValueChange={(val) => setOsaamisKiinnostusPainotus(val)}
        value={painotus.value}
        disabled={painotus.disabled}
      />
    </div>
  );
};

export default OpportunityWeight;
