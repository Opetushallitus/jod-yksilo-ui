import React from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Returns a function that formats a percentage given on a 0-100 scale with `fractionDigits` decimals
 * (one by default), using the current language's conventions (e.g. "90,9 %" in Finnish, "90.9%" in English).
 */
export const usePercentageFormatter = (fractionDigits = 1) => {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;

  return React.useMemo(() => {
    const formatter = new Intl.NumberFormat(language, {
      style: 'percent',
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    return (value: number) => formatter.format(value / 100);
  }, [language, fractionDigits]);
};
