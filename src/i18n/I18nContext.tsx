import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import ar from "./ar.json";
import en from "./en.json";

export type Language = "en" | "ar";
export type Direction = "ltr" | "rtl";
export type TranslationDictionary = typeof en;
export type TranslationVars = Record<string, string | number>;

type DotPaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${DotPaths<T[K]>}`;
}[keyof T & string];

/** Every leaf key in en.json, written as a dot-separated path. */
export type TranslationKey = DotPaths<TranslationDictionary>;
export type Translate = (key: TranslationKey, vars?: TranslationVars) => string;

export const DEFAULT_LANGUAGE: Language = "en";
export const LANGUAGE_STORAGE_KEY = "mechverse.language";
export const LANGUAGE_DIRECTIONS: Record<Language, Direction> = {
  en: "ltr",
  ar: "rtl",
};

// Typing this map as Record<Language, TranslationDictionary> makes a missing or
// mistyped Arabic key a compile-time error.
const dictionaries: Record<Language, TranslationDictionary> = { en, ar };

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "ar";
}

function readStoredLanguage(): Language {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(stored) ? stored : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

function applyDocumentLanguage(language: Language) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.lang = language;
  root.dir = LANGUAGE_DIRECTIONS[language];
}

function lookup(dictionary: TranslationDictionary, key: string): string | undefined {
  let node: unknown = dictionary;
  for (const segment of key.split(".")) {
    if (node === null || typeof node !== "object" || !(segment in node)) return undefined;
    node = (node as Record<string, unknown>)[segment];
  }
  return typeof node === "string" ? node : undefined;
}

/** Resolve a dot-path key, falling back to English and finally the key itself. */
export function translate(language: Language, key: TranslationKey, vars?: TranslationVars): string {
  const template = lookup(dictionaries[language], key) ?? lookup(en, key) ?? key;
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : `{{${name}}}`,
  );
}

/** Picks a singular key only for exactly one item; every other count uses the plural key. */
export function selectCountKey<T extends string>(count: number, one: T, other: T): T {
  return count === 1 ? one : other;
}

export interface I18nContextValue {
  language: Language;
  direction: Direction;
  isRtl: boolean;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: Translate;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(readStoredLanguage);

  // Keep <html lang dir> in sync before paint so RTL layouts never flash LTR.
  useLayoutEffect(() => {
    applyDocumentLanguage(language);
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Storage may be blocked (private browsing, quota); the session choice still applies.
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "en" ? "ar" : "en");
  }, [language, setLanguage]);

  const t = useCallback<Translate>(
    (key, vars) => translate(language, key, vars),
    [language],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      direction: LANGUAGE_DIRECTIONS[language],
      isRtl: LANGUAGE_DIRECTIONS[language] === "rtl",
      setLanguage,
      toggleLanguage,
      t,
    }),
    [language, setLanguage, toggleLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider.");
  }
  return context;
}
