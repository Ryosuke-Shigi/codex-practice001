import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

import LinkSelectionVisual from './LinkSelectionVisual';
import LinksLauncherArrow from './LinksLauncherArrow';
import {
    createCarouselLayout, getCarouselSphereAppearance, pointOnCarouselLayout,
    type CarouselLayoutInput, type CarouselLayoutPlan,
} from './linksLauncherCarouselLayout';
import type { LinksLauncherPresentationProps } from './types';
import useLinksLauncherCarouselRotation from './useLinksLauncherCarouselRotation';

function spherePosition(relativeAngle: number, onlySphere: boolean, layout: CarouselLayoutPlan | null): CSSProperties {
    const { depth, scale, opacity, zIndex } = getCarouselSphereAppearance(relativeAngle);
    const position = layout ? pointOnCarouselLayout(layout, relativeAngle) : null;

    return {
        '--links-launcher-orbit-x': Math.sin(relativeAngle),
        '--links-launcher-orbit-y': onlySphere ? 0 : depth,
        '--links-launcher-orbit-scale': scale,
        '--links-launcher-orbit-opacity': opacity,
        '--links-launcher-orbit-offset-x': position ? `${position.x}px` : undefined,
        '--links-launcher-orbit-offset-y': position ? `${position.y}px` : undefined,
        zIndex,
    } as CSSProperties;
}

function measureLayout(stage: HTMLDivElement, probe: HTMLSpanElement, count: number): CarouselLayoutInput | null {
    const bounds = stage.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
        return null;
    }

    const style = window.getComputedStyle(probe);
    const radiusX = Number.parseFloat(style.width);
    const radiusY = Number.parseFloat(style.height);
    const centerY = Number.parseFloat(style.top);
    const focusSpace = Number.parseFloat(style.paddingTop);
    const edgeSpace = Number.parseFloat(style.paddingRight);
    const minHitSize = Number.parseFloat(style.paddingBottom);
    const ballDiameter = Number.parseFloat(style.paddingLeft);
    if (![radiusX, radiusY, centerY, focusSpace, edgeSpace, minHitSize, ballDiameter].every(Number.isFinite)) {
        return null;
    }

    const arrows = Array.from(stage.querySelectorAll('.links-launcher-arrow'), (arrow) => {
        const rect = arrow.getBoundingClientRect();
        return { x: rect.left - bounds.left, y: rect.top - bounds.top, width: rect.width, height: rect.height };
    });
    return { count, stage: { width: bounds.width, height: bounds.height }, ellipse: { radiusX, radiusY, centerY },
        ballDiameter, minHitSize, focusSpace, edgeSpace, arrows };
}

export default function LinksLauncherCarouselView({
    links, selected, selectedIndex, previous, next, reducedMotion, isNavigating,
    selectionButton, selectPrevious, selectNext, selectByKey, openSelected, takeRotationDirection,
}: LinksLauncherPresentationProps) {
    const count = links.length;
    const spacing = 2 * Math.PI / count;
    const onlySphere = count === 1;
    const hasPrevious = previous !== null;
    const hasNext = next !== null;
    const stageRef = useRef<HTMLDivElement>(null);
    const measurementRef = useRef<HTMLSpanElement>(null);
    const [measured, setMeasured] = useState<{ count: number; layout: CarouselLayoutPlan } | null>(null);
    const layout = measured?.count === count ? measured.layout : null;
    const orbitStyle = {
        '--links-launcher-orbit-front-step': count > 2 ? Math.sin(spacing) : undefined,
        '--links-launcher-orbit-side-chord': count > 2 ? 2 * Math.sin(spacing / 2) : undefined,
        '--links-launcher-orbit-layout-radius-x': layout ? `${layout.radiusX}px` : undefined,
    } as CSSProperties;
    const { angle, settled } = useLinksLauncherCarouselRotation(
        selected.linkKey, selectedIndex * spacing, reducedMotion, takeRotationDirection,
    );

    useLayoutEffect(() => {
        const stage = stageRef.current;
        const probe = measurementRef.current;
        if (!stage || !probe) {
            return;
        }

        let active = true;
        let previousMeasurement: string | undefined;
        const measure = () => {
            if (!active) {
                return;
            }

            const input = measureLayout(stage, probe, count);
            const measurement = JSON.stringify(input);
            if (measurement === previousMeasurement) {
                return;
            }

            previousMeasurement = measurement;
            const nextLayout = input && createCarouselLayout(input);
            setMeasured(nextLayout ? { count, layout: nextLayout } : null);
        };

        measure();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => {
                active = false;
                window.removeEventListener('resize', measure);
            };
        }

        const observer = new ResizeObserver(measure);
        observer.observe(stage);
        observer.observe(probe, { box: 'border-box' });
        return () => {
            active = false;
            observer.disconnect();
        };
    }, [count, hasPrevious, hasNext]);

    return (
        <div
            className={`links-launcher-stage links-launcher-carousel${onlySphere ? ' links-launcher-carousel--single' : ''}`}
            ref={stageRef}
            style={orbitStyle}
            role="group"
            aria-label="リンクの選択"
            data-rotation-state={settled ? 'settled' : 'moving'}
        >
            {previous && <LinksLauncherArrow direction={-1} disabled={isNavigating} onClick={selectPrevious} />}
            <div className="links-launcher-orbit">
                {!onlySphere && (
                    <span className="links-launcher-orbit-measurement" aria-hidden="true">
                        <span ref={measurementRef} className="links-launcher-orbit-measurement-values" />
                    </span>
                )}
                {previous && <span className="links-launcher-orbit-track" aria-hidden="true" />}
                {links.map((link, index) => {
                    const isSelected = link.linkKey === selected.linkKey;
                    const canOpen = settled && link.destinationUrl !== null && !isNavigating;

                    return (
                        <button
                            key={link.linkKey}
                            ref={isSelected ? selectionButton : undefined}
                            type="button"
                            className={isSelected
                                ? 'links-launcher-orbit-button links-launcher-selection'
                                : 'links-launcher-orbit-button'}
                            tabIndex={isSelected ? 0 : -1}
                            data-frame={link.displayValues.button?.shape}
                            aria-label={link.displayValues.button?.label ?? link.displayValues.title}
                            aria-current={isSelected ? true : undefined}
                            aria-disabled={isSelected ? !canOpen : isNavigating}
                            style={spherePosition(index * spacing - angle, onlySphere, layout)}
                            onClick={() => {
                                if (!isSelected) {
                                    selectByKey(link.linkKey);
                                } else if (canOpen) {
                                    openSelected();
                                }
                            }}
                        >
                            <LinkSelectionVisual
                                display={link.displayValues}
                                reducedMotion={reducedMotion}
                                preview={!isSelected}
                                glass
                            />
                        </button>
                    );
                })}
            </div>
            {next && <LinksLauncherArrow direction={1} disabled={isNavigating} onClick={selectNext} />}
        </div>
    );
}
