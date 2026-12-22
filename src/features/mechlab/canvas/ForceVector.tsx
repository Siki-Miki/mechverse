import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import type { ForceUnit, ResolvedForce } from "../engine/statics";
import { formatNumber, trimTrailingZeros } from "../lib/format";
import { renderIsolationMarkers } from "../components/Ltr";
import {
  arrowGeometry,
  worldToScreen,
  type ArrowGeometry,
  type CanvasSize,
  type CanvasView,
  type Point,
} from "./canvasMath";

export type DragHandleKind = "point" | "vector";

interface ForceVectorProps {
  force: ResolvedForce;
  label: string;
  /** Magnitude as entered by the user, in `unit`. */
  magnitude: number;
  unit: ForceUnit;
  color: string;
  view: CanvasView;
  size: CanvasSize;
  selected: boolean;
  onSelect: (id: string) => void;
  onHandleDown: (
    event: ReactPointerEvent<SVGGElement>,
    forceId: string,
    kind: DragHandleKind,
  ) => void;
}

interface LabelLayout {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
}

function placeLabel(
  start: Point,
  end: Point,
  arrow: ArrowGeometry | null,
  size: CanvasSize,
  name: string,
  detail: string,
): LabelLayout {
  // Conservative estimate of the rendered label width, used to keep labels in view.
  const blockWidth = Math.max(name.length * 7.4, detail.length * 5.5) + 10;
  const margin = 8;
  const fitsFrom = (x: number) => x + blockWidth <= size.width - margin;
  const fitsTo = (x: number) => x - blockWidth >= margin;

  if (!arrow) {
    // Zero-magnitude force: label sits beside the application point.
    const flip = start.x > size.width - 118;
    return { x: start.x + (flip ? -12 : 12), y: start.y - 9, anchor: flip ? "end" : "start" };
  }

  const { ux, uy } = arrow;

  // Mostly vertical: keep the two-line label beside the tip, switching sides near the edge.
  if (Math.abs(ux) < 0.38) {
    const flip = !fitsFrom(end.x + 12);
    return {
      x: end.x + (flip ? -12 : 12),
      y: uy < 0 ? end.y + 3 : end.y + 16,
      anchor: flip ? "end" : "start",
    };
  }

  if (ux > 0) {
    // Pointing right: prefer the space just beyond the tip.
    const ahead = end.x + ux * 12;
    if (fitsFrom(ahead)) {
      return {
        x: ahead,
        y: end.y + uy * 12 + (uy < 0 ? 0 : 5),
        anchor: "start",
      };
    }
    // Near the right edge: stack the label above the arrowhead for horizontal or
    // rising arrows (shaft lies below the tip line), below it for descending arrows.
    const above = uy <= 0;
    return {
      x: end.x + 6,
      y: above ? end.y - 24 : end.y + 24,
      anchor: "end",
    };
  }

  // Pointing left: prefer the space just beyond the tip.
  const ahead = end.x + ux * 12;
  if (fitsTo(ahead)) {
    return {
      x: ahead,
      y: end.y + uy * 12 + (uy < 0 ? 0 : 5),
      anchor: "end",
    };
  }
  // Near the left edge: stack below the arrowhead for horizontal or falling arrows
  // (shaft lies on or above the tip line), above it for rising arrows.
  const below = uy >= 0;
  return {
    x: end.x - 6,
    y: below ? end.y + 24 : end.y - 24,
    anchor: "start",
  };
}

/** One force vector: shaft, arrowhead, application point, labels and (when selected) drag handles. */
export function ForceVector({
  force,
  label,
  magnitude,
  unit,
  color,
  view,
  size,
  selected,
  onSelect,
  onHandleDown,
}: ForceVectorProps) {
  const { t } = useI18n();
  const start = worldToScreen(view, force.x, force.y);
  const end = worldToScreen(
    view,
    force.x + force.fx / view.forceScale,
    force.y + force.fy / view.forceScale,
  );
  const arrow = arrowGeometry(start, end);

  const magnitudeText = trimTrailingZeros(formatNumber(magnitude, 2));
  const angleText = trimTrailingZeros(formatNumber(force.angleDeg, 1));
  const detailText = `${magnitudeText} ${unit} ∠ ${angleText}°`;
  const labelLayout = placeLabel(start, end, arrow, size, label, detailText);

  return (
    <g
      className={`ml-force ${selected ? "is-selected" : ""}`}
      data-force-id={force.id}
      style={{ "--force-color": color } as CSSProperties}
    >
      {arrow && (
        <>
          <line
            x1={start.x}
            y1={start.y}
            x2={arrow.shaftEnd.x}
            y2={arrow.shaftEnd.y}
            className="ml-force-shaft"
          />
          <polygon points={arrow.headPoints} className="ml-force-head" />
        </>
      )}

      {arrow ? (
        <line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          className="ml-force-hit"
          onPointerDown={(event) => {
            event.stopPropagation();
            onSelect(force.id);
          }}
        />
      ) : (
        <circle
          cx={start.x}
          cy={start.y}
          r={14}
          className="ml-force-hit"
          onPointerDown={(event) => {
            event.stopPropagation();
            onSelect(force.id);
          }}
        />
      )}

      <circle cx={start.x} cy={start.y} r={selected ? 4.5 : 3.4} className="ml-force-point" />

      <g className="ml-vector-label" pointerEvents="none">
        <text x={labelLayout.x} y={labelLayout.y} textAnchor={labelLayout.anchor} className="ml-vector-name">
          {label}
        </text>
        <text
          x={labelLayout.x}
          y={labelLayout.y + 11.5}
          textAnchor={labelLayout.anchor}
          className="ml-vector-detail"
        >
          {detailText}
        </text>
      </g>

      {selected && (
        <>
          <g
            className="ml-handle"
            data-handle="point"
            onPointerDown={(event) => onHandleDown(event, force.id, "point")}
          >
            <title>{t("mechlab.canvas.handlePointTip")}</title>
            <circle cx={start.x} cy={start.y} r={16} className="ml-handle-hit" />
            <circle cx={start.x} cy={start.y} r={11} className="ml-handle-ring" />
            <circle cx={start.x} cy={start.y} r={6} className="ml-handle-dot" />
          </g>
          <g
            className="ml-handle"
            data-handle="vector"
            onPointerDown={(event) => onHandleDown(event, force.id, "vector")}
          >
            <title>{renderIsolationMarkers(t("mechlab.canvas.handleVectorTip"))}</title>
            <circle cx={end.x} cy={end.y} r={18} className="ml-handle-hit" />
            <circle cx={end.x} cy={end.y} r={11} className="ml-handle-ring tip" />
            <circle cx={end.x} cy={end.y} r={6} className="ml-handle-dot tip" />
          </g>
        </>
      )}
    </g>
  );
}
