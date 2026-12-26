import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import type { ResolvedForce } from "../engine/statics";
import { renderIsolationMarkers } from "../components/Ltr";
import {
  arrowGeometry,
  worldToScreen,
  type ArrowGeometry,
  type CanvasView,
} from "./canvasMath";

export type DragHandleKind = "point" | "vector";

interface ForceVectorProps {
  force: ResolvedForce;
  color: string;
  view: CanvasView;
  selected: boolean;
  onSelect: (id: string) => void;
  onHandleDown: (
    event: ReactPointerEvent<SVGGElement>,
    forceId: string,
    kind: DragHandleKind,
  ) => void;
}

/** One force vector: shaft, arrowhead, application point and (when selected) drag handles. */
export function ForceVector({
  force,
  color,
  view,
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
  const arrow: ArrowGeometry | null = arrowGeometry(start, end);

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
