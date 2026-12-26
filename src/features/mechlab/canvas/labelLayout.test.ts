import { describe, expect, it } from "vitest";
import {
  analyzeDistributedLoads,
  type DistributedLoadInput,
} from "../engine/distributedLoads";
import {
  analyzeEquilibrium,
  type AppliedMoment,
  type SupportInput,
} from "../engine/equilibrium";
import { analyzeForceSystem, type ForceInput } from "../engine/statics";
import { formatMomentAuto } from "../lib/format";
import { getEquilibriumPreset } from "../model/equilibriumPresets";
import { gridLabelSpecs } from "./CanvasGrid";
import { computeFitView, type CanvasSize, type CanvasView } from "./canvasMath";
import {
  LABEL_SAFE_PADDING,
  boxesOverlap,
  buildLabelRequests,
  labelPriority,
  layoutLabels,
  measureTextWidth,
  overlayObstacleBoxes,
  type LabelBox,
  type LabelRequest,
} from "./labelLayout";

const SIZE: CanvasSize = { width: 760, height: 520 };
const VIEW: CanvasView = { pxPerMeter: 60, originX: 380, originY: 320, forceScale: 10000 };

function makeRequest(
  overrides: Partial<LabelRequest> & Pick<LabelRequest, "id">,
): LabelRequest {
  return {
    kind: "force",
    priority: labelPriority("force"),
    name: "F1",
    detail: "10 kN ∠ 0°",
    nameClass: "ml-vector-name",
    detailClass: "ml-vector-detail",
    fontSize: 11,
    detailFontSize: 9.5,
    lineHeight: 11.5,
    anchor: { x: 90, y: 92 },
    preferred: [{ x: 100, y: 100, anchor: "start" }],
    ...overrides,
  };
}

describe("layoutLabels", () => {
  it("places labels deterministically at their preferred positions when clear", () => {
    const requests = [
      makeRequest({ id: "a", preferred: [{ x: 100, y: 80, anchor: "start" }] }),
      makeRequest({
        id: "b",
        kind: "grid",
        priority: labelPriority("grid"),
        preferred: [{ x: 400, y: 300, anchor: "middle" }],
      }),
    ];
    const first = layoutLabels(requests, SIZE);
    const second = layoutLabels([...requests].reverse(), SIZE);
    expect(first.map((label) => [label.id, label.box, label.placement])).toEqual(
      second.map((label) => [label.id, label.box, label.placement]),
    );
    const byId = new Map(first.map((label) => [label.id, label]));
    expect(byId.get("a")?.placement).toEqual({ x: 100, y: 80, anchor: "start" });
    expect(byId.get("a")?.displaced).toBe(false);
    expect(byId.get("a")?.leader).toBeNull();
  });

  it("keeps higher-priority labels put and moves collisions away with a leader", () => {
    const preferred = { x: 180, y: 140, anchor: "middle" as const };
    const high = makeRequest({
      id: "high",
      priority: 1,
      preferred: [preferred],
      anchor: { x: 180, y: 180 },
    });
    const low = makeRequest({
      id: "low",
      priority: 7,
      preferred: [preferred],
      anchor: { x: 180, y: 180 },
    });
    const placed = layoutLabels([low, high], SIZE);
    const highPlaced = placed.find((label) => label.id === "high");
    const lowPlaced = placed.find((label) => label.id === "low");
    expect(highPlaced).toBeDefined();
    expect(lowPlaced).toBeDefined();
    if (!highPlaced || !lowPlaced) return;
    expect(highPlaced.placement).toEqual(preferred);
    expect(lowPlaced.displaced).toBe(true);
    expect(lowPlaced.leader).not.toBeNull();
    expect(boxesOverlap(highPlaced.box, lowPlaced.box)).toBe(false);
    for (const label of placed) {
      expect(label.box.x).toBeGreaterThanOrEqual(LABEL_SAFE_PADDING - 1e-9);
      expect(label.box.y).toBeGreaterThanOrEqual(LABEL_SAFE_PADDING - 1e-9);
      expect(label.box.x + label.box.width).toBeLessThanOrEqual(
        SIZE.width - LABEL_SAFE_PADDING + 1e-9,
      );
      expect(label.box.y + label.box.height).toBeLessThanOrEqual(
        SIZE.height - LABEL_SAFE_PADDING + 1e-9,
      );
    }
  });

  it("clamps labels near the edges inside safe padding and connects them with a leader", () => {
    const placed = layoutLabels(
      [
        makeRequest({
          id: "edge",
          preferred: [{ x: 4, y: 4, anchor: "start" }],
          anchor: { x: 4, y: 4 },
        }),
      ],
      SIZE,
    );
    expect(placed).toHaveLength(1);
    const [label] = placed;
    expect(label.box.x).toBeGreaterThanOrEqual(LABEL_SAFE_PADDING);
    expect(label.box.y).toBeGreaterThanOrEqual(LABEL_SAFE_PADDING);
    expect(label.leader).not.toBeNull();
  });

  it("avoids fixed obstacles such as grid labels", () => {
    const preferred = { x: 240, y: 200, anchor: "start" as const };
    const obstacle = { x: 230, y: 180, width: 120, height: 40 };
    const placed = layoutLabels(
      [makeRequest({ id: "label", preferred: [preferred] })],
      SIZE,
      [obstacle],
    );
    const [label] = placed;
    expect(boxesOverlap(label.box, obstacle)).toBe(false);
    expect(label.displaced).toBe(true);
  });

  it("produces no overlaps in a crowded cluster", () => {
    const requests = Array.from({ length: 6 }, (_, index) =>
      makeRequest({
        id: `label-${index}`,
        priority: index % 3,
        name: `F${index + 1}`,
        preferred: [
          {
            x: 200 + (index % 4) * 6,
            y: 160 + Math.floor(index / 4) * 5,
            anchor: "start",
          },
        ],
        anchor: { x: 200, y: 170 },
      }),
    );
    const placed = layoutLabels(requests, SIZE);
    expect(placed).toHaveLength(requests.length);
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        expect(boxesOverlap(placed[i].box, placed[j].box)).toBe(false);
      }
    }
  });

  it("falls back to the least-bad placement when every candidate is blocked", () => {
    const size: CanvasSize = { width: 240, height: 180 };
    const obstacle: LabelBox = { x: 0, y: 0, width: size.width, height: size.height };
    const anchor = { x: 120, y: 90 };
    const placed = layoutLabels(
      [
        makeRequest({
          id: "blocked",
          preferred: [{ x: 8, y: 8, anchor: "start" }],
          anchor,
        }),
      ],
      size,
      [obstacle],
    );
    expect(placed).toHaveLength(1);
    const [label] = placed;
    expect(label.displaced).toBe(true);
    expect(label.box.x).toBeGreaterThanOrEqual(LABEL_SAFE_PADDING - 1e-9);
    expect(label.box.y).toBeGreaterThanOrEqual(LABEL_SAFE_PADDING - 1e-9);
    expect(label.box.x + label.box.width).toBeLessThanOrEqual(
      size.width - LABEL_SAFE_PADDING + 1e-9,
    );
    expect(label.box.y + label.box.height).toBeLessThanOrEqual(
      size.height - LABEL_SAFE_PADDING + 1e-9,
    );
    const dx =
      anchor.x < label.box.x
        ? label.box.x - anchor.x
        : anchor.x > label.box.x + label.box.width
          ? anchor.x - (label.box.x + label.box.width)
          : 0;
    const dy =
      anchor.y < label.box.y
        ? label.box.y - anchor.y
        : anchor.y > label.box.y + label.box.height
          ? anchor.y - (label.box.y + label.box.height)
          : 0;
    expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(13);
  });
});

describe("labelPriority", () => {
  it("orders selected items, forces, reactions, resultant, supports, distributed and grid", () => {
    expect(labelPriority("force", true)).toBeLessThan(labelPriority("force"));
    expect(labelPriority("force")).toBeLessThan(labelPriority("reaction"));
    expect(labelPriority("reaction")).toBeLessThan(labelPriority("resultant"));
    expect(labelPriority("resultant")).toBeLessThan(labelPriority("resultant-moment"));
    expect(labelPriority("resultant-moment")).toBeLessThan(labelPriority("support"));
    expect(labelPriority("support")).toBeLessThan(labelPriority("distributed"));
    expect(labelPriority("distributed")).toBeLessThan(labelPriority("grid"));
  });
});

describe("measureTextWidth", () => {
  it("grows with content length, font size and bold weight", () => {
    expect(measureTextWidth("F1", 11)).toBeGreaterThan(0);
    expect(measureTextWidth("F100", 11)).toBeGreaterThan(measureTextWidth("F1", 11));
    expect(measureTextWidth("F1", 22)).toBeGreaterThan(measureTextWidth("F1", 11));
    expect(measureTextWidth("F1", 11, true)).toBeGreaterThan(measureTextWidth("F1", 11));
  });
});

interface BuildOptions {
  forces?: ForceInput[];
  supports?: SupportInput[];
  moments?: AppliedMoment[];
  distributedLoads?: DistributedLoadInput[];
  selectedId?: string | null;
  selectedSupportId?: string | null;
  selectedDistributedId?: string | null;
}

function build(options: BuildOptions): LabelRequest[] {
  const forces = options.forces ?? [];
  const supports = options.supports ?? [];
  const distributedLoads = options.distributedLoads ?? [];
  const analysis = analyzeForceSystem(forces, analyzeDistributedLoads(distributedLoads).loads);
  const equilibrium = analyzeEquilibrium({
    supports,
    forces,
    moments: options.moments,
    distributedLoads,
  });
  return buildLabelRequests({
    forces,
    analysis,
    equilibrium,
    view: VIEW,
    size: SIZE,
    selectedId: options.selectedId ?? null,
    selectedSupportId: options.selectedSupportId ?? null,
    selectedDistributedId: options.selectedDistributedId ?? null,
    senseCcw: "CCW",
    senseCw: "CW",
  });
}

const downForce: ForceInput = {
  id: "f1",
  magnitude: 10,
  unit: "kN",
  angleDeg: 270,
  x: 2,
  y: 0,
};

describe("buildLabelRequests", () => {
  it("skips reactions when no unique reaction set exists and never draws applied moments", () => {
    const equilibrium = analyzeEquilibrium({
      supports: [],
      forces: [downForce],
      moments: [{ id: "m1", magnitudeNm: 5000 }],
    });
    expect(equilibrium.reactions).toBeNull();
    const requests = build({ forces: [downForce] });
    expect(requests.some((request) => request.kind === "reaction")).toBe(false);
    expect(requests.some((request) => request.kind === "reaction-moment")).toBe(false);
    expect(requests.some((request) => request.id.startsWith("moment"))).toBe(false);

    const onlyMoment = build({ moments: [{ id: "m1", magnitudeNm: 5000 }] });
    expect(onlyMoment).toHaveLength(0);
  });

  it("labels force magnitude and angle on the force request", () => {
    const requests = build({ forces: [downForce] });
    const force = requests.find((request) => request.id === "force:f1");
    expect(force).toBeDefined();
    expect(force?.name).toBe("F1");
    expect(force?.detail).toBe("10 kN ∠ 270°");
    expect(force?.cssVars?.["--force-color"]).toBeTruthy();
  });

  it("emits pin and roller reactions with values only for non-zero components", () => {
    const supports: SupportInput[] = [
      { id: "s1", type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 },
      { id: "s2", type: "roller", x: 6, y: 0, surfaceAngleDeg: 0 },
    ];
    const forces: ForceInput[] = [
      { id: "f1", magnitude: 12, unit: "kN", angleDeg: 270, x: 2, y: 0 },
      { id: "f2", magnitude: 18, unit: "kN", angleDeg: 270, x: 4, y: 0 },
    ];
    const requests = build({ supports, forces });
    const byId = new Map(requests.map((request) => [request.id, request]));

    expect(byId.get("reaction:s1:ry")?.name).toBe("A·Ry");
    expect(byId.get("reaction:s1:ry")?.detail).toBe("+14.000 kN");
    expect(byId.has("reaction:s1:rx")).toBe(false);

    expect(byId.get("reaction:s2:rn")?.name).toBe("B·Rn");
    expect(byId.get("reaction:s2:rn")?.detail).toBe("+16.000 kN");
    expect(byId.has("reaction:s2:rx")).toBe(false);
    expect(byId.has("reaction:s2:ry")).toBe(false);
    expect(requests.some((request) => request.kind === "reaction-moment")).toBe(false);
  });

  it("formats sub-kN reaction labels with a sign and N units like the panel", () => {
    const supports: SupportInput[] = [
      { id: "s1", type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 },
    ];
    const positive = build({
      supports,
      forces: [{ id: "f1", magnitude: 500, unit: "N", angleDeg: 180, x: 1, y: 0 }],
    });
    expect(
      new Map(positive.map((request) => [request.id, request])).get("reaction:s1:rx")
        ?.detail,
    ).toBe("+500.00 N");

    const negative = build({
      supports,
      forces: [{ id: "f1", magnitude: 500, unit: "N", angleDeg: 0, x: 1, y: 0 }],
    });
    expect(
      new Map(negative.map((request) => [request.id, request])).get("reaction:s1:rx")
        ?.detail,
    ).toBe("−500.00 N");
  });

  it("labels fixed-support reaction moments with magnitude and sense", () => {
    const supports: SupportInput[] = [
      { id: "s1", type: "fixed", x: 0, y: 0, surfaceAngleDeg: 0 },
    ];
    const requests = build({ supports, forces: [downForce] });
    const byId = new Map(requests.map((request) => [request.id, request]));
    expect(byId.get("reaction:s1:ry")?.detail).toBe("+10.000 kN");
    expect(byId.has("reaction:s1:rx")).toBe(false);

    const reactionMoment = byId.get("reaction:s1:mz");
    expect(reactionMoment?.name).toBe("A·Mz");
    expect(reactionMoment?.detail).toBe(`${formatMomentAuto(20000)} CCW`);
    expect(reactionMoment?.detail).toContain("kN·m");
    expect(reactionMoment?.groupClass).toBe("ml-reaction-moment");

    const resultantMoment = byId.get("resultant:mz");
    expect(resultantMoment?.name).toBe("Mz");
    expect(resultantMoment?.detail).toBe(`${formatMomentAuto(-20000)} CW`);
    expect(byId.get("resultant")?.name).toBe("R");
  });

  it("labels distributed loads and only shows endpoint values on wide segments", () => {
    const longLoad: DistributedLoadInput = {
      id: "d1",
      x1: 0,
      x2: 6,
      w1: 2,
      w2: 2,
      unit: "kN/m",
      angleDeg: 270,
    };
    const longRequests = build({ distributedLoads: [longLoad] });
    const longById = new Map(longRequests.map((request) => [request.id, request]));
    expect(longById.get("distributed:d1:name")?.name).toBe("D1");
    expect(longById.get("distributed:d1:start")?.name).toBe("2 kN/m");
    expect(longById.get("distributed:d1:end")?.name).toBe("2 kN/m");
    expect(longById.get("distributed:d1:name")?.cssVars?.["--dl-color"]).toBeTruthy();

    const shortRequests = build({
      distributedLoads: [{ ...longLoad, x2: 1 }],
    });
    expect(shortRequests.some((request) => request.id === "distributed:d1:name")).toBe(true);
    expect(shortRequests.some((request) => request.id === "distributed:d1:start")).toBe(false);
    expect(shortRequests.some((request) => request.id === "distributed:d1:end")).toBe(false);
  });

  it("boosts selected forces, supports and distributed loads to the top priority", () => {
    const supports: SupportInput[] = [
      { id: "s1", type: "pin", x: 0, y: 0, surfaceAngleDeg: 0 },
      { id: "s2", type: "roller", x: 6, y: 0, surfaceAngleDeg: 0 },
    ];
    const forces: ForceInput[] = [
      { id: "f1", magnitude: 10, unit: "kN", angleDeg: 270, x: 2, y: 0 },
      { id: "f2", magnitude: 5, unit: "kN", angleDeg: 270, x: 4, y: 0 },
    ];
    const distributedLoads: DistributedLoadInput[] = [
      { id: "d1", x1: 0, x2: 6, w1: 1, w2: 1, unit: "kN/m", angleDeg: 270 },
    ];
    const requests = build({
      supports,
      forces,
      distributedLoads,
      selectedId: "f1",
      selectedSupportId: "s1",
      selectedDistributedId: "d1",
    });
    const byId = new Map(requests.map((request) => [request.id, request]));
    expect(byId.get("force:f1")?.priority).toBe(0);
    expect(byId.get("force:f1")?.selected).toBe(true);
    expect(byId.get("support:s1")?.priority).toBe(0);
    expect(byId.get("distributed:d1:name")?.priority).toBe(0);
    expect(byId.get("force:f2")?.priority).toBe(1);
    expect(byId.get("support:s2")?.priority).toBe(5);
  });
});

const CROWDED_SIZES: CanvasSize[] = [
  { width: 356, height: 370 },
  { width: 724, height: 600 },
];
const CROWDED_PRESETS = ["simply-supported", "cantilever-fixed"] as const;
const OVERLAY_STATUSES: readonly [statusText: string, isRtl: boolean][] = [
  ["Equilibrium · statically determinate · reactions solved", false],
  ["اتزان · محدد استاتيكياً · حُلّت ردود الفعل", true],
];

function presetScene(presetId: string) {
  const preset = getEquilibriumPreset(presetId);
  if (!preset) throw new Error(`Unknown preset ${presetId}`);
  const forces: ForceInput[] = preset.forces.map((force, index) => ({
    id: `f${index + 1}`,
    ...force,
  }));
  const supports: SupportInput[] = preset.supports.map((support, index) => ({
    id: `s${index + 1}`,
    ...support,
  }));
  const moments: AppliedMoment[] = preset.moments.map((moment, index) => ({
    id: `m${index + 1}`,
    ...moment,
  }));
  const analysis = analyzeForceSystem(forces, []);
  const equilibrium = analyzeEquilibrium({ supports, forces, moments });
  return { forces, supports, moments, analysis, equilibrium };
}

/** Mirrors StaticsCanvas' fit computation so tests exercise the live views. */
function presetFitView(
  scene: ReturnType<typeof presetScene>,
  size: CanvasSize,
): CanvasView {
  const { analysis, equilibrium, supports } = scene;
  const resultant = analysis.isZeroResultant ? null : { rx: analysis.rx, ry: analysis.ry };
  const reactions = equilibrium.reactions ?? [];
  const vectors = reactions.flatMap((reaction) => {
    if (reaction.type === "roller") {
      return [
        { x: reaction.x, y: reaction.y, fx: reaction.rx ?? 0, fy: reaction.ry ?? 0 },
      ];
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
  return computeFitView(analysis.forces, resultant, size, {
    points: supports.map((support) => ({ x: support.x, y: support.y })),
    vectors,
    magnitudes,
    distributed: equilibrium.distributedLoads,
  });
}

function presetLabels(
  scene: ReturnType<typeof presetScene>,
  view: CanvasView,
  size: CanvasSize,
): LabelRequest[] {
  return buildLabelRequests({
    forces: scene.forces,
    analysis: scene.analysis,
    equilibrium: scene.equilibrium,
    view,
    size,
    selectedId: null,
    selectedSupportId: null,
    selectedDistributedId: null,
    senseCcw: "CCW",
    senseCw: "CW",
  });
}

describe("gridLabelSpecs overlay avoidance", () => {
  for (const presetId of CROWDED_PRESETS) {
    for (const size of CROWDED_SIZES) {
      it(`removes any grid label overlapping an overlay for ${presetId} at ${size.width}×${size.height}`, () => {
        const scene = presetScene(presetId);
        const view = presetFitView(scene, size);
        for (const [statusText, isRtl] of OVERLAY_STATUSES) {
          const overlays = overlayObstacleBoxes(size, statusText, isRtl);
          const specs = gridLabelSpecs(view, size, overlays);
          for (const spec of specs) {
            for (const overlay of overlays) {
              expect(
                boxesOverlap(spec.box, overlay),
                `${spec.id} overlaps overlay (${isRtl ? "rtl" : "ltr"})`,
              ).toBe(false);
            }
          }
        }
      });
    }
  }

  it("filters at least one grid label that would sit under an overlay when crowded", () => {
    const size = CROWDED_SIZES[0];
    const view = presetFitView(presetScene("simply-supported"), size);
    const overlays = overlayObstacleBoxes(size, OVERLAY_STATUSES[0][0], false);
    const unfiltered = gridLabelSpecs(view, size);
    expect(
      unfiltered.some((spec) =>
        overlays.some((overlay) => boxesOverlap(spec.box, overlay)),
      ),
    ).toBe(true);
  });
});

describe("layoutLabels with inflated grid and overlay boxes", () => {
  for (const presetId of CROWDED_PRESETS) {
    for (const size of CROWDED_SIZES) {
      it(`keeps labels clear of grid, overlays and each other for ${presetId} at ${size.width}×${size.height}`, () => {
        const scene = presetScene(presetId);
        const view = presetFitView(scene, size);
        const requests = presetLabels(scene, view, size);
        for (const [statusText, isRtl] of OVERLAY_STATUSES) {
          const overlays = overlayObstacleBoxes(size, statusText, isRtl);
          const gridBoxes = gridLabelSpecs(view, size, overlays).map((spec) => spec.box);
          const obstacles = [...gridBoxes, ...overlays];
          const placed = layoutLabels(requests, size, obstacles);
          expect(placed).toHaveLength(requests.length);
          for (const label of placed) {
            for (const obstacle of obstacles) {
              expect(
                boxesOverlap(label.box, obstacle),
                `${label.id} overlaps a grid or overlay box (${isRtl ? "rtl" : "ltr"})`,
              ).toBe(false);
            }
          }
          for (let i = 0; i < placed.length; i += 1) {
            for (let j = i + 1; j < placed.length; j += 1) {
              expect(
                boxesOverlap(placed[i].box, placed[j].box),
                `${placed[i].id} overlaps ${placed[j].id} (${isRtl ? "rtl" : "ltr"})`,
              ).toBe(false);
            }
          }
        }
      });
    }
  }
});
