import { ChevronLeft, ChevronRight } from 'lucide-react';

import type { LinksLauncherDirection } from './types';

export default function LinksLauncherArrow({ direction, disabled, onClick }: {
    readonly direction: LinksLauncherDirection;
    readonly disabled: boolean;
    readonly onClick: () => void;
}) {
    const previous = direction === -1;
    const Icon = previous ? ChevronLeft : ChevronRight;

    return (
        <button
            className={`links-launcher-arrow links-launcher-arrow--${previous ? 'previous' : 'next'}`}
            type="button"
            aria-label={previous ? '前のリンク' : '次のリンク'}
            disabled={disabled}
            onClick={onClick}
        >
            <Icon aria-hidden="true" size={24} />
        </button>
    );
}
