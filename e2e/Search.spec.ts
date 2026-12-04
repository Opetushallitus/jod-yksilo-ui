import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

const results = (page: Page) =>
  page
    .getByRole('main')
    .getByRole('list')
    .first()
    .getByRole('link')
    .filter({ has: page.getByRole('heading', { level: 3 }) });

/** The search filters are in a sidebar, or behind a button on narrow screens. */
const toggleFilter = async (page: Page, isMobile: boolean, name: string) => {
  if (isMobile) {
    await page.getByRole('main').getByRole('button', { name: 'Suodattimet' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('checkbox', { name: new RegExp(`^${name}`) }).click();
    await dialog.getByRole('button').last().click();
    await expect(dialog).toBeHidden();
  } else {
    await page
      .getByRole('complementary')
      .getByRole('checkbox', { name: new RegExp(`^${name}`) })
      .click();
  }
};

test('user searches opportunities from the header', async ({ page, open, isMobile }) => {
  await open();
  const header = page.getByTestId('app-header');
  if (isMobile) {
    await header.getByRole('button', { name: 'Hae' }).click();
  }

  await header.getByRole('searchbox', { name: 'Hae mahdollisuuksia' }).fill('tutkinto');
  await header.getByRole('button', { name: 'Hae' }).click();

  await expect(page).toHaveURL('/yksilo/fi/haku?q=tutkinto');
  await expect(page.getByRole('main').getByRole('heading', { level: 1, name: 'Hae mahdollisuuksia' })).toBeVisible();
  await expect(results(page)).toHaveText(['Liiketalouden perustutkinto', 'Eläintenhoidon ammattitutkinto']);
});

test('user filters the search results by type', async ({ page, open, isMobile, backend }) => {
  // Return all four types for a valid search term to exercise every filter.
  await page.route('**/api/mahdollisuudet/haku?*', (route) =>
    route.fulfill({
      json: [...backend.tyomahdollisuudet, ...backend.koulutusmahdollisuudet].map((item) => ({
        id: item.dto.id,
        tyyppi: item.meta.tyyppi,
        aineisto: item.meta.aineisto,
        koulutusTyyppi: item.meta.koulutusmahdollisuusTyyppi,
      })),
    }),
  );
  await open('haku?q=testi');
  await expect(results(page)).toHaveCount(6);

  for (const [filter, expected] of [
    ['Ammatti', ['Huvipuistonjohtaja', 'Eläintenhoitaja']],
    ['Muu työmahdollisuus', ['Laitetyöntekijä']],
    ['Tutkinto', ['Liiketalouden perustutkinto', 'Eläintenhoidon ammattitutkinto']],
    ['Muu koulutusmahdollisuus', ['Vartijan koulutus']],
  ] as const) {
    await toggleFilter(page, isMobile, filter);
    await expect(results(page)).toHaveText([...expected]);
    await toggleFilter(page, isMobile, filter);
    await expect(results(page)).toHaveCount(6);
  }
});

test('user opens an opportunity from the search results', async ({ page, open }) => {
  await open('haku?q=vartija');

  await results(page).first().click();

  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Vartijan koulutus');
});

test('a search without results says so', async ({ page, open }) => {
  await open('haku?q=astronautti');

  await expect(page.getByRole('main').getByRole('status')).toContainText('0');
  await expect(results(page)).toHaveCount(0);
});

for (const { query, method } of [
  { query: 'ab', method: 'button' },
  { query: '  ab  ', method: 'enter' },
  { query: '', method: 'button' },
  { query: '   ', method: 'enter' },
]) {
  test(`short header query opens the search page without searching: ${JSON.stringify(query)} via ${method}`, async ({
    page,
    open,
    isMobile,
  }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (/\/api\/(mahdollisuudet\/haku|tyomahdollisuudet|koulutusmahdollisuudet)(?:[?/]|$)/.test(request.url()))
        requests.push(request.url());
    });
    await open();
    const header = page.getByTestId('app-header');
    if (isMobile) await header.getByRole('button', { name: 'Hae', exact: true }).click();
    const input = header.getByRole('searchbox', { name: 'Hae mahdollisuuksia' });
    await input.fill(query);
    if (method === 'enter') await input.press('Enter');
    else await header.getByRole('button', { name: 'Hae', exact: true }).click();
    await expect(page).toHaveURL(`/yksilo/fi/haku?q=${query.trim()}`);
    const main = page.getByRole('main');
    await expect(main.getByRole('alert')).toHaveText('Hakusanassa on oltava vähintään 3 merkkiä');
    const searchInput = main.getByRole('textbox', { name: 'Kirjoita hakusana' });
    await expect(searchInput).toHaveValue(query.trim());
    await expect(page.getByTestId('search-results')).toBeHidden();
    expect(requests).toEqual([]);

    await searchInput.fill('vartija');
    await expect(main.getByRole('alert')).toBeHidden();
    await searchInput.press('Enter');
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toHaveText(['Vartijan koulutus']);
  });
}

for (const path of ['haku', 'haku?q=', 'haku?q=ja']) {
  test(`invalid direct search clears previous results without API requests: ${path}`, async ({ page, open }) => {
    await open('haku?q=vartija');
    await expect(results(page)).toHaveCount(1);
    const requests: string[] = [];
    page.on('request', (request) => {
      if (/\/api\/(mahdollisuudet\/haku|tyomahdollisuudet|koulutusmahdollisuudet)(?:[?/]|$)/.test(request.url()))
        requests.push(request.url());
    });
    await open(path);
    await expect(page.getByRole('main').getByRole('heading', { level: 1, name: 'Hae mahdollisuuksia' })).toBeVisible();
    if (path.includes('?'))
      await expect(page.getByRole('main').getByRole('alert')).toHaveText('Hakusanassa on oltava vähintään 3 merkkiä');
    else await expect(page.getByRole('main').getByRole('alert')).toBeHidden();
    await expect(page.getByTestId('search-results')).toBeHidden();
    expect(requests).toEqual([]);
  });
}
