import { describe, expect, it } from 'vitest';

import {
    createCarouselLayout,
    getCarouselSphereAppearance,
    pointOnCarouselLayout,
    type CarouselLayoutInput,
} from './linksLauncherCarouselLayout';

const turn = 2 * Math.PI;
const pixelTolerance = 0.000001;

function stageInput(
    count: number,
    width: number,
    height: number,
    ballDiameter: number,
    radiusY: number,
    centerY: number,
    arrowTop: number,
): CarouselLayoutInput {
    return {
        count,
        stage: { width, height },
        ellipse: { radiusX: width / 2 - Math.max(22, ballDiameter / 2) - 8, radiusY, centerY },
        ballDiameter,
        minHitSize: 44,
        focusSpace: 4,
        edgeSpace: 8,
        arrows: [
            { x: 0, y: arrowTop, width: 44, height: 44 },
            { x: width - 44, y: arrowTop, width: 44, height: 44 },
        ],
    };
}

function lowStage(count: number, height: number, ballDiameter: number, radiusY: number, centerY: number) {
    return stageInput(count, 544, height, ballDiameter, radiusY, centerY, height - 51);
}

const measuredStages = [
    { name: '8 links at 95.8125px high', input: lowStage(8, 95.8125, 18.75, 17.90625, 43.90625) },
    { name: '8 links at 79.8125px high', input: lowStage(8, 79.8125, 14.3125, 13.453125, 39.453125) },
    { name: '13 links at 79.8125px high', input: lowStage(13, 79.8125, 14.3125, 13.453125, 39.453125) },
    { name: '9 links at 78.8125px high', input: lowStage(9, 78.8125, 14, 13.203125, 39.203125) },
    { name: '15 links at 82.045px high', input: lowStage(15, 82.045, 15.0140625, 14.01125, 40.01125) },
];

const baselineReachableStages = [
    { name: '2 links in the narrow portrait header fixture', input: stageInput(2, 296, 322.8125, 44, 57.6, 161.40625, 197.00625), centers: 2 },
    { name: '8 links in the narrow portrait header fixture', input: stageInput(8, 296, 322.8125, 44, 57.6, 161.40625, 197.00625), centers: 8 },
    { name: '12 links in the 296px wide portrait stage', input: stageInput(12, 296, 364, 31.875, 57.6, 182, 217.6), centers: 12 },
    { name: '12 links in the 366px wide portrait stage', input: stageInput(12, 366, 595, 42.375, 70.2, 297.5, 345.7), centers: 12 },
    { name: '20 links in the landscape cycling fixture', input: stageInput(20, 544, 150, 18.75, 45, 71, 97), centers: 16 },
];

function getPlan(input: CarouselLayoutInput) {
    const plan = createCarouselLayout(input);
    if (plan === null) {
        throw new Error('A positive measured stage must produce a layout.');
    }
    return plan;
}

function settledSlots(input: CarouselLayoutInput) {
    const plan = getPlan(input);
    return Array.from({ length: input.count }, (_, index) => {
        const angle = turn * index / input.count;
        const offset = pointOnCarouselLayout(plan, angle);
        const { scale, zIndex } = getCarouselSphereAppearance(angle);
        const visualRadius = input.ballDiameter * scale / 2;
        return {
            index,
            x: input.stage.width / 2 + offset.x,
            y: plan.centerY + offset.y,
            baselineX: input.stage.width / 2 + input.ellipse.radiusX * Math.sin(angle),
            baselineY: input.ellipse.centerY + input.ellipse.radiusY * Math.cos(angle),
            visualRadius,
            hitRadius: Math.max(input.minHitSize / 2, visualRadius),
            zIndex,
        };
    });
}

function selectionReachability(input: CarouselLayoutInput, baselineReachableOnly: boolean) {
    const slots = settledSlots(input);
    const blocked: string[] = [];
    const checkedCenters: number[] = [];
    const arrowAt = (x: number, y: number) => input.arrows.findIndex((rect) => x >= rect.x
        && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height);

    for (const slot of slots) {
        const offset = slot.visualRadius / 2;
        // Depth ties follow DOM order, which changes relative to the selected slot.
        const possibleUpperSlots = slots.filter((other) => other.index !== slot.index && other.zIndex >= slot.zIndex);
        const samples = [
            { name: 'center', dx: 0, dy: 0 },
            { name: 'left', dx: -offset, dy: 0 },
            { name: 'right', dx: offset, dy: 0 },
            { name: 'above', dx: 0, dy: -offset },
            { name: 'below', dx: 0, dy: offset },
        ];

        for (const sample of samples) {
            const baselineX = slot.baselineX + sample.dx;
            const baselineY = slot.baselineY + sample.dy;
            const baselineDistance = (other: typeof slot) => Math.hypot(baselineX - other.baselineX, baselineY - other.baselineY);
            const isCenter = sample.name === 'center';
            if (baselineReachableOnly) {
                if (arrowAt(baselineX, baselineY) >= 0 || possibleUpperSlots.some((other) => baselineDistance(other) <= other.hitRadius)) {
                    continue;
                }
            } else if (!isCenter
                && possibleUpperSlots.some((other) => other.zIndex > slot.zIndex && baselineDistance(other) <= other.visualRadius)) {
                continue;
            }
            if (isCenter) {
                checkedCenters.push(slot.index + 1);
            }

            const x = slot.x + sample.dx;
            const y = slot.y + sample.dy;
            const coveringSlot = possibleUpperSlots.find((other) => Math.hypot(x - other.x, y - other.y) <= other.hitRadius);
            if (coveringSlot !== undefined) {
                blocked.push(`slot ${slot.index + 1} ${sample.name} covered by slot ${coveringSlot.index + 1}`);
            }
            const arrow = arrowAt(x, y);
            if (arrow >= 0) {
                blocked.push(`slot ${slot.index + 1} ${sample.name} covered by arrow ${arrow + 1}`);
            }
        }
    }
    return { blocked, checkedCenters };
}

describe('Links Launcher carousel layout', () => {
    it.each(measuredStages)('keeps the settled selection points directly reachable with $name', ({ input }) => {
        expect(selectionReachability(input, false).blocked).toEqual([]);
    });

    it.each(baselineReachableStages)('retains the selection points reachable on the original ellipse with $name', ({ input, centers }) => {
        const { blocked, checkedCenters } = selectionReachability(input, true);
        expect(checkedCenters).toHaveLength(centers);
        expect(blocked).toEqual([]);
    });

    it('reports the full arrow focus outline overflow when the stage is 55px high', () => {
        const plan = getPlan(lowStage(8, 55, 6.5625, 7.25, 33.25));
        const arrowFocusIssues = plan.issues.filter((issue) => issue.kind === 'outside-stage'
            && issue.target.kind === 'arrow' && issue.area === 'focus');
        expect(arrowFocusIssues).toEqual([
            { kind: 'outside-stage', target: { kind: 'arrow', index: 0 }, area: 'focus', residualPx: 3 },
            { kind: 'outside-stage', target: { kind: 'arrow', index: 1 }, area: 'focus', residualPx: 3 },
        ]);
    });

    it.each(measuredStages)('fits the settled balls, hit targets, and front focus in the stage with $name', ({ input }) => {
        const slots = settledSlots(input);
        expect(slots[0].visualRadius * 2).toBeCloseTo(input.ballDiameter * 3.2, 8);

        for (const slot of slots) {
            expect(Number.isFinite(slot.x) && Number.isFinite(slot.y)).toBe(true);
            expect(slot.hitRadius * 2).toBeGreaterThanOrEqual(input.minHitSize);
            const radius = slot.hitRadius + (slot.index === 0 ? input.focusSpace : 0);
            expect(slot.x - radius).toBeGreaterThanOrEqual(-pixelTolerance);
            expect(slot.x + radius).toBeLessThanOrEqual(input.stage.width + pixelTolerance);
            expect(slot.y - radius).toBeGreaterThanOrEqual(-pixelTolerance);
            expect(slot.y + radius).toBeLessThanOrEqual(input.stage.height + pixelTolerance);
        }
    });

    it.each(measuredStages)('preserves traversal order on a continuous, periodic ellipse with $name', ({ input }) => {
        const plan = getPlan(input);
        const duplicatePlan = getPlan(input);
        expect(plan.radiusX).toBeGreaterThan(0);
        expect(plan.radiusY).toBeGreaterThan(0);
        let previousAngle = -1;

        for (let index = 0; index < 128; index += 1) {
            const angle = turn * index / 128;
            const point = pointOnCarouselLayout(plan, angle);
            const unitX = point.x / plan.radiusX;
            const unitY = point.y / plan.radiusY;
            expect(Math.hypot(unitX, unitY)).toBeCloseTo(1, 8);
            const projected = index === 0 ? 0 : (Math.atan2(unitX, unitY) + turn) % turn;
            expect(projected).toBeGreaterThan(previousAngle);
            previousAngle = projected;
            expect(pointOnCarouselLayout(duplicatePlan, angle)).toEqual(point);
            const wrapped = pointOnCarouselLayout(plan, angle - turn);
            expect(wrapped.x).toBeCloseTo(point.x, 7);
            expect(wrapped.y).toBeCloseTo(point.y, 7);
        }
        expect(pointOnCarouselLayout(plan, 0).x).toBeCloseTo(0, 8);
        expect(pointOnCarouselLayout(plan, 0).y).toBeCloseTo(plan.radiusY, 8);

        const boundaries = Array.from({ length: input.count }, (_, index) => turn * index / input.count);
        boundaries.push(Math.PI / 2, Math.PI, 3 * Math.PI / 2);
        const angleStep = 0.000001;
        for (const angle of boundaries) {
            const before = pointOnCarouselLayout(plan, angle - angleStep);
            const at = pointOnCarouselLayout(plan, angle);
            const after = pointOnCarouselLayout(plan, angle + angleStep);
            const slopeGap = Math.hypot(after.x + before.x - 2 * at.x, after.y + before.y - 2 * at.y) / angleStep;
            expect(slopeGap).toBeLessThan(0.1);
        }
    });

    it('keeps positions close after a fractional stage resize', () => {
        const { input } = measuredStages[2];
        const plan = getPlan(input);
        const resized = getPlan({
            ...input,
            stage: { ...input.stage, width: input.stage.width + 0.25 },
            ellipse: { ...input.ellipse, radiusX: input.ellipse.radiusX + 0.125 },
            arrows: input.arrows.map((arrow, index) => index === 0 ? arrow : { ...arrow, x: arrow.x + 0.25 }),
        });
        for (let index = 0; index < 128; index += 1) {
            const angle = turn * index / 128;
            const before = pointOnCarouselLayout(plan, angle);
            const after = pointOnCarouselLayout(resized, angle);
            expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(2);
        }
    });

    it('keeps the eight settled slots close across the observed one-pixel portrait resize', () => {
        const before = getPlan(stageInput(8, 296, 154.8125, 37.7539, 32.2031, 58.2031, 84.203125));
        const after = getPlan(stageInput(8, 296, 155.8125, 38.0664, 32.4531, 58.4531, 84.453125));
        const shifts = Array.from({ length: 8 }, (_, index) => {
            const angle = turn * index / 8;
            const previous = pointOnCarouselLayout(before, angle);
            const next = pointOnCarouselLayout(after, angle);
            return Math.hypot(next.x - previous.x, after.centerY + next.y - before.centerY - previous.y);
        });

        expect(Math.max(...shifts), `Horizontal radius changed from ${before.radiusX}px to ${after.radiusX}px`)
            .toBeLessThanOrEqual(2);
    });

    it('returns no layout for an empty list or an invalid measurement', () => {
        const { input } = measuredStages[0];
        expect(createCarouselLayout({ ...input, count: 0 })).toBeNull();
        expect(createCarouselLayout({ ...input, stage: { width: 0, height: 96 } })).toBeNull();
        expect(createCarouselLayout({ ...input, stage: { width: 544, height: 0 } })).toBeNull();
        expect(createCarouselLayout({ ...input, stage: { width: 544, height: Number.NaN } })).toBeNull();
    });

    it('keeps one ball centered at every angle', () => {
        const { input } = measuredStages[0];
        const plan = getPlan({ ...input, count: 1, arrows: [] });
        expect(plan.centerY).toBe(input.stage.height / 2);
        for (const angle of [-turn, 0, Math.PI / 2, Math.PI, turn]) {
            expect(pointOnCarouselLayout(plan, angle)).toEqual({ x: 0, y: 0 });
        }
    });

    it.each([
        { name: 'front', angle: 0, scale: 3.2, opacity: 1, zIndex: 1000 },
        { name: 'partway', angle: Math.acos(0.86), scale: 2.1, opacity: 0.8466, zIndex: 930 },
        { name: 'side', angle: Math.PI / 2, scale: 1, opacity: 0.65, zIndex: 500 },
        { name: 'back', angle: Math.PI, scale: 1, opacity: 0.59, zIndex: 0 },
    ])('keeps the legacy scale, opacity, and depth order at the $name', ({ angle, scale, opacity, zIndex }) => {
        const appearance = getCarouselSphereAppearance(angle);
        expect(appearance.scale).toBeCloseTo(scale, 8);
        expect(appearance.opacity).toBeCloseTo(opacity, 8);
        expect(appearance.zIndex).toBe(zIndex);
    });
});
