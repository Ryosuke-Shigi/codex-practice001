import type { CSSProperties } from 'react';

import LinkSelectionVisual from './LinkSelectionVisual';
import LinksLauncherArrow from './LinksLauncherArrow';
import type { LinksLauncherPresentationProps } from './types';
import useLinksLauncherCarouselRotation from './useLinksLauncherCarouselRotation';

function spherePosition(relativeAngle: number, onlySphere: boolean): CSSProperties {
    const depth = Math.cos(relativeAngle);
    // 選択点の近傍だけをなめらかに拡大し、正面では通常径の3.2倍にします。
    const nearFront = Math.max(0, (depth - 0.72) / 0.28);
    const emphasis = nearFront * nearFront * (3 - 2 * nearFront);

    return {
        '--links-launcher-orbit-x': Math.sin(relativeAngle),
        '--links-launcher-orbit-y': onlySphere ? 0 : depth,
        '--links-launcher-orbit-scale': 1 + 2.2 * emphasis,
        '--links-launcher-orbit-opacity': 0.65 + depth * 0.06 + emphasis * 0.29,
        zIndex: Math.round((depth + 1) * 500),
    } as CSSProperties;
}

export default function LinksLauncherCarouselView({
    links, selected, selectedIndex, previous, next, reducedMotion, isNavigating,
    selectionButton, selectPrevious, selectNext, selectByKey, openSelected, takeRotationDirection,
}: LinksLauncherPresentationProps) {
    const spacing = 2 * Math.PI / links.length;
    const onlySphere = links.length === 1;
    const orbitSpacing = links.length > 2 ? {
        '--links-launcher-orbit-front-step': Math.sin(spacing),
        '--links-launcher-orbit-side-chord': 2 * Math.sin(spacing / 2),
    } as CSSProperties : undefined;
    const { angle, settled } = useLinksLauncherCarouselRotation(
        selected.linkKey, selectedIndex * spacing, reducedMotion, takeRotationDirection,
    );

    return (
        <div
            className={`links-launcher-stage links-launcher-carousel${onlySphere ? ' links-launcher-carousel--single' : ''}`}
            style={orbitSpacing}
            role="group"
            aria-label="リンクの選択"
            data-rotation-state={settled ? 'settled' : 'moving'}
        >
            {previous && <LinksLauncherArrow direction={-1} disabled={isNavigating} onClick={selectPrevious} />}
            <div className="links-launcher-orbit">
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
                            aria-label={link.displayValues.title}
                            aria-current={isSelected ? true : undefined}
                            aria-disabled={isSelected ? !canOpen : isNavigating}
                            style={spherePosition(index * spacing - angle, onlySphere)}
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
