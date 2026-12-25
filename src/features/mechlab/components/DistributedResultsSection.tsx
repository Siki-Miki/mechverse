import type { CSSProperties } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import type { ResolvedDistributedLoad } from "../engine/distributedLoads";
import { formatAngle, formatForceAuto, formatNumber, formatSigned } from "../lib/format";
import { distributedKindLabel } from "../lib/mechlabI18n";
import { distributedColorAt } from "../lib/palette";
import { IsolatedText, Ltr } from "./Ltr";

interface DistributedResultsSectionProps {
  loads: readonly ResolvedDistributedLoad[];
}

/**
 * Per-load equivalent resultant breakdown: magnitude W, centroid x̄,
 * direction and the force/moment components that enter the global analysis.
 */
export function DistributedResultsSection({ loads }: DistributedResultsSectionProps) {
  const { t } = useI18n();
  if (loads.length === 0) return null;

  return (
    <div className="ml-dl-results">
      <div className="ml-subhead">
        <span>{t("mechlab.distributedResults.title")}</span>
        <span className="ml-table-hint">
          <IsolatedText text={t("mechlab.distributedResults.siHint")} />
        </span>
      </div>

      <ul className="ml-dl-result-list">
        {loads.map((load, index) => {
          const label = `D${index + 1}`;
          const w1Text = formatNumber(load.w1, 2);
          const w2Text = formatNumber(load.w2, 2);
          const intensityText =
            load.kind === "uniform"
              ? `${w1Text} ${load.unit}`
              : `${w1Text} → ${w2Text} ${load.unit}`;

          return (
            <li
              key={load.id}
              className="ml-dl-result-card"
              style={{ "--dl-color": distributedColorAt(index) } as CSSProperties}
            >
              <div className="ml-dl-result-head">
                <span className="ml-dl-result-label">
                  <i aria-hidden="true" />
                  <Ltr>{label}</Ltr>
                </span>
                <span className="ml-dl-result-kind">{distributedKindLabel(load.kind, t)}</span>
                <span className="ml-dl-result-segment">
                  <Ltr>
                    {formatNumber(load.x1, 2)} → {formatNumber(load.x2, 2)} m
                  </Ltr>
                </span>
              </div>

              <dl className="ml-dl-result-grid">
                <div className="is-wide">
                  <dt>
                    <IsolatedText text={t("mechlab.distributedResults.intensity")} />
                  </dt>
                  <dd dir="ltr">{intensityText}</dd>
                </div>
                <div>
                  <dt>
                    <IsolatedText text={t("mechlab.distributedResults.resultant")} />
                  </dt>
                  <dd dir="ltr">{formatForceAuto(load.magnitudeN)}</dd>
                </div>
                <div>
                  <dt>
                    <IsolatedText text={t("mechlab.distributedResults.centroid")} />
                  </dt>
                  <dd dir="ltr">{formatNumber(load.centroidX, 3)} m</dd>
                </div>
                <div className="is-wide">
                  <dt>
                    <IsolatedText text={t("mechlab.distributedResults.direction")} />
                  </dt>
                  <dd dir="ltr">{formatAngle(load.directionDeg, 1)}</dd>
                </div>
                <div>
                  <dt>
                    <IsolatedText text={t("mechlab.distributedResults.componentFx")} />
                  </dt>
                  <dd dir="ltr">{formatSigned(load.fx, 2)} N</dd>
                </div>
                <div>
                  <dt>
                    <IsolatedText text={t("mechlab.distributedResults.componentFy")} />
                  </dt>
                  <dd dir="ltr">{formatSigned(load.fy, 2)} N</dd>
                </div>
                <div className="is-wide">
                  <dt>
                    <IsolatedText text={t("mechlab.distributedResults.moment")} />
                  </dt>
                  <dd dir="ltr">{formatSigned(load.momentZ, 2)} N·m</dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
