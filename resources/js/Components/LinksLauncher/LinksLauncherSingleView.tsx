import LinkSelectionVisual from './LinkSelectionVisual';
import LinksLauncherArrow from './LinksLauncherArrow';
import type { LinksLauncherPresentationProps } from './types';

export default function LinksLauncherSingleView({
    selected, previous, next, reducedMotion, isNavigating, selectionButton,
    selectPrevious, selectNext, openSelected,
}: LinksLauncherPresentationProps) {
    const { button, selectionDisplayType } = selected.displayValues;
    const frame = button?.shape ?? (button?.content ? 'sphere' : undefined);
    const modifier = frame ? 'custom' : selectionDisplayType;

    return (
        <div
            className={'links-launcher-stage'
                + (modifier === 'image' ? ' links-launcher-stage--image' : '')}
            role="group"
            aria-label="リンクの選択"
        >
            {previous && (
                <>
                    <div className="links-launcher-neighbor links-launcher-neighbor--previous" aria-hidden="true">
                        <LinkSelectionVisual display={previous.displayValues} reducedMotion={reducedMotion} preview />
                    </div>
                    <LinksLauncherArrow direction={-1} disabled={isNavigating} onClick={selectPrevious} />
                </>
            )}
            <button
                ref={selectionButton}
                className={'links-launcher-selection links-launcher-selection--' + modifier}
                data-frame={frame}
                type="button"
                aria-label={button?.label ?? selected.displayValues.title}
                aria-disabled={selected.destinationUrl === null || isNavigating}
                onClick={openSelected}
            >
                <LinkSelectionVisual display={selected.displayValues} reducedMotion={reducedMotion} />
            </button>
            {next && (
                <>
                    <div className="links-launcher-neighbor links-launcher-neighbor--next" aria-hidden="true">
                        <LinkSelectionVisual display={next.displayValues} reducedMotion={reducedMotion} preview />
                    </div>
                    <LinksLauncherArrow direction={1} disabled={isNavigating} onClick={selectNext} />
                </>
            )}
        </div>
    );
}
