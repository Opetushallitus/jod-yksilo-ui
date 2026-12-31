import { expect, test } from './fixtures';

const LAITETYONTEKIJA = 'a0000000-0000-4000-8000-000000000001';

const homeHeadings = {
  fi: 'Oma Osaamispolku',
  sv: 'Min kompetensstig',
  en: 'My Competency Path',
};

const loginPaths = {
  fi: '/yksilo/fi/kirjaudu-sisaan',
  sv: '/yksilo/sv/logga-in',
  en: '/yksilo/en/log-in',
};

const expectSharedCache = (headers: Record<string, string>) => {
  expect(headers['cache-control']).toContain('public');
  expect(headers['cache-control']).toContain('s-maxage');
};

const mainHeading = (html: string) => /<main[^>]*id="jod-main"[^>]*>[\s\S]*?<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1];

const mainContent = (html: string) => /<main[^>]*id="jod-main"[^>]*>([\s\S]*?)<\/main>/.exec(html)?.[1] ?? '';

const paths = [
  ...Object.keys(homeHeadings).map((lang) => ({ lang, path: `/yksilo/${lang}` })),
  ...Object.entries(loginPaths).map(([lang, path]) => ({ lang, path })),
];

for (const { lang, path } of paths) {
  test(`${path} is server-rendered with its content`, async ({ request }) => {
    const response = await request.get(path);
    const html = await response.text();

    expect(response.status()).toBe(200);
    expectSharedCache(response.headers());
    expect(html).toContain(`<html lang="${lang}"`);
    expect(html.match(/<title>[^<]+<\/title>/g)).toHaveLength(1);
    expect(mainHeading(html), 'h1 inside main#jod-main').toBeTruthy();
    if (path === `/yksilo/${lang}`) {
      expect(mainHeading(html)).toContain(homeHeadings[lang as keyof typeof homeHeadings]);
    }
  });
}

test.describe('anonymous server HTML of pages that load their data in the browser', () => {
  const shells = ['/yksilo/fi/osaamisprofiili/etusivu', '/yksilo/fi/tyokalu', '/yksilo/fi/cv?token=secret'];

  for (const path of shells) {
    test(`${path} has the header, the footer and an empty main`, async ({ request }) => {
      const response = await request.get(path);
      const html = await response.text();

      expect(response.status()).toBe(200);
      expect(html).toContain('data-testid="app-header"');
      expect(html).toContain('<footer');
      expect(
        mainContent(html)
          .replace(/<[^>]*>/g, '')
          .trim(),
      ).toBe('');
      expect(html).not.toContain('secret');
    });
  }
});

test.describe('opportunity pages', () => {
  const VARTIJAN_KOULUTUS = 'b0000000-0000-4000-8000-000000000001';
  const UNAVAILABLE = 'b0000000-0000-4000-8000-000000000003';
  const pages = [
    {
      lang: 'fi',
      path: `/yksilo/fi/tyomahdollisuus/${LAITETYONTEKIJA}`,
      heading: 'Laitetyöntekijä',
      kuvaus: 'Laitetyöntekijä on työmahdollisuus testejä varten.',
    },
    {
      lang: 'sv',
      path: `/yksilo/sv/arbetsmojlighet/${LAITETYONTEKIJA}`,
      heading: 'Laitetyöntekijä (sv)',
      kuvaus: 'Laitetyöntekijä on työmahdollisuus testejä varten. (sv)',
    },
    {
      lang: 'fi',
      path: `/yksilo/fi/koulutusmahdollisuus/${VARTIJAN_KOULUTUS}`,
      heading: 'Vartijan koulutus',
      kuvaus: 'Vartijan koulutus on koulutusmahdollisuus testejä varten.',
    },
    {
      lang: 'sv',
      path: `/yksilo/sv/utbildningsmojlighet/${VARTIJAN_KOULUTUS}`,
      heading: 'Vartijan koulutus (sv)',
      kuvaus: 'Vartijan koulutus on koulutusmahdollisuus testejä varten. (sv)',
    },
  ];

  for (const { lang, path, heading, kuvaus } of pages) {
    test(`${path} is server-rendered in ${lang} and hydrates without errors`, async ({ page, request }) => {
      const html = await (await request.get(path)).text();

      expect(html).toContain(`<html lang="${lang}"`);
      expect(mainHeading(html)).toContain(heading);
      expect(mainContent(html)).toContain(kuvaus);

      await page.goto(path);
      await expect(page.getByTestId('cookie-consent-modal').getByTestId('title')).toBeVisible();
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toContainText(heading);
    });
  }

  test('an unknown id is a 404 without content', async ({ request }) => {
    const response = await request.get('/yksilo/fi/tyomahdollisuus/a0000000-0000-4000-8000-0000000000ff');

    expect(response.status()).toBe(404);
    expect(
      mainContent(await response.text())
        .replace(/<[^>]*>/g, '')
        .trim(),
    ).toBe('');
  });

  test('an opportunity that the server cannot load is a 503 without shared caching, and the browser shows it', async ({
    page,
    request,
  }) => {
    const path = `/yksilo/fi/koulutusmahdollisuus/${UNAVAILABLE}`;
    const response = await request.get(path);

    expect(response.status()).toBe(503);
    expect(response.headers()['cache-control'] ?? '').not.toContain('s-maxage');
    expect(
      mainContent(await response.text())
        .replace(/<[^>]*>/g, '')
        .trim(),
    ).toBe('');

    await page.goto(path);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toContainText(
      'Eläintenhoidon ammattitutkinto',
    );
  });
});

test.describe('requests that are not pages', () => {
  test('an unknown path is a 404 page inside main', async ({ request }) => {
    const response = await request.get('/yksilo/fi/ei-olemassa');
    const html = await response.text();

    expect(response.status()).toBe(404);
    expectSharedCache(response.headers());
    expect(html).toContain('data-testid="no-match"');
    expect(mainHeading(html), 'h1 inside main#jod-main').toBeTruthy();
  });

  test('the sitemap is an index of parts that list the pages with their language versions', async ({ request }) => {
    const index = await request.get('/yksilo/sitemap.xml');
    const part = await request.get('/yksilo/sitemaps/1.xml');
    const partXml = await part.text();

    expect(index.status()).toBe(200);
    expect(await index.text()).toMatch(/<loc>[^<]*\/yksilo\/sitemaps\/1\.xml<\/loc>/);
    expect(part.status()).toBe(200);
    expectSharedCache(part.headers());
    expect(partXml).toContain(`/yksilo/sv/arbetsmojlighet/${LAITETYONTEKIJA}</loc>`);
    expect(partXml).toContain('hreflang="x-default"');
    expect((await request.get('/yksilo/sitemaps/2.xml')).status()).toBe(404);
  });

  test('an unsupported language redirects to /yksilo/fi', async ({ request }) => {
    const response = await request.get('/yksilo/xx', { maxRedirects: 0 });

    expect(response.status()).toBe(302);
    expect(response.headers().location).toBe('/yksilo/fi');
    expect(response.headers()['cache-control'] ?? '').not.toContain('s-maxage');
  });
});

test('concurrent requests in different languages do not leak into each other', async ({ request }) => {
  const pages = [
    { path: '/yksilo/fi', lang: 'fi' },
    { path: loginPaths.sv, lang: 'sv' },
    { path: '/yksilo/en', lang: 'en' },
    { path: loginPaths.fi, lang: 'fi' },
    { path: '/yksilo/sv', lang: 'sv' },
    { path: loginPaths.en, lang: 'en' },
  ];
  const requests = Array.from({ length: 30 }, (_, i) => pages[i % pages.length]);

  const responses = await Promise.all(
    requests.map(async ({ path, lang }) => ({ path, lang, html: await (await request.get(path)).text() })),
  );

  for (const { path, lang, html } of responses) {
    const other = (l: string) => l !== lang;
    expect(html).toContain(`<html lang="${lang}"`);
    expect(mainHeading(html), 'h1 inside main#jod-main').toBeTruthy();
    for (const l of Object.keys(homeHeadings).filter(other)) {
      expect(mainContent(html), path).not.toContain(homeHeadings[l as keyof typeof homeHeadings]);
    }
  }
});

test('client navigation does not request route data from the server', async ({ page, open, isMobile }) => {
  const dataRequests: string[] = [];
  page.on('request', (request) => {
    if (/\/__manifest|\.data(\?|$)/.test(request.url())) {
      dataRequests.push(request.url());
    }
  });

  await open();
  await page.getByRole('main').getByRole('link', { name: 'Löydä mahdollisuuksia' }).click();
  await expect(page).toHaveURL(/\/yksilo\/fi\/tyokalu$/);
  if (isMobile) {
    await page.getByRole('main').getByRole('tab', { name: 'Sitten löydä mahdollisuutesi' }).click();
  }
  await page.getByRole('main').getByRole('link', { name: 'Laitetyöntekijä' }).click();
  await expect(page).toHaveURL(new RegExp(`/yksilo/fi/tyomahdollisuus/${LAITETYONTEKIJA}$`));
  await page.locator('header a[href="/yksilo/fi"]').first().click();
  await expect(page).toHaveURL(/\/yksilo\/fi$/);
  await page.getByRole('main').getByRole('link', { name: 'Luo oma osaamisprofiili' }).click();
  await expect(page).toHaveURL(/\/yksilo\/fi\/kirjaudu-sisaan$/);

  expect(dataRequests).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const [lang, heading] of Object.entries(homeHeadings)) {
    test(`${lang} home shows its heading`, async ({ page }) => {
      await page.goto(`/yksilo/${lang}`);

      await expect(page.getByRole('main').getByRole('heading', { level: 1, name: heading })).toBeVisible();
    });
  }
});

test.describe('server HTML in other languages hydrates without errors', () => {
  for (const { lang, path } of [
    { lang: 'sv', path: '/yksilo/sv' },
    { lang: 'en', path: '/yksilo/en' },
    { lang: 'sv', path: loginPaths.sv },
    { lang: 'sv', path: '/yksilo/sv/kompetensprofil/startsida' },
  ]) {
    test(path, async ({ page }) => {
      await page.goto(path);

      await expect(page.getByTestId('cookie-consent-modal').getByTestId('title')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      if (path.endsWith('/startsida')) {
        await expect(page.getByTestId('app-header')).toBeVisible();
      } else {
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      }
    });
  }
});

test('signed-in user sees the profile data on a profile page that the server rendered empty', async ({
  page,
  open,
  backend,
}) => {
  backend.signIn();
  await open('osaamisprofiili/etusivu');

  await expect(
    page.getByRole('main').getByRole('heading', { level: 1, name: 'Hei Testi - tervetuloa osaamisprofiiliisi' }),
  ).toBeVisible();
});

test('switching the language keeps the query string', async ({ page, open }) => {
  await open('?utm_source=x');

  await page.getByTestId('language-button-trigger').click();
  await page.getByRole('link', { name: 'På svenska' }).click();

  await expect(page).toHaveURL(/\/yksilo\/sv\?utm_source=x$/);
});
