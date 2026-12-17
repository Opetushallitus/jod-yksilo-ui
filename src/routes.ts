import { index, route, type RouteConfig, type RouteConfigEntry } from '@react-router/dev/routes';

import i18n, { supportedLanguageCodes } from './i18n/config';

// The id `{translation-key}|{lng}` is parsed by `useLocalizedRoutes` to localize the path in another language.
const localized = (key: string, lng: string, path: string, file: string, children?: RouteConfigEntry[]) =>
  route(path, file, { id: `${key}|${lng}` }, children);

const localizedRoutes = supportedLanguageCodes.flatMap((lng) => {
  const slug = {
    profile: i18n.t('slugs.profile.index', { lng }),
    front: i18n.t('slugs.profile.front', { lng }),
    competences: i18n.t('slugs.profile.competences', { lng }),
    workHistory: i18n.t('slugs.profile.work-history', { lng }),
    educationHistory: i18n.t('slugs.profile.education-history', { lng }),
    freeTimeActivities: i18n.t('slugs.profile.free-time-activities', { lng }),
    somethingElse: i18n.t('slugs.profile.something-else', { lng }),
    interests: i18n.t('slugs.profile.interests', { lng }),
    favorites: i18n.t('slugs.profile.favorites', { lng }),
    goals: i18n.t('slugs.profile.goals', { lng }),
    dataImportExport: i18n.t('slugs.profile.data-import-export', { lng }),
    preferences: i18n.t('slugs.profile.preferences', { lng }),
    login: i18n.t('slugs.profile.login', { lng }),
    tool: i18n.t('slugs.tool.index', { lng }),
    job: i18n.t('slugs.job-opportunity.index', { lng }),
    education: i18n.t('slugs.education-opportunity.index', { lng }),
    search: i18n.t('slugs.search', { lng }),
  };

  return [
    route('cv', 'routes/Cv/Cv.tsx', { id: `cv|${lng}` }),
    localized('{slugs.profile.index}', lng, slug.profile, 'routes/Profile/Profile.tsx', [
      index('routes/Profile/redirect.ts', { id: `profile-index-${lng}` }),
      localized('{slugs.profile.front}', lng, slug.front, 'routes/Profile/ProfileFront/ProfileFront.tsx'),
      localized('{slugs.profile.competences}', lng, slug.competences, 'routes/Profile/Competences/Competences.tsx'),
      localized(
        '{slugs.profile.competences}/{slugs.profile.work-history}',
        lng,
        `${slug.competences}/${slug.workHistory}`,
        'routes/Profile/WorkHistory/WorkHistory.tsx',
      ),
      localized(
        '{slugs.profile.competences}/{slugs.profile.education-history}',
        lng,
        `${slug.competences}/${slug.educationHistory}`,
        'routes/Profile/EducationHistory/EducationHistory.tsx',
      ),
      localized(
        '{slugs.profile.competences}/{slugs.profile.free-time-activities}',
        lng,
        `${slug.competences}/${slug.freeTimeActivities}`,
        'routes/Profile/FreeTimeActivities/FreeTimeActivities.tsx',
      ),
      localized(
        '{slugs.profile.competences}/{slugs.profile.something-else}',
        lng,
        `${slug.competences}/${slug.somethingElse}`,
        'routes/Profile/SomethingElse/SomethingElse.tsx',
      ),
      localized('{slugs.profile.interests}', lng, slug.interests, 'routes/Profile/Interests/Interests.tsx'),
      localized('{slugs.profile.favorites}', lng, slug.favorites, 'routes/Profile/Favorites/Favorites.tsx'),
      localized('{slugs.profile.goals}', lng, slug.goals, 'routes/Profile/MyGoals/GoalsLayout.tsx', [
        index('routes/Profile/MyGoals/MyGoals.tsx', { id: `goals-index-${lng}` }),
      ]),
      localized(
        '{slugs.profile.data-import-export}',
        lng,
        slug.dataImportExport,
        'routes/Profile/DataImportExport/DataImportExport.tsx',
      ),
      localized('{slugs.profile.preferences}', lng, slug.preferences, 'routes/Profile/Preferences/Preferences.tsx'),
    ]),
    localized('{slugs.tool.index}', lng, slug.tool, 'routes/Tool/Tool.tsx'),
    localized('{slugs.job-opportunity.index}/:id', lng, `${slug.job}/:id`, 'routes/JobOpportunity/JobOpportunity.tsx'),
    localized(
      '{slugs.education-opportunity.index}/:id',
      lng,
      `${slug.education}/:id`,
      'routes/EducationOpportunity/EducationOpportunity.tsx',
    ),
    localized('{slugs.profile.login}', lng, slug.login, 'routes/LoginPage/LoginPage.tsx'),
    localized('{slugs.search}', lng, slug.search, 'routes/Search/Search.tsx'),
  ];
});

export default [
  route('sitemap.xml', 'routes/sitemap.ts', { id: 'sitemap' }),
  route('sitemaps/:part', 'routes/sitemap.ts', { id: 'sitemap-part' }),
  route('/', 'routes/Root/redirect.ts', { id: 'redirect-to-language' }),
  route('/:lng', 'routes/Root/Root.tsx', { id: 'lng' }, [
    index('routes/Home/Home.tsx'),
    ...localizedRoutes,
    route('*', 'routes/Root/NoMatch.tsx'),
  ]),
] satisfies RouteConfig;
