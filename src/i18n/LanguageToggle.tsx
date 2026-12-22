import { useI18n, type Language } from "./I18nContext";

const OPTIONS: ReadonlyArray<{
  value: Language;
  label: string;
  titleKey: "topbar.english" | "topbar.arabic";
}> = [
  { value: "en", label: "EN", titleKey: "topbar.english" },
  { value: "ar", label: "AR", titleKey: "topbar.arabic" },
];

/** Compact EN / AR segmented toggle for the top bar. */
export default function LanguageToggle() {
  const { language, setLanguage, t } = useI18n();

  return (
    <div className="lang-toggle" role="group" aria-label={t("topbar.language")} dir="ltr">
      {OPTIONS.map((option) => {
        const active = language === option.value;
        return (
          <button
            key={option.value}
            type="button"
            className={`lang-option ${active ? "is-active" : ""}`}
            aria-pressed={active}
            title={t(option.titleKey)}
            lang={option.value}
            onClick={() => setLanguage(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
