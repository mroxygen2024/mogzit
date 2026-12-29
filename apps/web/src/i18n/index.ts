import { createContext, useCallback, useContext } from 'react';
import { en, type MessageKey } from './en';

export type Locale = 'en' | 'am' | 'om';
export type { MessageKey };

// Amharic and Afaan Oromo fall back to English until reviewed translations are added (UX-03).
const catalogs: Record<Locale, Partial<Record<MessageKey, string>>> = { en, am: {}, om: {} };

export const LocaleContext = createContext<Locale>('en');

export function useT() {
  const locale = useContext(LocaleContext);
  return useCallback((key: MessageKey) => catalogs[locale][key] ?? en[key], [locale]);
}
