import { useTranslation } from 'react-i18next';

// Rendered on the server and during hydration for the pages whose data loads only in the browser, so that the header and the footer are in the HTML.
export const HydrateFallback = () => {
  const { t } = useTranslation();
  return (
    <>
      <title>{t('my-competence-path')}</title>
      <main id="jod-main" className="min-h-screen" />
    </>
  );
};
