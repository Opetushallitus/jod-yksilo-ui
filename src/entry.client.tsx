import React, { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { HydratedRouter } from 'react-router/dom';
import { Metric } from 'web-vitals';

import i18n, { getLanguageFromPath, loadRemoteTranslations } from './i18n/config';
import { useToolStore } from './stores/useToolStore';
import { loadFeatures } from './utils/features';

// The server rendered the flags and the Tolgee texts of the path's language, so the client needs them before it hydrates.
const lng = getLanguageFromPath(window.location.pathname);
await i18n.changeLanguage(lng);
await Promise.all([loadFeatures(), loadRemoteTranslations([lng])]);

// Must run after the feature flags are loaded, since the store rehydrates from sessionStorage
// while this module's imports are still being evaluated, i.e. before the flags are available.
useToolStore.getState().invalidateToimialaFilters();

startTransition(() => {
  const root = hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
    </StrictMode>,
  );

  if (import.meta.env.DEV) {
    // oxlint-disable-next-line typescript/no-floating-promises
    import('web-vitals').then((vitals) => {
      const warnOnlyNegativeMetrics = (metric: Metric) => {
        if (metric.rating !== 'good') {
          console.warn(`Metric ${metric.name} is not good`, metric);
        }
      };
      vitals.onCLS(warnOnlyNegativeMetrics);
      vitals.onINP(warnOnlyNegativeMetrics);
      vitals.onFCP(warnOnlyNegativeMetrics);
      vitals.onLCP(warnOnlyNegativeMetrics);
      vitals.onTTFB(warnOnlyNegativeMetrics);
    });
    // oxlint-disable-next-line typescript/no-floating-promises
    import('@axe-core/react').then((axe) => {
      // oxlint-disable-next-line typescript/no-floating-promises
      axe.default(React, root, 1000);
    });
  }
});
