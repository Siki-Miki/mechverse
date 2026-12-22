import { useMemo } from "react";
import {
  computeGrid,
  formatTick,
  type CanvasSize,
  type CanvasView,
} from "./canvasMath";

interface CanvasGridProps {
  view: CanvasView;
  size: CanvasSize;
}

/** Background grid, coordinate axes, arrowheads and tick labels. */
export function CanvasGrid({ view, size }: CanvasGridProps) {
  const grid = useMemo(() => computeGrid(view, size), [view, size]);

  const axisY = view.originY;
  const axisX = view.originX;
  const xAxisVisible = axisY >= 0 && axisY <= size.height;
  const yAxisVisible = axisX >= 0 && axisX <= size.width;

  const showXTicks = xAxisVisible && axisY <= size.height - 22;
  const showYTicks = yAxisVisible && axisX >= 36;
  const showOrigin = xAxisVisible && yAxisVisible && axisX >= 22 && axisY <= size.height - 22;

  const xNameBelow = axisY < 26;
  const yNameLeft = axisX > size.width - 56;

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

      {showXTicks && (
        <g className="ml-tick-labels">
          {grid.vertical.map((line) => {
            if (line.world === 0) return null;
            if (line.position < 14 || line.position > size.width - 20) return null;
            return (
              <text key={`tx-${line.world}`} x={line.position} y={axisY + 15} textAnchor="middle">
                {formatTick(line.world)}
              </text>
            );
          })}
        </g>
      )}

      {showYTicks && (
        <g className="ml-tick-labels">
          {grid.horizontal.map((line) => {
            if (line.world === 0) return null;
            if (line.position < 12 || line.position > size.height - 10) return null;
            return (
              <text key={`ty-${line.world}`} x={axisX - 8} y={line.position + 3.5} textAnchor="end">
                {formatTick(line.world)}
              </text>
            );
          })}
        </g>
      )}

      {xAxisVisible && (
        <g>
          <line x1={0} y1={axisY} x2={size.width} y2={axisY} className="ml-axis-line" />
          <polygon
            points={`${size.width},${axisY} ${size.width - 10},${axisY - 4.5} ${size.width - 10},${axisY + 4.5}`}
            className="ml-axis-arrow"
          />
          <text
            x={size.width - 13}
            y={xNameBelow ? axisY + 17 : axisY - 10}
            textAnchor="end"
            className="ml-axis-name"
          >
            x (m)
          </text>
        </g>
      )}

      {yAxisVisible && (
        <g>
          <line x1={axisX} y1={size.height} x2={axisX} y2={0} className="ml-axis-line" />
          <polygon
            points={`${axisX},0 ${axisX - 4.5},10 ${axisX + 4.5},10`}
            className="ml-axis-arrow"
          />
          <text
            x={yNameLeft ? axisX - 10 : axisX + 10}
            y={16}
            textAnchor={yNameLeft ? "end" : "start"}
            className="ml-axis-name"
          >
            y (m)
          </text>
        </g>
      )}

      {showOrigin && (
        <text x={axisX - 8} y={axisY + 15} textAnchor="end" className="ml-origin-label">
          O
        </text>
      )}
    </g>
  );
}
