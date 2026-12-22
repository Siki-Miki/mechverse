import type { StaticsResult } from "../engine/statics";
import { formatForceAuto, formatNumber } from "../lib/format";
import { MOMENT_COLOR, RESULTANT_COLOR } from "../lib/palette";
import {
  arrowGeometry,
  momentArcGeometry,
  worldToScreen,
  type ArrowGeometry,
  type CanvasSize,
  type CanvasView,
  type Point,
} from "./canvasMath";

interface ResultantMarkerProps {
  analysis: StaticsResult;
  view: CanvasView;
  size: CanvasSize;
}

const MOMENT_ARC_RADIUS = 27;

function resultantLabelPosition(
  end: Point,
  arrow: ArrowGeometry | null,
  size: CanvasSize,
): { x: number; y: number; anchor: "start" | "end" } {
  if (!arrow) {
    const flip = end.x > size.width - 128;
    return { x: end.x + (flip ? -12 : 12), y: end.y - 9, anchor: flip ? "end" : "start" };
  }

  const { ux, uy } = arrow;
  if (Math.abs(ux) < 0.38) {
    const flip = end.x > size.width - 128;
    return {
      x: end.x + (flip ? -12 : 12),
      y: uy < 0 ? end.y + 3 : end.y + 15,
      anchor: flip ? "end" : "start",
    };
  }

  if (ux > 0) {
    const flip = end.x > size.width - 132;
    return {
      x: flip ? end.x - ux * 12 : end.x + ux * 12,
      y: end.y + uy * 12 + (uy < 0 ? 0 : 5),
      anchor: flip ? "end" : "start",
    };
  }

  const flip = end.x < 136;
  return {
    x: flip ? end.x - ux * 12 : end.x + ux * 12,
    y: end.y + uy * 12 + (uy < 0 ? 0 : 5),
    anchor: flip ? "start" : "end",
  };
}

/**
 * Decorative overlays for the analysis: the resultant drawn as a free vector
 * from the origin, and a curved arrow at the origin showing the sense of Mz.
 */
export function ResultantMarker({ analysis, view, size }: ResultantMarkerProps) {
  const origin = worldToScreen(view, 0, 0);

  const showResultant = !analysis.isZeroResultant && analysis.resultantDirectionDeg !== null;
  const showMoment = !analysis.isZeroMoment;

  if (!showResultant && !showMoment) return null;

  let arrow: ArrowGeometry | null = null;
  let label: { x: number; y: number; anchor: "start" | "end" } | null = null;
  if (showResultant) {
    const tip = worldToScreen(
      view,
      analysis.rx / view.forceScale,
      analysis.ry / view.forceScale,
    );
    arrow = arrowGeometry(origin, tip);
    label = resultantLabelPosition(tip, arrow, size);
  }

  const arc = showMoment
    ? momentArcGeometry(origin.x, origin.y, MOMENT_ARC_RADIUS, analysis.momentAboutOrigin > 0)
    : null;

  return (
    <g className="ml-resultant-layer" aria-hidden="true" pointerEvents="none">
      {arc && (
        <g className="ml-moment-marker">
          <path d={arc.path} className="ml-moment-arc" />
          <polygon points={arc.headPoints} fill={MOMENT_COLOR} />
          <text x={arc.label.x} y={arc.label.y} textAnchor="middle" className="ml-moment-label">
            M<tspan dy="2.5" fontSize="7.5">z</tspan>
          </text>
        </g>
      )}

      {showResultant && arrow && label && (
        <g className="ml-resultant-vector">
          <line
            x1={origin.x}
            y1={origin.y}
            x2={arrow.shaftEnd.x}
            y2={arrow.shaftEnd.y}
            className="ml-resultant-shaft"
          />
          <polygon points={arrow.headPoints} fill={RESULTANT_COLOR} />
          <g className="ml-vector-label">
            <text x={label.x} y={label.y} textAnchor={label.anchor} className="ml-resultant-name">
              R
            </text>
            <text
              x={label.x}
              y={label.y + 11.5}
              textAnchor={label.anchor}
              className="ml-resultant-detail"
            >
              {formatForceAuto(analysis.resultantMagnitude)} ∠{" "}
              {formatNumber(analysis.resultantDirectionDeg ?? 0, 1)}°
            </text>
          </g>
        </g>
      )}

      {showResultant && !arrow && label && (
        <g className="ml-vector-label">
          <text x={label.x} y={label.y} textAnchor={label.anchor} className="ml-resultant-name">
            R
          </text>
          <text x={label.x} y={label.y + 11.5} textAnchor={label.anchor} className="ml-resultant-detail">
            {formatForceAuto(analysis.resultantMagnitude)}
          </text>
        </g>
      )}
    </g>
  );
}
