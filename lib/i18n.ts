import en from "../locales/en.json";
import ar from "../locales/ar.json";
import { defaultLocale, type Dictionary, type Locale } from "./i18n-core";

export * from "./i18n-core";

/** `ar.json` has exactly the same shape as `en.json`. `pnpm check:locales` enforces it. */
export const dictionaries: Record<Locale, Dictionary> = { en, ar: ar as unknown as Dictionary };
export const getDictionary = (locale: Locale): Dictionary => dictionaries[locale] ?? dictionaries[defaultLocale];
