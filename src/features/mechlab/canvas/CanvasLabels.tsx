import { useMemo, type CSSProperties } from "react";
import type { CanvasSize } from "./canvasMath";
import {
  layoutLabels,
  type LabelBox,
  type LabelRequest,
  type PlacedLabel,
} from "./labelLayout";

interface CanvasLabelsProps {
  requests: readonly LabelRequest[];
  size: CanvasSize;
  obstacles: readonly LabelBox[];
}

function renderLabel(placed: PlacedLabel) {
  const request = placed.request;
  const { placement } = placed;
  const classes = [
    "ml-label",
    `ml-label-${request.kind}`,
    request.groupClass ?? "",
    placed.selected ? "is-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <g
      key={placed.id}
      className={classes}
      style={request.cssVars as CSSProperties | undefined}
    >
      <text
        x={placement.x}
        y={placement.y}
        textAnchor={placement.anchor}
        className={request.nameClass}
      >
        {request.name}
      </text>
      {request.detail && (
        <text
          x={placement.x}
          y={placement.y + request.lineHeight}
          textAnchor={placement.anchor}
          className={request.detailClass ?? request.nameClass}
        >
          {request.detail}
        </text>
      )}
    </g>
  );
}

/** Non-interactive label layer: leader lines first, selected labels last/top. */
export function CanvasLabels({ requests, size, obstacles }: CanvasLabelsProps) {
  const placed = useMemo(
    () => layoutLabels(requests, size, obstacles),
    [requests, size, obstacles],
  );

  if (placed.length === 0) return null;

  const leaders = placed.filter((item) => item.leader !== null);
  const regularLabels = placed.filter((item) => !item.selected);
  const selectedLabels = placed.filter((item) => item.selected);

  return (
    <g className="ml-label-layer" pointerEvents="none">
      {leaders.map((item) => {
        const leader = item.leader;
        if (!leader) return null;
        return (
          <line
            key={`leader-${item.id}`}
            x1={leader.from.x}
            y1={leader.from.y}
            x2={leader.to.x}
            y2={leader.to.y}
            className="ml-label-leader"
          />
        );
      })}
      {regularLabels.map(renderLabel)}
      {selectedLabels.map(renderLabel)}
    </g>
  );
}
