import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePercentageFormatter } from './index';

const i18n: { language: string; resolvedLanguage?: string } = { language: 'fi' };

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n }),
}));

describe('usePercentageFormatter', () => {
  beforeEach(() => {
    i18n.language = 'fi';
    i18n.resolvedLanguage = undefined;
  });

  it.each([
    ['fi', '90,9\u00a0%', '100,0\u00a0%'],
    ['sv', '90,9\u00a0%', '100,0\u00a0%'],
    ['en', '90.9%', '100.0%'],
  ])('formats percentages with one decimal in %s', (language, expectedFraction, expectedWhole) => {
    i18n.language = language;
    const { result } = renderHook(() => usePercentageFormatter());

    expect(result.current(90.909)).toBe(expectedFraction);
    expect(result.current(100)).toBe(expectedWhole);
  });

  it.each([
    ['fi', '50\u00a0%'],
    ['en', '50%'],
  ])('formats whole percentages when fractionDigits is 0 in %s', (language, expected) => {
    i18n.language = language;
    const { result } = renderHook(() => usePercentageFormatter(0));

    expect(result.current(49.6)).toBe(expected);
  });

  it('prefers resolvedLanguage over language', () => {
    i18n.language = 'en-US';
    i18n.resolvedLanguage = 'fi';
    const { result } = renderHook(() => usePercentageFormatter());

    expect(result.current(12.5)).toBe('12,5\u00a0%');
  });
});
