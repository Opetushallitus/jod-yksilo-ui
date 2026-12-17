import type { TFunction } from 'i18next';
import { Outlet } from 'react-router';

import { withYksiloContext } from '@/auth';
import { useAppRoutes } from '@/hooks/useAppRoutes';
import { HydrateFallback } from '@/routes/Root/HydrateFallback';

const Profile = () => {
  const { profileRoutes } = useAppRoutes();
  return <Outlet context={profileRoutes} />;
};

export default Profile;

export const clientLoader = withYksiloContext(() => null);

export { HydrateFallback };

export const handle = { title: (t: TFunction) => t('profile.index') };
