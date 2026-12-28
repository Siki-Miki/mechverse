import { useMemo } from "react";
import {
  computeGrid,
  formatTick,
  type CanvasSize,
  type CanvasView,
} from "./canvasMath";
import { boxesOverlap, measureTextWidth, type LabelBox } from "./labelLayout";

export interface GridLabelSpec {
  id: string;
  text: string;
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  className?: string;
  fontSize: number;
  container: "x-tick" | "y-tick" | "axis" | "origin";
  box: LabelBox;
}

function gridLabelBox(
  x: number,
  y: number,
  anchor: GridLabelSpec["anchor"],
  text: string,
  fontSize: number,
  bold = false,
): LabelBox {
  const width = measureTextWidth(text, fontSize, bold) + 2;
  const left = anchor === "start" ? x : anchor === "middle" ? x - width / 2 : x - width;
  return {
    x: left,
    y: y - fontSize * 1.1,
    width,
    height: fontSize * 1.4,
  };
}

/** Fixed grid, axis and origin labels; any label colliding with avoidBoxes is skipped. */
export function gridLabelSpecs(
  view: CanvasView,
  size: CanvasSize,
  avoidBoxes: LabelBox[] = [],
): GridLabelSpec[] {
  const grid = computeGrid(view, size);
  const axisY = view.originY;
  const axisX = view.originX;
  const xAxisVisible = axisY >= 0 && axisY <= size.height;
  const yAxisVisible = axisX >= 0 && axisX <= size.width;

  const showXTicks = xAxisVisible && axisY <= size.height - 26;
  const showYTicks = yAxisVisible && axisX >= 40;
  const showOrigin = xAxisVisible && yAxisVisible && axisX >= 26 && axisY <= size.height - 26;

  const xNameBelow = axisY < 26;
  const yNameLeft = axisX > size.width - 56;
  const specs: GridLabelSpec[] = [];

  if (showXTicks) {
    for (const line of grid.vertical) {
      if (line.world === 0) continue;
      if (line.position < 14 || line.position > size.width - 20) continue;
      const text = formatTick(line.world);
      specs.push({
        id: `x-tick-${line.world}`,
        text,
        x: line.position,
        y: axisY + 15,
        anchor: "middle",
        fontSize: 12,
        container: "x-tick",
        box: gridLabelBox(line.position, axisY + 15, "middle", text, 12),
      });
    }
  }

  if (showYTicks) {
    for (const line of grid.horizontal) {
      if (line.world === 0) continue;
      if (line.position < 12 || line.position > size.height - 10) continue;
      const text = formatTick(line.world);
      specs.push({
        id: `y-tick-${line.world}`,
        text,
        x: axisX - 8,
        y: line.position + 4,
        anchor: "end",
        fontSize: 12,
        container: "y-tick",
        box: gridLabelBox(axisX - 8, line.position + 4, "end", text, 12),
      });
    }
  }

  if (xAxisVisible) {
    const text = "x (m)";
    const x = size.width - 13;
    const y = xNameBelow ? axisY + 17 : axisY - 10;
    specs.push({
      id: "axis-x",
      text,
      x,
      y,
      anchor: "end",
      className: "ml-axis-name",
      fontSize: 12,
      container: "axis",
      box: gridLabelBox(x, y, "end", text, 12),
    });
  }

  if (yAxisVisible) {
    const text = "y (m)";
    const x = yNameLeft ? axisX - 10 : axisX + 10;
    const anchor = yNameLeft ? "end" : "start";
    specs.push({
      id: "axis-y",
      text,
      x,
      y: 16,
      anchor,
      className: "ml-axis-name",
      fontSize: 12,
      container: "axis",
      box: gridLabelBox(x, 16, anchor, text, 12),
    });
  }

  if (showOrigin) {
    specs.push({
      id: "origin",
      text: "O",
      x: axisX - 8,
      y: axisY + 15,
      anchor: "end",
      className: "ml-origin-label",
      fontSize: 12,
      container: "origin",
      box: gridLabelBox(axisX - 8, axisY + 15, "end", "O", 12, true),
    });
  }

  if (avoidBoxes.length === 0) return specs;
  return specs.filter(
    (spec) => !avoidBoxes.some((avoid) => boxesOverlap(spec.box, avoid)),
  );
}

interface CanvasGridProps {
  view: CanvasView;
  size: CanvasSize;
  avoidBoxes?: LabelBox[];
}

/** Background grid, coordinate axes, arrowheads and tick labels. */
export function CanvasGrid({ view, size, avoidBoxes }: CanvasGridProps) {
  const grid = useMemo(() => computeGrid(view, size), [view, size]);
  const labels = useMemo(
    () => gridLabelSpecs(view, size, avoidBoxes),
    [avoidBoxes, view, size],
  );

  const axisY = view.originY;
  const axisX = view.originX;
  const xAxisVisible = axisY >= 0 && axisY <= size.height;
  const yAxisVisible = axisX >= 0 && axisX <= size.width;

  const xTicks = labels.filter((spec) => spec.container === "x-tick");
  const yTicks = labels.filter((spec) => spec.container === "y-tick");
  const axisLabels = labels.filter((spec) => spec.container === "axis");
  const originLabel = labels.find((spec) => spec.container === "origin") ?? null;

  return (
    <g aria-hidden="true">
      <rect x={0} y={0} width={size.width} height={size.height} className="ml-plot-bg" />

      <g className="ml-grid-lines">
        {grid.vertical.map((line) => (
          <line
            key={`v-${line.world}`}
            x1={line.position}
            y1={0}
            x2={line.position}
            y2={size.height}
            className={line.major ? "ml-grid-line major" : "ml-grid-line"}
          />
        ))}
        {grid.horizontal.map((line) => (
          <line
            key={`h-${line.world}`}
            x1={0}
            y1={line.position}
            x2={size.width}
            y2={line.position}
            className={line.major ? "ml-grid-line major" : "ml-grid-line"}
          />
        ))}
      </g>

      {xTicks.length > 0 && (
        <g className="ml-tick-labels">
          {xTicks.map((spec) => (
            <text key={spec.id} x={spec.x} y={spec.y} textAnchor={spec.anchor}>
              {spec.text}
            </text>
          ))}
        </g>
      )}

      {yTicks.length > 0 && (
        <g className="ml-tick-labels">
          {yTicks.map((spec) => (
            <text key={spec.id} x={spec.x} y={spec.y} textAnchor={spec.anchor}>
              {spec.text}
            </text>
          ))}
        </g>
      )}

      {xAxisVisible && (
        <g>
          <line x1={0} y1={axisY} x2={size.width} y2={axisY} className="ml-axis-line" />
          <polygon
            points={`${size.width},${axisY} ${size.width - 10},${axisY - 4.5} ${size.width - 10},${axisY + 4.5}`}
            className="ml-axis-arrow"
          />
          {axisLabels
            .filter((spec) => spec.id === "axis-x")
            .map((spec) => (
              <text
                key={spec.id}
                x={spec.x}
                y={spec.y}
                textAnchor={spec.anchor}
                className={spec.className}
              >
                {spec.text}
              </text>
            ))}
        </g>
      )}

      {yAxisVisible && (
        <g>
          <line x1={axisX} y1={size.height} x2={axisX} y2={0} className="ml-axis-line" />
          <polygon
            points={`${axisX},0 ${axisX - 4.5},10 ${axisX + 4.5},10`}
            className="ml-axis-arrow"
          />
          {axisLabels
            .filter((spec) => spec.id === "axis-y")
            .map((spec) => (
              <text
                key={spec.id}
                x={spec.x}
                y={spec.y}
                textAnchor={spec.anchor}
                className={spec.className}
              >
                {spec.text}
              </text>
            ))}
        </g>
      )}

      {originLabel && (
        <text
          x={originLabel.x}
          y={originLabel.y}
          textAnchor={originLabel.anchor}
          className={originLabel.className}
        >
          {originLabel.text}
        </text>
      )}
    </g>
  );
}
