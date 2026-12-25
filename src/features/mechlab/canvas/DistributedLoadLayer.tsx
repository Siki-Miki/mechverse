import type { CSSProperties } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import type { ResolvedDistributedLoad } from "../engine/distributedLoads";
import { distributedKindLabel } from "../lib/mechlabI18n";
import { distributedColorAt } from "../lib/palette";
import { renderIsolationMarkers } from "../components/Ltr";
import { distributedLoadGeometry } from "./distributedLoadGeometry";
import type { CanvasView } from "./canvasMath";

interface DistributedLoadLayerProps {
  loads: readonly ResolvedDistributedLoad[];
  selectedId: string | null;
  view: CanvasView;
  onSelect?: (id: string) => void;
}

/**
 * Draws distributed loads as a shaded envelope above the x-axis with arrows
 * pointing along the load direction. Visible labels are numeric/Latin only so
 * they stay legible in both LTR and RTL layouts.
 */
export function DistributedLoadLayer({
  loads,
  selectedId,
  view,
  onSelect,
}: DistributedLoadLayerProps) {
  const { t } = useI18n();
  const ordered = loads
    .map((load, index) => ({ load, index }))
    .sort(
      (a, b) =>
        Number(a.load.id === selectedId) - Number(b.load.id === selectedId),
    );

  return (
    <g className="ml-dl-layer">
      {ordered.map(({ load, index }) => {
        const label = `D${index + 1}`;
        const color = distributedColorAt(index);
        const selected = load.id === selectedId;
        const geometry = distributedLoadGeometry(load, view);
        const title = renderIsolationMarkers(
          t("mechlab.canvas.distributedTip", {
            label,
            kind: distributedKindLabel(load.kind, t),
          }),
        );

        return (
          <g
            key={load.id}
            className={`ml-dl ${selected ? "is-selected" : ""}`}
            data-distributed-id={load.id}
            style={{ "--dl-color": color } as CSSProperties}
          >
            <title>{title}</title>
            <polygon points={geometry.envelopePoints} className="ml-dl-envelope" />
            <line
              x1={geometry.baselineStart.x}
              y1={geometry.baselineStart.y}
              x2={geometry.baselineEnd.x}
              y2={geometry.baselineEnd.y}
              className="ml-dl-baseline"
            />
            {geometry.arrows.map((arrow, arrowIndex) => (
              <g key={arrowIndex} className="ml-dl-arrow" pointerEvents="none">
                <line
                  x1={arrow.start.x}
                  y1={arrow.start.y}
                  x2={arrow.shaftEnd.x}
                  y2={arrow.shaftEnd.y}
                  className="ml-dl-shaft"
                />
                <polygon points={arrow.headPoints} className="ml-dl-head" />
              </g>
            ))}
            <rect
              x={geometry.hitBounds.x}
              y={geometry.hitBounds.y}
              width={geometry.hitBounds.width}
              height={geometry.hitBounds.height}
              className="ml-dl-hit"
              onPointerDown={(event) => {
                if (!onSelect) return;
                event.stopPropagation();
                onSelect(load.id);
              }}
            />
            <g className="ml-dl-labels" pointerEvents="none">
              <text
                x={geometry.midTop.x}
                y={geometry.midTop.y - 6}
                textAnchor="middle"
                className="ml-dl-name"
              >
                {label}
              </text>
              {geometry.startLabel && (
                <text
                  x={geometry.startLabel.x}
                  y={geometry.startLabel.y}
                  textAnchor={geometry.startLabel.anchor}
                  className="ml-dl-endpoint-label"
                >
                  {geometry.startLabel.text}
                </text>
              )}
              {geometry.endLabel && (
                <text
                  x={geometry.endLabel.x}
                  y={geometry.endLabel.y}
                  textAnchor={geometry.endLabel.anchor}
                  className="ml-dl-endpoint-label"
                >
                  {geometry.endLabel.text}
                </text>
              )}
            </g>
          </g>
        );
      })}
    </g>
  );
}
