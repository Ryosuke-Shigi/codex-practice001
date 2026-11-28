import { useLayoutEffect, useRef, useState } from 'react';

import type { LinksLauncherDirection } from './types';

const turn = 2 * Math.PI;
const rotationDuration = 360;
const angleTolerance = 0.0001;

function positiveAngle(angle: number): number {
    return ((angle % turn) + turn) % turn;
}

function rotationDistance(from: number, to: number, direction: LinksLauncherDirection | null): number {
    const forward = positiveAngle(to - from);
    if (forward < angleTolerance || turn - forward < angleTolerance) {
        return 0;
    }

    // 左右ボタンは操作方向を保ち、直接選択は現在角から近い側へ回します。同距離は前方向です。
    if (direction === 1 || (direction === null && forward <= Math.PI + angleTolerance)) {
        return forward;
    }

    return forward - turn;
}

export default function useLinksLauncherCarouselRotation(
    selectedKey: string,
    targetAngle: number,
    reducedMotion: boolean,
    takeDirection: (fromKey: string, toKey: string) => LinksLauncherDirection | null,
) {
    const [angle, setAngle] = useState(targetAngle);
    const displayedAngle = useRef(targetAngle);
    const previousKey = useRef(selectedKey);
    const visibleAngle = reducedMotion ? targetAngle : angle;

    useLayoutEffect(() => {
        displayedAngle.current = visibleAngle;
    }, [visibleAngle]);

    useLayoutEffect(() => {
        const direction = previousKey.current === selectedKey ? null : takeDirection(previousKey.current, selectedKey);
        previousKey.current = selectedKey;
        const from = displayedAngle.current;
        const distance = rotationDistance(from, targetAngle, direction);
        if (reducedMotion || distance === 0) {
            setAngle(targetAngle);
            return;
        }

        let firstFrame: number | undefined;
        let frame: number;
        function update(time: number) {
            firstFrame ??= time;
            const progress = Math.min(1, (time - firstFrame) / rotationDuration);
            const eased = progress * progress * (3 - 2 * progress);
            setAngle(from + distance * eased);

            if (progress < 1) {
                frame = requestAnimationFrame(update);
            }
        }

        frame = requestAnimationFrame(update);
        return () => cancelAnimationFrame(frame);
    }, [reducedMotion, selectedKey, takeDirection, targetAngle]);

    return { angle: visibleAngle, settled: rotationDistance(visibleAngle, targetAngle, null) === 0 };
}
