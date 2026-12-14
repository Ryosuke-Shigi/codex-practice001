import { Link as LinkIcon } from 'lucide-react';
import { DynamicIcon, iconNames, type IconName } from 'lucide-react/dynamic';
import type { CSSProperties } from 'react';

import type { LinkDisplayValues } from './types';

const supportedIconNames: ReadonlySet<string> = new Set(iconNames);

function isIconName(name: string): name is IconName {
    return supportedIconNames.has(name);
}

function SphereIcon({ display }: { display: LinkDisplayValues }) {
    if (display.iconImageSource !== null) {
        return <img className="links-launcher-sphere-icon" src={display.iconImageSource} alt="" />;
    }

    const name = display.lucideIconName
        ?.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .replace(/([a-z])(\d)/g, '$1-$2')
        .toLowerCase();

    if (!name || name === 'link' || !isIconName(name)) {
        return <LinkIcon aria-hidden="true" size="38%" strokeWidth={1.8} />;
    }

    return (
        <DynamicIcon
            key={name}
            name={name}
            aria-hidden="true"
            size="38%"
            strokeWidth={1.8}
            fallback={() => <LinkIcon aria-hidden="true" size="38%" strokeWidth={1.8} />}
        />
    );
}

export default function LinkSelectionVisual({
    display,
    reducedMotion,
    preview = false,
    glass = false,
}: {
    readonly display: LinkDisplayValues;
    readonly reducedMotion: boolean;
    readonly preview?: boolean;
    readonly glass?: boolean;
}) {
    const button = display.button;
    const poster = display.selectionImagePosterSource;
    const source = reducedMotion ? poster : (preview ? poster : null) ?? display.selectionImageSource;
    const style = {
        '--links-launcher-sphere': display.sphereColor ?? undefined,
        '--links-launcher-shadow': display.sphereShadowColor ?? undefined,
    } as CSSProperties;

    if (button && (button.shape || button.content)) {
        const image = !button.content && display.selectionDisplayType === 'image';
        const contentType = button.content ?? (image ? (source ? 'image' : 'text') : 'icon');

        return (
            <span className="links-launcher-button-face" data-shape={button.shape ?? 'sphere'} aria-hidden="true" style={style}>
                <span className={'links-launcher-button-body links-launcher-button-body--' + contentType}>
                    {contentType === 'image' && source && (
                        <img className="links-launcher-selection-image" src={source} alt="" />
                    )}
                    {(contentType === 'icon' || contentType === 'both') && <SphereIcon display={display} />}
                    {(contentType === 'text' || contentType === 'both') && (
                        <span className="links-launcher-button-label">{button.label}</span>
                    )}
                </span>
            </span>
        );
    }

    let content;
    let hasSelectionImage = false;
    if (display.selectionDisplayType === 'image') {
        hasSelectionImage = source !== null;

        content = source === null
            ? <span className="links-launcher-visual-label">{button?.label ?? display.title}</span>
            : <img className="links-launcher-selection-image" src={source} alt="" />;
        if (!glass) {
            return content;
        }
    } else {
        content = <SphereIcon display={display} />;
    }

    const glassClassName = hasSelectionImage
        ? 'links-launcher-glass links-launcher-glass--image'
        : 'links-launcher-glass';

    return (
        <span className={glass ? glassClassName : 'links-launcher-sphere'} aria-hidden="true" style={style}>
            {glass ? <span className="links-launcher-glass-content">{content}</span> : content}
        </span>
    );
}
