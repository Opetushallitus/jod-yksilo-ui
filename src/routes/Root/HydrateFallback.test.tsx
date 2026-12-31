import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { focusMainHeading } from '@/utils/focusMainHeading';

import { HydrateFallback } from './HydrateFallback';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const App = ({ hydrated }: { hydrated: boolean }) => (
  <>
    <a href="#jod-main">Skip</a>
    {hydrated ? (
      <main id="jod-main">
        <h1>Page</h1>
      </main>
    ) : (
      <HydrateFallback />
    )}
  </>
);

it('moves the focus to the heading of the page that replaces the fallback, not to the skip link', () => {
  const { rerender } = render(<App hydrated={false} />);
  focusMainHeading();
  expect(document.body).toHaveFocus();

  rerender(<App hydrated />);

  expect(screen.getByRole('heading', { name: 'Page' })).toHaveFocus();
});
