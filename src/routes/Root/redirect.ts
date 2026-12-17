import { redirect, replace } from 'react-router';

import i18n, { defaultLang } from '@/i18n/config';

export const loader = () => redirect(`/${defaultLang}`);

export const clientLoader = () => replace(`/${i18n.language}`);
