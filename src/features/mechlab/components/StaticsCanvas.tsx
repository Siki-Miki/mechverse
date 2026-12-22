import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Crosshair, Scan, ZoomIn, ZoomOut } from "lucide-react";
import {
  degreesToRadians,
  normalizeDegrees,
  radiansToDegrees,
  type ForceInput,
  type StaticsResult,
} from "../engine/statics";
import type {
  AppliedMoment,
  EquilibriumResult,
  SupportInput,
} from "../engine/equilibrium";
import type { ForcePatch, SupportPatch } from "../hooks/useMechLabWorkspace";
import { useElementSize } from "../hooks/useElementSize";
import { formatForceAuto, formatNumber } from "../lib/format";
import {
  MOMENT_COLOR,
  REACTION_COLOR,
  RESULTANT_COLOR,
  SUPPORT_COLOR,
  forceColorAt,
} from "../lib/palette";
import { CanvasGrid } from "../canvas/CanvasGrid";
import { ForceVector, type DragHandleKind } from "../canvas/ForceVector";
import { ResultantMarker } from "../canvas/ResultantMarker";
import { ReactionLayer, SupportSymbols } from "../canvas/SupportLayer";
import {
  chooseForceScale,
  clamp,
  computeFitView,
  formatForceScale,
  screenToWorld,
  zoomViewAt,
  type CanvasView,
  type Point,
} from "../canvas/canvasMath";

interface StaticsCanvasProps {
  forces: readonly ForceInput[];
  supports: readonly SupportInput[];
  moments: readonly AppliedMoment[];
  analysis: StaticsResult;
  equilibrium: EquilibriumResult;
  selectedId: string | null;
  selectedSupportId: string | null;
  /** Changes whenever the canvas should refit around the current force system. */
  fitSignal: number;
  onSelect: (id: string | null) => void;
  onSelectSupport: (id: string | null) => void;
  onDragForce: (id: string, patch: ForcePatch) => void;
  onDragSupport: (id: string, patch: SupportPatch) => void;
}

type DragState =
  | { kind: "pan"; pointerId: number; lastX: number; lastY: number; moved: boolean }
  | { kind: "point" | "vector"; pointerId: number; forceId: string }
  | { kind: "support"; pointerId: number; supportId: string };

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor + 0;
}

function buildSummary(
  analysis: StaticsResult,
  forceCount: number,
  supportCount: number,
  momentCount: number,
  equilibrium: EquilibriumResult,
): string {
  const base =
    forceCount === 0
      ? "Force diagram. No forces defined yet."
      : analysis.isZeroResultant
        ? `Force diagram with ${forceCount} forces. The resultant force is zero. Moment about the origin is ${formatNumber(analysis.momentAboutOrigin, 2)} newton metres.`
        : `Force diagram with ${forceCount} forces. Resultant magnitude ${formatForceAuto(analysis.resultantMagnitude)}, direction ${formatNumber(analysis.resultantDirectionDeg ?? 0, 1)} degrees counterclockwise from the positive x axis. Moment about the origin ${formatNumber(analysis.momentAboutOrigin, 2)} newton metres.`;
  const momentNote =
    momentCount > 0
      ? ` ${momentCount} applied free moment${momentCount === 1 ? "" : "s"} ${momentCount === 1 ? "acts" : "act"} on the rigid body.`
      : "";
  if (supportCount === 0) return `${base}${momentNote}`;
  const classification = equilibrium.classification;
  const reactionNote =
    equilibrium.reactions !== null && equilibrium.reactions.length > 0
      ? "Reactions solved for the current loads."
      : equilibrium.reactions !== null
        ? "No reaction forces are present."
        : "No unique reaction set is available.";
  return `${base}${momentNote} ${supportCount} supports; structural classification: ${classification}. ${reactionNote}`;
}

export function StaticsCanvas({
  forces,
  supports,
  moments,
  analysis,
  equilibrium,
  selectedId,
  selectedSupportId,
  fitSignal,
  onSelect,
  onSelectSupport,
  onDragForce,
  onDragSupport,
}: StaticsCanvasProps) {
  const { ref: stageRef, size } = useElementSize<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cursorRef = useRef<HTMLSpanElement | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const [view, setView] = useState<CanvasView | null>(null);
  const [dragging, setDragging] = useState(false);

  // Refs mirror the latest props/state so pointer handlers never read stale values.
  const analysisRef = useRef(analysis);
  const equilibriumRef = useRef(equilibrium);
  const forcesRef = useRef(forces);
  const supportsRef = useRef(supports);
  const sizeRef = useRef(size);
  const viewRef = useRef<CanvasView | null>(view);
  analysisRef.current = analysis;
  equilibriumRef.current = equilibrium;
  forcesRef.current = forces;
  supportsRef.current = supports;
  sizeRef.current = size;
  viewRef.current = view;

  const computeFit = useCallback((): CanvasView | null => {
    const currentSize = sizeRef.current;
    if (currentSize.width <= 0 || currentSize.height <= 0) return null;
    const current = analysisRef.current;
    const currentEquilibrium = equilibriumRef.current;
    const resultant = current.isZeroResultant ? null : { rx: current.rx, ry: current.ry };
    const reactions = currentEquilibrium.reactions ?? [];
    const vectors = reactions.flatMap((reaction) => {
      if (reaction.type === "roller") {
        return [{ x: reaction.x, y: reaction.y, fx: reaction.rx ?? 0, fy: reaction.ry ?? 0 }];
      }
      return [
        { x: reaction.x, y: reaction.y, fx: reaction.rx ?? 0, fy: 0 },
        { x: reaction.x, y: reaction.y, fx: 0, fy: reaction.ry ?? 0 },
      ];
    });
    const magnitudes = reactions.flatMap((reaction) => [
      Math.abs(reaction.rx ?? 0),
      Math.abs(reaction.ry ?? 0),
    ]);
    return computeFitView(current.forces, resultant, currentSize, {
      points: supportsRef.current.map((support) => ({ x: support.x, y: support.y })),
      vectors,
      magnitudes,
    });
  }, []);

  // Fit on first layout, on resize, and whenever the workspace requests a refit.
  const lastFitRef = useRef<{ signal: number; sizeKey: string }>({ signal: -1, sizeKey: "" });
  useEffect(() => {
    if (size.width <= 0 || size.height <= 0) return;
    const sizeKey = `${size.width}x${size.height}`;
    const last = lastFitRef.current;
    if (last.signal === fitSignal && last.sizeKey === sizeKey) return;
    lastFitRef.current = { signal: fitSignal, sizeKey };
    const next = computeFit();
    if (next) setView(next);
  }, [computeFit, fitSignal, size.height, size.width]);

  const fitToView = useCallback(() => {
    const next = computeFit();
    if (next) {
      viewRef.current = next;
      setView(next);
    }
  }, [computeFit]);

  const zoomBy = useCallback((factor: number) => {
    const current = viewRef.current;
    const currentSize = sizeRef.current;
    if (!current) return;
    const next = zoomViewAt(current, currentSize.width / 2, currentSize.height / 2, factor);
    viewRef.current = next;
    setView(next);
  }, []);

  const svgReady = view !== null && size.width > 0 && size.height > 0;

  // Native, non-passive wheel listener so zooming does not scroll the page.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const handleWheel = (event: WheelEvent) => {
      const current = viewRef.current;
      if (!current) return;
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const factor = clamp(Math.exp(-delta * 0.0012), 0.5, 2);
      const next = zoomViewAt(current, event.clientX - rect.left, event.clientY - rect.top, factor);
      viewRef.current = next;
      setView(next);
    };

    svg.addEventListener("wheel", handleWheel, { passive: false });
    return () => svg.removeEventListener("wheel", handleWheel);
  }, [svgReady]);

  const localPoint = useCallback((clientX: number, clientY: number): Point => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const updateCursorReadout = useCallback((world: Point | null) => {
    const element = cursorRef.current;
    if (!element) return;
    element.textContent = world
      ? `x ${formatNumber(world.x, 2)} m  ·  y ${formatNumber(world.y, 2)} m`
      : "x — m  ·  y — m";
  }, []);

  const beginPan = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (dragRef.current) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const point = localPoint(event.clientX, event.clientY);
      dragRef.current = {
        kind: "pan",
        pointerId: event.pointerId,
        lastX: point.x,
        lastY: point.y,
        moved: false,
      };
      svgRef.current?.setPointerCapture(event.pointerId);
      setDragging(true);
      event.preventDefault();
    },
    [localPoint],
  );

  const beginHandleDrag = useCallback(
    (event: ReactPointerEvent<SVGGElement>, forceId: string, kind: DragHandleKind) => {
      if (dragRef.current) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.stopPropagation();
      event.preventDefault();
      dragRef.current = { kind, pointerId: event.pointerId, forceId };
      svgRef.current?.setPointerCapture(event.pointerId);
      setDragging(true);
    },
    [],
  );

  const beginSupportDrag = useCallback(
    (event: ReactPointerEvent<SVGGElement>, supportId: string) => {
      if (dragRef.current) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.stopPropagation();
      event.preventDefault();
      onSelectSupport(supportId);
      dragRef.current = { kind: "support", pointerId: event.pointerId, supportId };
      svgRef.current?.setPointerCapture(event.pointerId);
      setDragging(true);
    },
    [onSelectSupport],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      const currentView = viewRef.current;
      if (!currentView) return;

      const point = localPoint(event.clientX, event.clientY);
      updateCursorReadout(screenToWorld(currentView, point.x, point.y));

      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      if (drag.kind === "pan") {
        const dx = point.x - drag.lastX;
        const dy = point.y - drag.lastY;
        if (!drag.moved && Math.hypot(dx, dy) <= 2.5) return;
        drag.moved = true;
        drag.lastX = point.x;
        drag.lastY = point.y;
        const next = {
          ...currentView,
          originX: currentView.originX + dx,
          originY: currentView.originY + dy,
        };
        viewRef.current = next;
        setView(next);
        return;
      }

      if (drag.kind === "support") {
        const world = screenToWorld(currentView, point.x, point.y);
        const x = roundTo(world.x, 2);
        const y = roundTo(world.y, 2);
        const support = supportsRef.current.find((item) => item.id === drag.supportId);
        if (support && (x !== support.x || y !== support.y)) {
          onDragSupport(support.id, { x, y });
        }
        return;
      }

      const resolved = analysisRef.current.forces.find((force) => force.id === drag.forceId);
      const input = forcesRef.current.find((force) => force.id === drag.forceId);
      if (!resolved || !input) return;

      const world = screenToWorld(currentView, point.x, point.y);

      if (drag.kind === "point") {
        const x = roundTo(world.x, 2);
        const y = roundTo(world.y, 2);
        if (x !== input.x || y !== input.y) onDragForce(input.id, { x, y });
        return;
      }

      // Vector handle: the pointer offset from the application point defines F.
      const dx = world.x - resolved.x;
      const dy = world.y - resolved.y;
      let magnitudeN = Math.hypot(dx, dy) * currentView.forceScale;
      let angleDeg = normalizeDegrees(radiansToDegrees(Math.atan2(dy, dx)));

      if (event.shiftKey) {
        angleDeg = normalizeDegrees(Math.round(angleDeg / 15) * 15);
        const radians = degreesToRadians(angleDeg);
        magnitudeN = Math.max(
          0,
          (dx * Math.cos(radians) + dy * Math.sin(radians)) * currentView.forceScale,
        );
      }

      const isKilonewtons = input.unit === "kN";
      const minMagnitude = isKilonewtons ? 0.1 : 1;
      const magnitude = roundTo(
        Math.max(magnitudeN / (isKilonewtons ? 1000 : 1), minMagnitude),
        isKilonewtons ? 3 : 1,
      );
      const roundedAngle = roundTo(angleDeg, 1);

      const patch: ForcePatch = {};
      if (magnitude !== input.magnitude) patch.magnitude = magnitude;
      if (roundedAngle !== normalizeDegrees(input.angleDeg)) patch.angleDeg = roundedAngle;
      if (patch.magnitude !== undefined || patch.angleDeg !== undefined) {
        onDragForce(input.id, patch);
      }
    },
    [localPoint, onDragForce, onDragSupport, updateCursorReadout],
  );

  const endDrag = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      dragRef.current = null;
      setDragging(false);
      if (svgRef.current?.hasPointerCapture(event.pointerId)) {
        svgRef.current.releasePointerCapture(event.pointerId);
      }
      // A click on empty canvas (no pan movement) clears the selection.
      if (drag.kind === "pan" && !drag.moved && event.type === "pointerup") {
        onSelect(null);
        onSelectSupport(null);
      }
    },
    [onSelect, onSelectSupport],
  );

  const handlePointerLeave = useCallback(() => {
    if (!dragRef.current) updateCursorReadout(null);
  }, [updateCursorReadout]);

  // Draw the selected force last so its handles sit above every other vector.
  const resolvedById = new Map(analysis.forces.map((force) => [force.id, force]));
  const orderedForces = forces
    .flatMap((input, index) => {
      const resolved = resolvedById.get(input.id);
      return resolved ? [{ input, resolved, index }] : [];
    })
    .sort(
      (a, b) =>
        Number(a.resolved.id === selectedId) - Number(b.resolved.id === selectedId),
    );

  const reactions = equilibrium.reactions;
  const reactionMagnitudes = reactions
    ? reactions.flatMap((reaction) => [
        Math.abs(reaction.rx ?? 0),
        Math.abs(reaction.ry ?? 0),
      ])
    : [];
  const displayScale =
    view?.forceScale ?? chooseForceScale(analysis.forces, reactionMagnitudes);
  const summary = buildSummary(analysis, forces.length, supports.length, moments.length, equilibrium);

  let statusText = "Awaiting forces";
  let chipTone = "";
  if (supports.length > 0) {
    if (equilibrium.classification === "determinate") {
      statusText = reactions
        ? "Equilibrium · statically determinate · reactions solved"
        : "Equilibrium · statically determinate";
      chipTone = "is-zero";
    } else if (equilibrium.classification === "indeterminate") {
      statusText = `Statically indeterminate · ${equilibrium.redundancy} redundant · no unique reactions`;
      chipTone = "is-warn";
    } else if (equilibrium.classification === "unstable") {
      statusText = reactions
        ? "Unstable structure · reactions shown for current loads only"
        : "Unstable structure · no unique reactions";
      chipTone = "is-warn";
    } else {
      statusText = "Unsolvable · no reaction set satisfies equilibrium";
      chipTone = "is-danger";
    }
  } else if (forces.length > 0) {
    if (analysis.isZeroResultant) {
      statusText = analysis.isZeroMoment
        ? "R = 0 · Mz = 0 · equilibrium"
        : "R = 0 · pure couple";
      chipTone = "is-zero";
    } else {
      statusText = `R = ${formatForceAuto(analysis.resultantMagnitude)} ∠ ${formatNumber(analysis.resultantDirectionDeg ?? 0, 1)}°`;
    }
  } else if (moments.length > 0) {
    statusText = "Applied moment only · no supports";
    chipTone = "is-warn";
  }

  const showReactionLegend =
    reactions !== null &&
    reactions.some(
      (reaction) =>
        Math.hypot(reaction.rx ?? 0, reaction.ry ?? 0) > 1e-6 ||
        Math.abs(reaction.momentZ ?? 0) > 1e-6,
    );
  const showResultantLegend = forces.length > 0 && !analysis.isZeroResultant;
  const showMomentLegend = forces.length > 0 && !analysis.isZeroMoment;
  const hasCanvasContent = forces.length > 0 || supports.length > 0;

  return (
    <section className="ml-panel ml-canvas-panel" aria-labelledby="ml-canvas-heading">
      <header className="ml-canvas-head">
        <div className="ml-canvas-title">
          <span className="ml-canvas-icon">
            <Crosshair size={15} />
          </span>
          <div>
            <div className="section-kicker">PLOT · 2D</div>
            <h3 id="ml-canvas-heading">
              {supports.length > 0 ? "Force & reaction diagram" : "Force diagram"}
            </h3>
          </div>
        </div>
        <div className="ml-canvas-controls">
          <span
            className="ml-scale-chip"
            title="Vector scale: newtons represented by one grid division (loads and reactions)"
          >
            1 div = {formatForceScale(displayScale)}
          </span>
          <div className="ml-zoom-group">
            <button type="button" className="ml-icon-action" aria-label="Zoom out" title="Zoom out" onClick={() => zoomBy(0.8)}>
              <ZoomOut size={15} />
            </button>
            <button type="button" className="ml-icon-action" aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(1.25)}>
              <ZoomIn size={15} />
            </button>
            <button type="button" className="ml-fit-btn" title="Fit all loads, supports and reactions in view" onClick={fitToView}>
              <Scan size={14} />
              <span>Fit</span>
            </button>
          </div>
        </div>
      </header>

      <div ref={stageRef} className={`ml-canvas-stage ${dragging ? "is-dragging" : ""}`}>
        {svgReady && view && (
          <svg
            ref={svgRef}
            className="ml-canvas-svg"
            width={size.width}
            height={size.height}
            viewBox={`0 0 ${size.width} ${size.height}`}
            role="img"
            aria-label={summary}
            onPointerDown={beginPan}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={handlePointerLeave}
          >
            <CanvasGrid view={view} size={size} />
            <ResultantMarker analysis={analysis} view={view} size={size} />
            <SupportSymbols
              supports={equilibrium.supports}
              selectedSupportId={selectedSupportId}
              view={view}
              onSupportPointerDown={beginSupportDrag}
            />
            <ReactionLayer reactions={reactions} view={view} size={size} />
            {orderedForces.map(({ input, resolved, index }) => (
              <ForceVector
                key={input.id}
                force={resolved}
                label={`F${index + 1}`}
                magnitude={input.magnitude}
                unit={input.unit}
                color={forceColorAt(index)}
                view={view}
                size={size}
                selected={input.id === selectedId}
                onSelect={onSelect}
                onHandleDown={beginHandleDrag}
              />
            ))}
          </svg>
        )}

        <div className={`ml-canvas-chip ${chipTone}`} aria-hidden="true">
          <span className="ml-chip-dot" />
          {statusText}
        </div>

        <div className="ml-canvas-coords" aria-hidden="true">
          <span ref={cursorRef}>x — m  ·  y — m</span>
        </div>

        {!hasCanvasContent && (
          <div className="ml-canvas-empty" aria-hidden="true">
            <Crosshair size={22} />
            {moments.length > 0 ? (
              <>
                <strong>Applied moment only — no forces or supports</strong>
                <span>
                  Free moments are listed in the supports &amp; moments panel and equilibrium
                  results. Add a force or support to draw the diagram.
                </span>
              </>
            ) : (
              <>
                <strong>No loads or supports on the plane</strong>
                <span>Add a force or support from the tools panel, or load an example system.</span>
              </>
            )}
          </div>
        )}
      </div>

      <footer className="ml-canvas-foot">
        <div className="ml-legend">
          {forces.map((force, index) => (
            <span
              key={force.id}
              className={`ml-legend-item ${force.id === selectedId ? "is-active" : ""}`}
            >
              <i style={{ background: forceColorAt(index) }} />
              F{index + 1}
            </span>
          ))}
          {equilibrium.supports.map((support) => (
            <span
              key={support.id}
              className={`ml-legend-item ${support.id === selectedSupportId ? "is-active" : ""}`}
            >
              <i style={{ background: SUPPORT_COLOR }} />
              {support.letter} ({support.type})
            </span>
          ))}
          {showReactionLegend && (
            <span className="ml-legend-item">
              <i className="is-dashed" style={{ background: REACTION_COLOR }} />
              Reactions (calculated)
            </span>
          )}
          {showResultantLegend && (
            <span className="ml-legend-item">
              <i style={{ background: RESULTANT_COLOR }} />
              R (free vector at O)
            </span>
          )}
          {showMomentLegend && (
            <span className="ml-legend-item">
              <i style={{ background: MOMENT_COLOR }} />
              M<sub>z</sub> sense
            </span>
          )}
        </div>
        <span className="ml-canvas-hint">
          Drag background to pan · Scroll to zoom · Drag selected handles to edit · Drag supports to
          move · Hold Shift to snap force direction to 15°
        </span>
      </footer>
    </section>
  );
}
