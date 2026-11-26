import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from './languages.ts';
import { BASE_EN, PARTIAL_TRANSLATIONS, TranslationShape } from './translations.ts';

function deepMerge(base: TranslationShape, override?: Partial<Record<keyof TranslationShape, Record<string, string>>>): TranslationShape {
  if (!override) return base;
  const out = structuredClone(base);
  for (const section of Object.keys(override) as Array<keyof TranslationShape>) {
    if (override[section] && out[section]) {
      Object.assign(out[section], override[section]);
    }
  }
  return out;
}

const resources: Record<string, { translation: TranslationShape }> = {};
for (const lang of SUPPORTED_LANGUAGES) {
  const baseOverride = PARTIAL_TRANSLATIONS[lang.fallback];
  const exactOverride = PARTIAL_TRANSLATIONS[lang.code];
  const mergedBase = deepMerge(BASE_EN, baseOverride);
  resources[lang.code] = {
    translation: deepMerge(mergedBase, exactOverride),
  };
}

const initialLang =
  typeof window !== 'undefined' && window.localStorage.getItem('porster_lang')
    ? window.localStorage.getItem('porster_lang')!
    : 'en_us';

const safeInitial = resources[initialLang] ? initialLang : 'en_us';

export function applyLanguageDirection(code: string) {
  if (typeof document === 'undefined') return;
  const meta = getLanguageMeta(code);
  document.documentElement.lang = code.replace('_', '-');
  document.documentElement.dir = meta.rtl ? 'rtl' : 'ltr';
}

applyLanguageDirection(safeInitial);

i18n.use(initReactI18next).init({
  resources,
  lng: safeInitial,
  fallbackLng: 'en_us',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
