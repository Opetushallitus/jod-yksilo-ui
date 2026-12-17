import { readFileSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { type Connect, defineConfig, searchForWorkspaceRoot } from 'vite';
import { imagetools, type Picture as ImagetoolsPicture } from 'vite-imagetools';
import { configDefaults } from 'vitest/config';

import type { PictureData } from '@jod/design-system';

// Build-time image optimization presets, used as `import hero from './hero.jpg?preset=hero'`.
// Query parameters override the preset, e.g. `?preset=hero&w=720;1440`.
const imagePresets: Record<string, Record<string, string>> = {
  // Full-width hero, always rendered at 1440px, so only the format varies.
  hero: { format: 'avif;webp;jpg', as: 'picture' },
  // CSS backgrounds: a single width, converted to `image-set()` with `pictureToImageSet`.
  bg: { format: 'avif;webp;jpg', w: '1440', as: 'picture' },
};

// Real path of @jod/design-system, or undefined if it is not installed yet. When the package
// is `npm link`ed this points at the checkout, outside node_modules.
const designSystemPath = (() => {
  try {
    return realpathSync(fileURLToPath(new URL('./node_modules/@jod/design-system', import.meta.url)));
  } catch {
    return undefined;
  }
})();
const isDesignSystemLinked = !!designSystemPath && !designSystemPath.split(sep).includes('node_modules');
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
// Matches the linked checkout and everything under it, including its own node_modules.
const linkedDesignSystemPattern = isDesignSystemLinked
  ? new RegExp(`^${escapeRegExp((designSystemPath + sep).split(sep).join('/'))}`)
  : undefined;

const serveFeaturesJson: Connect.NextHandleFunction = (_, res) => {
  const featuresPath = join(process.cwd(), 'config', 'features.json');
  res.setHeader('Content-Type', 'application/json');
  res.end(readFileSync(featuresPath, 'utf-8'));
};

// The target API base URL
const target = process.env.API_BASE_URL ?? 'http://localhost:9080';

// https://vitejs.dev/config/
export default defineConfig(({ command }) => ({
  base: '/yksilo/',
  plugins: [
    // The React Router plugin must not run under Vitest.
    !process.env.VITEST && reactRouter(),
    tailwindcss(),
    imagetools({
      defaultDirectives: (url) => new URLSearchParams(imagePresets[url.searchParams.get('preset') ?? ''] ?? {}),
      // Emit `as=picture` in the shape of the design system's `PictureData`,
      // so imports can be passed straight to `<Picture picture={...} />`.
      extendOutputFormats: (builtins) => ({
        ...builtins,
        picture: (args) => async (metadatas) => {
          const { sources, img } = (await builtins.picture(args)(metadatas)) as ImagetoolsPicture;
          return {
            sources: Object.entries(sources).map(([format, srcSet]) => ({ srcSet, type: `image/${format}` })),
            img,
          } satisfies PictureData;
        },
      }),
    }),
    !process.env.VITEST && {
      name: 'default-site-url',
      configureServer(server) {
        // The server-rendered pages then reach the API and features.json through this dev server.
        const origin = `http://localhost:${server.config.server.port}`;
        process.env.SITE_URL ??= origin;
        process.env.API_URL ??= origin;
      },
    },
    {
      name: 'serve-features-json',
      configureServer(server) {
        server.middlewares.use('/yksilo/config/features.json', serveFeaturesJson);
      },
      configurePreviewServer(server) {
        server.middlewares.use('/yksilo/config/features.json', serveFeaturesJson);
      },
    },
    {
      name: 'serve-notifications-json',
      configureServer(server) {
        server.middlewares.use('/yksilo/config/notifications.json', (_, res) => {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify([
              // {
              //   id: 'test-notification',
              //   title: { fi: 'Testi-ilmoitus', sv: 'Testnotis', en: 'Test notification' },
              //   description: {
              //     fi: 'Tämä on testi-ilmoitus.',
              //     sv: 'Detta är en testnotis.',
              //     en: 'This is a test notification.',
              //   },
              //   variant: 'success' as const,
              //   link: {
              //     label: { fi: 'Lue lisää', sv: 'Läs mer', en: 'Read more' },
              //     url: {
              //       fi: 'http://localhost:8080/yksilo/fi',
              //       sv: 'http://localhost:8080/yksilo/sv',
              //       en: 'http://localhost:8080/yksilo/en',
              //     },
              //   },
              // },
            ]),
          );
        });
      },
    },
  ],
  environments: {
    // The Lambda bundle inlines every dependency because the zip has no `node_modules`; the dev server needs them external.
    ...(command === 'build' && {
      ssr: {
        build: { rolldownOptions: { input: 'server/lambda.ts' } },
        resolve: { noExternal: true },
      },
    }),
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                // React must sit in its own chunk: it changes rarely and everything depends on it.
                {
                  name: 'react-vendor',
                  test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                  priority: 40,
                },
                // The shared UI machinery pulled in by the design system.
                {
                  name: 'ui-vendor',
                  test: /[\\/]node_modules[\\/](@headlessui|@ark-ui|@floating-ui|@zag-js|@react-aria|@tanstack|@internationalized|motion|framer-motion|focus-trap|focus-trap-react|tabbable)[\\/]/,
                  priority: 30,
                },
                // The design system itself. Matches both the installed package and a
                // `npm link`ed checkout, whose module ids are real paths.
                {
                  name: 'design-system',
                  test: /(?:[\\/]node_modules[\\/]@jod[\\/]design-system[\\/]|[\\/]jod-design-system[\\/]dist[\\/])/,
                  priority: 20,
                },
                {
                  name: 'vendor',
                  test: /[\\/]node_modules[\\/]/,
                  priority: 10,
                  minSize: 20_000,
                },
              ],
            },
          },
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    exclude: [...configDefaults.exclude, 'e2e'],
    setupFiles: ['./vitest.setup.ts', './src/i18n/config.ts'],
    server: {
      deps: {
        // Vitest loads node_modules deps with Node, which ignores resolve.dedupe. A linked design
        // system would then pull a second React from the checkout's own node_modules and every
        // hook call would throw. Running the checkout through Vite makes dedupe apply to it too.
        inline: linkedDesignSystemPattern ? [linkedDesignSystemPattern] : [],
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['lcov'],
    },
  },
  resolve: {
    // Keeps a `npm link`ed @jod/design-system working: without this it loads a
    // second React from the linked checkout's own node_modules and every hook
    // call throws. For Vitest, see test.server.deps.inline above.
    dedupe: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'motion',
      '@headlessui/react',
      '@ark-ui/react',
      '@floating-ui/react',
      '@internationalized/date',
      'cva',
      'tailwind-merge',
      'focus-trap-react',
      // CommonJS, so its require('react') is resolved by Node from wherever this copy lives.
      'use-sync-external-store',
    ],
    alias: [
      {
        find: '@',
        replacement: fileURLToPath(new URL('./src', import.meta.url)),
      },
    ],
  },
  server: {
    port: 8080,
    fs: {
      allow: [searchForWorkspaceRoot(process.cwd()), '../jod-assets'],
    },
    proxy: {
      '/koodisto-service/rest/json': {
        target: 'https://virkailija.opintopolku.fi',
        changeOrigin: true,
      },
      '/konfo-backend/external/koulutus/': {
        target: 'https://testiopintopolku.fi',
        changeOrigin: true,
      },
      '/yksilo/api': {
        target,
        xfwd: true,
      },
      '/yksilo/oauth2': {
        target,
        xfwd: true,
      },
      '/yksilo/login': {
        target,
        xfwd: true,
      },
      '/yksilo/saml2': {
        target,
        xfwd: true,
      },
      '/yksilo/logout': {
        target,
        xfwd: true,
      },
      '/yksilo/openapi': {
        target,
        xfwd: true,
      },
      '/api/integraatiot/koski/koulutukset': {
        target,
        xfwd: true,
      },
      '/urataidot': {
        target: 'http://localhost:5173',
        xfwd: true,
      },
      '/api': {
        target: 'https://jodkehitys.fi',
        changeOrigin: true,
        xfwd: true,
      },
      '/': {
        target: 'http://localhost:5173', // Landing page UI
        xfwd: true,
        bypass: (req) => {
          if (req.url && req.url.startsWith('/yksilo')) {
            return req.url;
          }
        },
      },
    },
  },
}));
