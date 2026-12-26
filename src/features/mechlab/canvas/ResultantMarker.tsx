import type { StaticsResult } from "../engine/statics";
import { MOMENT_COLOR, RESULTANT_COLOR } from "../lib/palette";
import {
  arrowGeometry,
  momentArcGeometry,
  worldToScreen,
  type ArrowGeometry,
  type CanvasView,
} from "./canvasMath";

export const MOMENT_ARC_RADIUS = 27;

interface ResultantMarkerProps {
  analysis: StaticsResult;
  view: CanvasView;
}

/**
 * Decorative overlays for the analysis: the resultant drawn as a free vector
 * from the origin, and a curved arrow at the origin showing the sense of Mz.
 */
export function ResultantMarker({ analysis, view }: ResultantMarkerProps) {
  const origin = worldToScreen(view, 0, 0);

  const showResultant = !analysis.isZeroResultant && analysis.resultantDirectionDeg !== null;
  const showMoment = !analysis.isZeroMoment;

  if (!showResultant && !showMoment) return null;

  let arrow: ArrowGeometry | null = null;
  if (showResultant) {
    const tip = worldToScreen(
      view,
      analysis.rx / view.forceScale,
      analysis.ry / view.forceScale,
    );
    arrow = arrowGeometry(origin, tip);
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
        </g>
      )}

      {showResultant && arrow && (
        <g className="ml-resultant-vector">
          <line
            x1={origin.x}
            y1={origin.y}
            x2={arrow.shaftEnd.x}
            y2={arrow.shaftEnd.y}
            className="ml-resultant-shaft"
          />
          <polygon points={arrow.headPoints} fill={RESULTANT_COLOR} />
        </g>
      )}
    </g>
  );
}
