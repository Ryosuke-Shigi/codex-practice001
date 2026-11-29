export type CarouselLayoutInput = {
    readonly count: number;
    readonly stage: { readonly width: number; readonly height: number };
    readonly ellipse: { readonly radiusX: number; readonly radiusY: number; readonly centerY: number };
    readonly ballDiameter: number;
    readonly minHitSize: number;
    readonly focusSpace: number;
    readonly edgeSpace: number;
    /** ステージ左上を原点とする矢印の矩形です。寸法と座標の単位はCSS pxです。 */
    readonly arrows: readonly {
        readonly x: number;
        readonly y: number;
        readonly width: number;
        readonly height: number;
    }[];
};

type Ellipse = CarouselLayoutInput['ellipse'];
type Arrow = CarouselLayoutInput['arrows'][number];
type Point = { readonly x: number; readonly y: number };
type SampleName = 'center' | 'left' | 'right' | 'above' | 'below';
type Blocker = { readonly kind: 'ball' | 'arrow'; readonly index: number };

type LayoutIssue = {
    readonly kind: 'blocked-point';
    readonly slot: number;
    readonly point: SampleName;
    readonly blocker: Blocker;
    readonly residualPx: number;
    readonly reachableAtBaseline: boolean;
} | {
    readonly kind: 'outside-stage';
    readonly target: Blocker;
    readonly area: 'hit' | 'focus';
    readonly residualPx: number;
};

type Knot = { readonly angle: number; readonly mappedAngle: number; readonly slope: number };

export type CarouselLayoutPlan = Ellipse & {
    readonly knots: readonly Knot[];
    readonly issues: readonly LayoutIssue[];
};

type Slot = {
    readonly index: number;
    readonly angle: number;
    readonly depth: number;
    readonly zIndex: number;
    readonly visibleRadius: number;
    readonly hitRadius: number;
};

type PositionedSlot = Slot & Point;

const turn = 2 * Math.PI;
const sideAngle = Math.PI / 2;
const positionClearance = 1;
const minimumHorizontalStep = 0.001;
const packingPasses = 6;
// CSSの矢印の上下余白と同じ、outline 3pxとoutline-offset 4pxの合計です。
const arrowFocusSpace = 7;

export function createCarouselLayout(input: CarouselLayoutInput): CarouselLayoutPlan | null {
    const { count, stage, ellipse } = input;
    if (!Number.isInteger(count) || count < 1
        || !Number.isFinite(stage.width) || stage.width <= 0
        || !Number.isFinite(stage.height) || stage.height <= 0) {
        return null;
    }

    const slots = Array.from({ length: count }, (_, index) => {
        const angle = turn * index / count;
        const { depth, scale, zIndex } = getCarouselSphereAppearance(angle);
        const visibleRadius = input.ballDiameter * scale / 2;
        return { index, angle, depth, zIndex, visibleRadius, hitRadius: Math.max(input.minHitSize / 2, visibleRadius) };
    });
    const baseline: Orbit = count === 1
        ? { radiusX: 0, radiusY: 0, centerY: stage.height / 2, knots: [] }
        : { ...ellipse, knots: [] };
    const baselineIssues = evaluateLayout(input, slots, baseline);
    if (count === 1) {
        return { ...baseline, issues: baselineIssues };
    }

    const candidate = planOrbit(input, slots);
    const candidateIssues = evaluateLayout(input, slots, candidate);
    const tolerance = Number.EPSILON * Math.max(stage.width, stage.height);
    const causesRegression = candidateIssues.some((issue) => {
        if (issue.kind === 'blocked-point') {
            return issue.reachableAtBaseline;
        }

        const earlierIssue = baselineIssues.find((earlier) => earlier.kind === 'outside-stage'
            && earlier.target.kind === issue.target.kind && earlier.target.index === issue.target.index
            && earlier.area === issue.area);
        return issue.residualPx > (earlierIssue?.residualPx ?? 0) + tolerance;
    });

    // 元の配置で押せた点や収まっていた操作領域を失う補正は採用しません。
    return causesRegression ? { ...baseline, issues: baselineIssues } : { ...candidate, issues: candidateIssues };
}

function planOrbit(input: CarouselLayoutInput, slots: readonly Slot[]): Orbit {
    const provisional = planAtRadius(input, slots, input.ellipse.radiusX);
    const radiusX = radiusBesideArrows(input, provisional, slots);
    return radiusX < provisional.radiusX ? planAtRadius(input, slots, radiusX) : provisional;
}

function planAtRadius(input: CarouselLayoutInput, slots: readonly Slot[], radiusX: number): Orbit {
    const { count, ellipse } = input;
    // 左右対称に配置し、同じ横位置に来る手前と奥の球は角度順に並べます。
    const halfOrbit = slots.slice(1, Math.ceil(count / 2)).sort((first, second) => {
        const firstRank = Math.min(2 * first.index, count - 2 * first.index);
        const secondRank = Math.min(2 * second.index, count - 2 * second.index);
        return firstRank - secondRank || first.index - second.index;
    });
    const anchors = count % 2 === 0 ? [slots[0], slots[count / 2]] : [slots[0]];
    const positions = packHalfOrbit(halfOrbit, anchors, radiusX, ellipse.radiusY, count);

    const mappedAngles = new Map([[0, 0], [sideAngle, sideAngle], [Math.PI, Math.PI]]);
    halfOrbit.forEach((slot, index) => {
        if (slot.index * 4 !== count) {
            const acuteAngle = Math.asin(Math.min(1, Math.max(0, positions[index] / radiusX)));
            const mapped = slot.angle <= sideAngle ? acuteAngle : Math.PI - acuteAngle;
            mappedAngles.set(slot.angle, radiusX === 0 ? slot.angle : mapped);
        }
    });
    const knots = buildKnots(Array.from(mappedAngles).sort(([first], [second]) => first - second));

    return { ...ellipse, radiusX, knots };
}

function radiusBesideArrows(input: CarouselLayoutInput, provisional: Orbit, slots: readonly Slot[]): number {
    const { radiusX, centerY } = provisional;
    const { count, stage, arrows, edgeSpace } = input;
    if (radiusX <= 0 || arrows.length === 0) {
        return radiusX;
    }

    const stageCenter = stage.width / 2;
    const projected = slots.filter((slot) => slot.index !== 0 && slot.index * 2 !== count).map((slot) => ({
        slot, point: pointOnCarouselLayout(provisional, slot.angle),
    }));
    let reduction = 0;

    // 仮配置した操作点が矢印に近づいた分だけ横半径を縮めます。
    for (const arrow of arrows) {
        if (arrow.width <= 0 || arrow.height <= 0) {
            continue;
        }
        const direction = arrow.x + arrow.width / 2 < stageCenter ? -1 : 1;
        const nearEdge = direction < 0 ? stageCenter - (arrow.x + arrow.width) : arrow.x - stageCenter;
        for (const { slot, point } of projected) {
            const outwardX = direction * point.x;
            if (outwardX <= 0) {
                continue;
            }
            const normalizedX = outwardX / radiusX;
            for (const [, dx, dy] of slotSamples(slot)) {
                const sampleY = centerY + point.y + dy;
                const verticalGap = Math.max(0, arrow.y - sampleY, sampleY - (arrow.y + arrow.height));
                const weight = Math.max(0, 1 - verticalGap / Math.max(1, edgeSpace));
                const intrusion = Math.max(0, outwardX + direction * dx - nearEdge + positionClearance);
                reduction = Math.max(reduction, Math.min(radiusX, intrusion / normalizedX) * weight);
            }
        }
    }
    return radiusX - reduction;
}

function packHalfOrbit(slots: readonly Slot[], anchors: readonly Slot[], radiusX: number, radiusY: number, count: number) {
    const original = slots.map((slot) => radiusX * Math.sin(slot.angle));
    if (original.length === 0 || radiusX === 0) {
        return original;
    }

    const last = slots.length - 1;
    const hasSideSlot = slots[last].index * 4 === count;
    const sideLimit = hasSideSlot ? radiusX : Math.max(0, radiusX - minimumHorizontalStep);
    let positions = original;
    for (let pass = 0; pass < packingPasses; pass += 1) {
        // 横位置から楕円上へ戻した高さで、操作点を覆わない間隔を再計算します。
        const heights = slots.map((slot, index) => {
            const normalizedX = Math.min(1, positions[index] / radiusX);
            return Math.sign(slot.depth) * radiusY * Math.sqrt(1 - normalizedX * normalizedX);
        });
        const lowerBounds = slots.map((slot, index) => Math.max(
            (slot.hitRadius + slot.visibleRadius / 2 + positionClearance) / 2,
            ...anchors.map((anchor) => requiredGap(slot, anchor, heights[index] - radiusY * anchor.depth)),
        ));
        const gaps = slots.map((slot, index) => slots.map((other, next) => (
            next > index ? requiredGap(slot, other, heights[next] - heights[index]) : 0
        )));
        positions = fitHorizontalPositions(original, lowerBounds, gaps, sideLimit, hasSideSlot);
    }
    return positions;
}

function requiredGap(first: Slot, second: Slot, deltaY: number): number {
    const coverFirst = second.hitRadius + first.visibleRadius / 2;
    const coverSecond = first.hitRadius + second.visibleRadius / 2;
    const clearance = (first.zIndex === second.zIndex ? Math.max(coverFirst, coverSecond)
        : first.zIndex > second.zIndex ? coverSecond : coverFirst) + positionClearance;
    return Math.max(minimumHorizontalStep, Math.sqrt(Math.max(0, clearance ** 2 - deltaY ** 2)));
}

function fitHorizontalPositions(
    original: readonly number[], lowerBounds: readonly number[], gaps: readonly (readonly number[])[],
    limit: number, fixedLast: boolean,
): number[] {
    const required: number[] = [];
    const last = original.length - 1;
    for (let index = 0; index <= last; index += 1) {
        required.push(Math.max(lowerBounds[index], ...required.map((x, before) => x + gaps[before][index])));
    }

    // 幅が不足する場合も座標を潰さず、最終位置で未達の操作点を別に評価します。
    const fit = Math.min(1, limit / required[last]);
    const upperBounds = Array<number>(original.length).fill(limit);
    for (let index = last - 1; index >= 0; index -= 1) {
        for (let after = index + 1; after <= last; after += 1) {
            upperBounds[index] = Math.min(upperBounds[index], upperBounds[after] - fit * gaps[index][after]);
        }
    }

    const positions: number[] = [];
    for (let index = 0; index <= last; index += 1) {
        const lower = Math.max(fit * lowerBounds[index], ...positions.map((x, before) => x + fit * gaps[before][index]));
        positions.push(fixedLast && index === last ? limit : Math.max(lower, Math.min(original[index], upperBounds[index])));
    }
    return positions;
}

function buildKnots(points: readonly [number, number][]): Knot[] {
    const widths = points.slice(1).map(([angle], index) => angle - points[index][0]);
    const slopes = widths.map((width, index) => (points[index + 1][1] - points[index][1]) / width);
    return points.map(([angle, mappedAngle], index) => {
        const previous = slopes[index - 1];
        const next = slopes[index];
        if (index === 0 || index === points.length - 1) {
            return { angle, mappedAngle, slope: previous ?? next };
        }
        const leftWeight = widths[index] * 2 + widths[index - 1];
        const rightWeight = widths[index - 1] * 2 + widths[index];
        const slope = previous > 0 && next > 0
            ? (leftWeight + rightWeight) / (leftWeight / previous + rightWeight / next)
            : 0;
        return { angle, mappedAngle, slope };
    });
}

type Orbit = Ellipse & { readonly knots: readonly Knot[] };

export function pointOnCarouselLayout(plan: Orbit, relativeAngle: number): Point {
    if (plan.radiusX === 0 && plan.radiusY === 0) {
        return { x: 0, y: 0 };
    }
    if (plan.knots.length === 0) {
        return { x: plan.radiusX * Math.sin(relativeAngle), y: plan.radiusY * Math.cos(relativeAngle) };
    }

    const angle = ((relativeAngle % turn) + turn) % turn;
    const reflected = angle > Math.PI;
    const mapped = interpolateAngle(plan.knots, reflected ? turn - angle : angle);
    return { x: (reflected ? -1 : 1) * plan.radiusX * Math.sin(mapped), y: plan.radiusY * Math.cos(mapped) };
}

function interpolateAngle(knots: readonly Knot[], angle: number): number {
    let lower = 0;
    let upper = knots.length - 1;
    while (upper - lower > 1) {
        const next = Math.floor((lower + upper) / 2);
        if (knots[next].angle <= angle) {
            lower = next;
        } else {
            upper = next;
        }
    }

    // 単調な三次エルミート補間で、区間の境界でも角速度をつなぎます。
    const from = knots[lower];
    const to = knots[upper];
    const width = to.angle - from.angle;
    const t = (angle - from.angle) / width;
    const delta = to.mappedAngle - from.mappedAngle;
    return from.mappedAngle + t * t * (3 - 2 * t) * delta
        + width * t * (1 - t) * ((1 - t) * from.slope - t * to.slope);
}

function slotSamples(slot: Slot): readonly [SampleName, number, number][] {
    const radius = slot.visibleRadius / 2;
    return [['center', 0, 0], ['left', -radius, 0], ['right', radius, 0], ['above', 0, -radius], ['below', 0, radius]];
}

function evaluateLayout(input: CarouselLayoutInput, slots: readonly Slot[], layout: Orbit): LayoutIssue[] {
    const { ellipse, stage, arrows, focusSpace } = input;
    const middle = stage.width / 2;
    const baseline = slots.map((slot) => ({
        ...slot,
        x: middle + ellipse.radiusX * Math.sin(slot.angle),
        y: ellipse.centerY + ellipse.radiusY * slot.depth,
    }));
    const positioned = slots.map((slot) => {
        const { x, y } = pointOnCarouselLayout(layout, slot.angle);
        return { ...slot, x: middle + x, y: layout.centerY + y };
    });
    const issues: LayoutIssue[] = [];

    for (const slot of positioned) {
        const original = baseline[slot.index];
        const upper = positioned.filter((other) => other.index !== slot.index && other.zIndex >= slot.zIndex);
        const originalUpper = upper.map((other) => baseline[other.index]);
        for (const [name, dx, dy] of slotSamples(slot)) {
            const earlierPoint = { x: original.x + dx, y: original.y + dy };
            if (name !== 'center' && originalUpper.some((other) => other.zIndex > original.zIndex
                && distance(earlierPoint, other) <= other.visibleRadius)) {
                continue;
            }
            const blocked = findBlocker({ x: slot.x + dx, y: slot.y + dy }, upper, arrows);
            if (blocked) {
                issues.push({ kind: 'blocked-point', slot: slot.index, point: name, ...blocked,
                    reachableAtBaseline: findBlocker(earlierPoint, originalUpper, arrows) === null });
            }
        }

        const target = { kind: 'ball', index: slot.index } as const;
        collectBoundsIssue(issues, target, 'hit', stage, diskBounds(slot, slot.hitRadius));
        if (slot.index === 0) {
            collectBoundsIssue(issues, target, 'focus', stage, diskBounds(slot, slot.hitRadius + focusSpace));
        }
    }

    arrows.forEach((arrow, index) => {
        const target = { kind: 'arrow', index } as const;
        collectBoundsIssue(issues, target, 'hit', stage, arrow);
        // 左右の輪郭はステージ外側のページ余白に描画されます。
        collectBoundsIssue(issues, target, 'focus', stage, {
            ...arrow, y: arrow.y - arrowFocusSpace, height: arrow.height + 2 * arrowFocusSpace,
        });
    });

    return issues;
}

function distance(first: Point, second: Point): number {
    return Math.hypot(first.x - second.x, first.y - second.y);
}

function findBlocker(point: Point, upper: readonly PositionedSlot[], arrows: readonly Arrow[]) {
    for (let index = 0; index < arrows.length; index += 1) {
        const { x, y, width, height } = arrows[index];
        const radius = Math.min(width, height) / 2;
        // 矢印の角丸の外側はクリックを遮らないため、外接矩形とは区別します。
        const dx = Math.max(0, Math.abs(point.x - x - width / 2) - (width / 2 - radius));
        const dy = Math.max(0, Math.abs(point.y - y - height / 2) - (height / 2 - radius));
        const residualPx = radius - Math.hypot(dx, dy);
        if (radius > 0 && residualPx >= 0) {
            return { blocker: { kind: 'arrow' as const, index }, residualPx };
        }
    }
    for (const other of upper) {
        const residualPx = other.hitRadius - distance(point, other);
        if (residualPx >= 0) {
            return { blocker: { kind: 'ball' as const, index: other.index }, residualPx };
        }
    }
    return null;
}

function diskBounds({ x, y }: Point, radius: number): Arrow {
    return { x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius };
}

function collectBoundsIssue(issues: LayoutIssue[], target: Blocker, area: 'hit' | 'focus', stage: CarouselLayoutInput['stage'], bounds: Arrow) {
    const residualPx = Math.max(-bounds.x, -bounds.y, bounds.x + bounds.width - stage.width, bounds.y + bounds.height - stage.height);
    if (residualPx > Number.EPSILON * Math.max(stage.width, stage.height)) {
        issues.push({ kind: 'outside-stage', target, area, residualPx });
    }
}

export function getCarouselSphereAppearance(relativeAngle: number) {
    const depth = Math.cos(relativeAngle);
    const nearFront = Math.max(0, (depth - 0.72) / 0.28);
    const emphasis = nearFront * nearFront * (3 - 2 * nearFront);

    return {
        depth,
        scale: 1 + 2.2 * emphasis,
        opacity: 0.65 + depth * 0.06 + emphasis * 0.29,
        zIndex: Math.round((depth + 1) * 500),
    };
}
