import type { TFunction } from 'i18next';
import { Outlet, useOutletContext } from 'react-router';

export const handle = { title: (t: TFunction) => t('profile.my-goals.title') };

// Passes the profile layout's outlet context on to the goals page.
export default function GoalsLayout() {
  return <Outlet context={useOutletContext()} />;
}
