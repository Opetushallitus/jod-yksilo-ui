import { type ClientLoaderFunctionArgs, redirect } from 'react-router';

import i18n from '@/i18n/config';

export { HydrateFallback } from '@/routes/Root/HydrateFallback';

export const clientLoader = ({ params: { lng } }: ClientLoaderFunctionArgs) =>
  redirect(i18n.t('slugs.profile.front', { lng }));

// Without a component, React Router would treat the module as a resource route.
export default () => null;
