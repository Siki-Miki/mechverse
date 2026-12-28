import { useRef, type ChangeEvent } from "react";
import { Download, RotateCcw, Settings, Trash2, Undo2, Upload } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import LanguageToggle from "../i18n/LanguageToggle";
import { formatBytes } from "../lib/projectsStorage";

export const APP_VERSION = "0.1.0";

export type SettingsPageProps = {
  projectCount: number;
  storageBytes: number;
  importError: string | null;
  hasBackup: boolean;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onClearAll: () => void;
  onResetDemo: () => void;
  onRestoreBackup: () => void;
};

export default function SettingsPage({
  projectCount,
  storageBytes,
  importError,
  hasBackup,
  onExport,
  onImportFile,
  onClearAll,
  onResetDemo,
  onRestoreBackup,
}: SettingsPageProps) {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Allow picking the same file again to trigger another import.
    event.target.value = "";
    if (file) onImportFile(file);
  }

  return (
    <>
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><Settings size={13} /> {t("settings.kicker")}</div>
          <h1>{t("settings.title")}</h1>
          <p className="muted">{t("settings.subtitle")}</p>
        </div>
      </section>

      <div className="settings-stack">
        <section className="settings-card">
          <h2>{t("settings.language.title")}</h2>
          <p>{t("settings.language.description")}</p>
          <div className="settings-row">
            <span>{t("topbar.language")}</span>
            <LanguageToggle />
          </div>
        </section>

        <section className="settings-card">
          <h2>{t("settings.data.title")}</h2>
          <p>{t("settings.data.description")}</p>
          <div className="settings-row">
            <span>{t("settings.data.count", { count: projectCount })}</span>
          </div>
          <div className="settings-actions">
            <button type="button" className="outline-btn" onClick={onExport} disabled={projectCount === 0}>
              <Download size={15} /> {t("settings.data.export")}
            </button>
            <button type="button" className="outline-btn" onClick={() => fileInputRef.current?.click()}>
              <Upload size={15} /> {t("settings.data.import")}
            </button>
            <input ref={fileInputRef} type="file" accept=".json,application/json" hidden onChange={handleFileChange} />
            <button type="button" className="outline-btn" onClick={onClearAll} disabled={projectCount === 0}>
              <Trash2 size={15} /> {t("settings.data.clear")}
            </button>
            <button type="button" className="outline-btn" onClick={onResetDemo}>
              <RotateCcw size={15} /> {t("settings.data.reset")}
            </button>
            {hasBackup && (
              <button type="button" className="outline-btn" onClick={onRestoreBackup}>
                <Undo2 size={15} /> {t("settings.data.restore")}
              </button>
            )}
          </div>
          {importError && <p className="settings-error" role="alert">{importError}</p>}
        </section>

        <section className="settings-card">
          <h2>{t("settings.about.title")}</h2>
          <div className="settings-row">
            <span>{t("settings.about.storageLabel")}</span>
            <strong dir="ltr">{t("settings.about.storageValue")}</strong>
          </div>
          <div className="settings-row">
            <span>{t("settings.about.usageLabel")}</span>
            <strong>{formatBytes(storageBytes)}</strong>
          </div>
          <div className="settings-row">
            <span>{t("settings.about.versionLabel")}</span>
            <strong>{APP_VERSION}</strong>
          </div>
          <p>{t("settings.about.note")}</p>
        </section>
      </div>
    </>
  );
}
