import React from 'react';
import { useTranslation } from 'react-i18next';

import { focusMainHeading } from '@/utils/focusMainHeading';

// Rendered on the server and during hydration for the pages whose data loads only in the browser, so that the header and the footer are in the HTML.
export const HydrateFallback = () => {
  const { t } = useTranslation();

  React.useEffect(
    () => () => {
      if (document.activeElement === document.body) {
        focusMainHeading();
      }
    },
    [],
  );

  return (
    <>
      <title>{t('my-competence-path')}</title>
      <main id="jod-main" aria-busy="true" className="min-h-screen" />
    </>
  );
};
