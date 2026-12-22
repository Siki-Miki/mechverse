import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import { useI18n } from "../../../i18n/I18nContext";
import {
  type ResolvedSupport,
  type SupportReaction,
} from "../engine/equilibrium";
import { formatNumber } from "../lib/format";
import { supportTypeLabel } from "../lib/mechlabI18n";
import { SUPPORT_COLOR } from "../lib/palette";
import { renderIsolationMarkers } from "../components/Ltr";
import {
  arrowGeometry,
  momentArcGeometry,
  worldToScreen,
  type ArrowGeometry,
  type CanvasSize,
  type CanvasView,
  type Point,
} from "./canvasMath";

const RAD = Math.PI / 180;

/** World-space direction (degrees CCW from +x) as a screen-space unit vector. */
function screenUnit(angleDeg: number): Point {
  const radians = angleDeg * RAD;
  return { x: Math.cos(radians), y: -Math.sin(radians) };
}

function offset(point: Point, direction: Point, distance: number): Point {
  return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
}

function pointList(...points: Point[]): string {
  return points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
}

function hatchLines(
  origin: Point,
  along: Point,
  down: Point,
  count: number,
  spacing: number,
  lengthDown: number,
  lengthBack: number,
): string[] {
  const lines: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const offsetAlong = (index - (count - 1) / 2) * spacing;
    const start = {
      x: origin.x + along.x * offsetAlong,
      y: origin.y + along.y * offsetAlong,
    };
    const end = {
      x: start.x + down.x * lengthDown - along.x * lengthBack,
      y: start.y + down.y * lengthDown - along.y * lengthBack,
    };
    lines.push(`${start.x.toFixed(2)},${start.y.toFixed(2)} ${end.x.toFixed(2)},${end.y.toFixed(2)}`);
  }
  return lines;
}

interface SupportSymbolsProps {
  supports: readonly ResolvedSupport[];
  selectedSupportId: string | null;
  view: CanvasView;
  onSupportPointerDown: (event: ReactPointerEvent<SVGGElement>, supportId: string) => void;
}

interface SymbolGeometry {
  /** Ground hatch segments as "x1,y1 x2,y2" strings. */
  hatch: string[];
  triangle: string | null;
  wheels: Point[];
  wall: { x1: number; y1: number; x2: number; y2: number } | null;
  hinge: Point;
  label: { x: number; y: number; anchor: "start" | "middle" | "end" };
}

function supportGeometry(support: ResolvedSupport, point: Point): SymbolGeometry {
  if (support.type === "fixed") {
    const wallX = point.x - 1;
    const top = point.y - 22;
    const bottom = point.y + 22;
    const hatch: string[] = [];
    for (let index = 0; index < 7; index += 1) {
      const y = top + 4 + index * 5.5;
      hatch.push(`${wallX.toFixed(2)},${y.toFixed(2)} ${(wallX - 9).toFixed(2)},${(y + 8).toFixed(2)}`);
    }
    return {
      hatch,
      triangle: null,
      wheels: [],
      wall: { x1: wallX, y1: top, x2: wallX, y2: bottom },
      hinge: point,
      label: { x: wallX - 13, y: top - 6, anchor: "end" },
    };
  }

  if (support.type === "pin") {
    const down: Point = { x: 0, y: 1 };
    const along: Point = { x: 1, y: 0 };
    const baseY = point.y + 19;
    const baseCenter: Point = { x: point.x, y: baseY };
    const groundOrigin: Point = { x: point.x, y: baseY + 1 };
    return {
      hatch: hatchLines(groundOrigin, along, down, 5, 8, 5.5, 4),
      triangle: pointList(
        point,
        { x: point.x - 12, y: baseY },
        { x: point.x + 12, y: baseY },
      ),
      wheels: [],
      wall: null,
      hinge: point,
      label: { x: baseCenter.x, y: baseY + 22, anchor: "middle" },
    };
  }

  // Roller: symbol is built on the surface line through the support point.
  // `along` is the surface direction, `down` points away from the surface
  // normal (the reaction acts along -down).
  const along = screenUnit(support.surfaceAngleDeg);
  const down = screenUnit(support.surfaceAngleDeg - 90);
  const baseCenter = offset(point, down, 15);
  const baseA = offset(baseCenter, along, -11);
  const baseB = offset(baseCenter, along, 11);
  const groundCenter = offset(point, down, 25);
  const groundA = offset(groundCenter, along, -19);
  const groundB = offset(groundCenter, along, 19);
  const wheelA = offset(offset(baseCenter, down, 3.5), along, -6.5);
  const wheelB = offset(offset(baseCenter, down, 3.5), along, 6.5);
  const labelCenter = offset(point, down, 43);
  return {
    hatch: hatchLines(groundCenter, along, down, 5, 8, 6, 4),
    triangle: pointList(point, baseA, baseB),
    wheels: [wheelA, wheelB],
    wall: { x1: groundA.x, y1: groundA.y, x2: groundB.x, y2: groundB.y },
    hinge: point,
    label: { x: labelCenter.x, y: labelCenter.y, anchor: "middle" },
  };
}

/**
 * Support symbols with a draggable hit area. Symbols are drawn at a constant
 * pixel size so they remain legible at any zoom level.
 */
export function SupportSymbols({
  supports,
  selectedSupportId,
  view,
  onSupportPointerDown,
}: SupportSymbolsProps) {
  const { t } = useI18n();
  const ordered = [...supports].sort(
    (a, b) => Number(a.id === selectedSupportId) - Number(b.id === selectedSupportId),
  );

  return (
    <g className="ml-supports-layer">
      {ordered.map((support) => {
        const point = worldToScreen(view, support.x, support.y);
        const geometry = supportGeometry(support, point);
        const selected = support.id === selectedSupportId;
        const typeLabel = supportTypeLabel(support.type, t);
        return (
          <g
            key={support.id}
            className={`ml-support ml-support-${support.type} ${selected ? "is-selected" : ""}`}
            data-support-id={support.id}
            style={{ "--support-color": SUPPORT_COLOR } as CSSProperties}
          >
            <title>
              {renderIsolationMarkers(
                t("mechlab.canvas.supportTooltip", {
                  letter: support.letter,
                  type: typeLabel,
                  x: formatNumber(support.x, 2),
                  y: formatNumber(support.y, 2),
                }),
              )}
            </title>

            {selected && (
              <circle
                cx={point.x}
                cy={point.y}
                r={19}
                className="ml-support-selection"
                pointerEvents="none"
              />
            )}

            <g className="ml-support-symbol" pointerEvents="none">
              {geometry.hatch.map((segment, index) => {
                const [start, end] = segment.split(" ");
                const [x1, y1] = start.split(",");
                const [x2, y2] = end.split(",");
                return (
                  <line
                    key={index}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    className="ml-support-hatch"
                  />
                );
              })}

              {geometry.wall && (
                <line
                  x1={geometry.wall.x1}
                  y1={geometry.wall.y1}
                  x2={geometry.wall.x2}
                  y2={geometry.wall.y2}
                  className="ml-support-ground"
                />
              )}

              {geometry.triangle && (
                <polygon points={geometry.triangle} className="ml-support-body" />
              )}

              {geometry.wheels.map((wheel, index) => (
                <circle
                  key={index}
                  cx={wheel.x}
                  cy={wheel.y}
                  r={3.5}
                  className="ml-support-wheel"
                />
              ))}

              <circle cx={geometry.hinge.x} cy={geometry.hinge.y} r={3.2} className="ml-support-hinge" />

              <text
                x={geometry.label.x}
                y={geometry.label.y}
                textAnchor={geometry.label.anchor}
                className="ml-support-label"
              >
                {support.letter}
              </text>
            </g>

            <circle
              cx={point.x}
              cy={point.y}
              r={22}
              className="ml-support-hit"
              onPointerDown={(event) => onSupportPointerDown(event, support.id)}
            />
          </g>
        );
      })}
    </g>
  );
}

interface ReactionLabelLayout {
  x: number;
  y: number;
  anchor: "start" | "end";
}

function reactionLabelPosition(
  end: Point,
  arrow: ArrowGeometry,
  size: CanvasSize,
): ReactionLabelLayout {
  const { ux, uy } = arrow;
  const margin = 66;

  if (Math.abs(ux) < 0.38) {
    const flip = end.x > size.width - margin;
    return {
      x: end.x + (flip ? -8 : 8),
      y: end.y + (uy < 0 ? -2 : 11),
      anchor: flip ? "end" : "start",
    };
  }

  if (ux > 0) {
    const flip = end.x > size.width - margin;
    return {
      x: end.x + (flip ? -8 : 8),
      y: end.y + (uy < 0 ? -5 : -6),
      anchor: flip ? "end" : "start",
    };
  }

  const flip = end.x < margin;
  return {
    x: end.x + (flip ? 8 : -8),
    y: end.y + (uy < 0 ? -5 : -6),
    anchor: flip ? "start" : "end",
  };
}

interface ReactionLayerProps {
  reactions: readonly SupportReaction[] | null;
  view: CanvasView;
  size: CanvasSize;
}

/**
 * Calculated reactions: component force arrows and reaction moment arcs.
 * Drawn in a distinct orange/amber palette with dashed shafts and marked as
 * non-interactive so they never block load/support selection.
 */
export function ReactionLayer({ reactions, view, size }: ReactionLayerProps) {
  if (!reactions || reactions.length === 0) return null;

  const renderForceArrow = (
    key: string,
    support: SupportReaction,
    fx: number,
    fy: number,
    label: string,
  ) => {
    if (!Number.isFinite(fx) || !Number.isFinite(fy)) return null;
    if (Math.hypot(fx, fy) < 1e-6) return null;
    const start = worldToScreen(view, support.x, support.y);
    const end = worldToScreen(
      view,
      support.x + fx / view.forceScale,
      support.y + fy / view.forceScale,
    );
    const arrow = arrowGeometry(start, end);
    if (!arrow) return null;
    const layout = reactionLabelPosition(end, arrow, size);
    return (
      <g key={key} className="ml-reaction-arrow">
        <line
          x1={start.x}
          y1={start.y}
          x2={arrow.shaftEnd.x}
          y2={arrow.shaftEnd.y}
          className="ml-reaction-shaft"
        />
        <polygon points={arrow.headPoints} className="ml-reaction-head" />
        <text
          x={layout.x}
          y={layout.y}
          textAnchor={layout.anchor}
          className="ml-reaction-label"
        >
          {label}
        </text>
      </g>
    );
  };

  return (
    <g className="ml-reactions-layer" aria-hidden="true" pointerEvents="none">
      {reactions.flatMap((reaction) => {
        const items: ReactNode[] = [];
        const prefix = reaction.letter;

        if (reaction.type === "roller") {
          const rx = reaction.rx ?? 0;
          const ry = reaction.ry ?? 0;
          items.push(
            renderForceArrow(`${reaction.supportId}:rn`, reaction, rx, ry, `${prefix}·Rn`),
          );
        } else {
          items.push(
            renderForceArrow(
              `${reaction.supportId}:rx`,
              reaction,
              reaction.rx ?? 0,
              0,
              `${prefix}·Rx`,
            ),
            renderForceArrow(
              `${reaction.supportId}:ry`,
              reaction,
              0,
              reaction.ry ?? 0,
              `${prefix}·Ry`,
            ),
          );
        }

        if (
          reaction.type === "fixed" &&
          reaction.momentZ !== null &&
          Math.abs(reaction.momentZ) > 1e-6
        ) {
          const point = worldToScreen(view, reaction.x, reaction.y);
          const arc = momentArcGeometry(point.x, point.y, 19, reaction.momentZ > 0);
          items.push(
            <g key={`${reaction.supportId}:mz`} className="ml-reaction-moment">
              <path d={arc.path} className="ml-reaction-moment-arc" />
              <polygon points={arc.headPoints} className="ml-reaction-moment-head" />
              <text
                x={arc.label.x}
                y={arc.label.y}
                textAnchor="middle"
                className="ml-reaction-label"
              >
                {prefix}·Mz
              </text>
            </g>,
          );
        }
        return items;
      })}
    </g>
  );
}
