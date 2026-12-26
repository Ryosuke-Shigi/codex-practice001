import { ArrowUpRight, Check } from 'lucide-react';

import type { FixedPresentationProps } from '@/Components/LinksLauncher/types';

import '../../../css/lumilab/ordered-services.css';

export default function OrderedServices({ links, selected, selectionButton, openByKey, isNavigating }: FixedPresentationProps) {
    return (
        <ol className="guide-services-list" aria-label="サービスを選ぶ">
            {links.map(({ linkKey, displayValues, destinationUrl }) => {
                const current = linkKey === selected.linkKey;
                const detail = displayValues.title.indexOf('（');
                return (
                    <li key={linkKey}>
                        <button
                            type="button"
                            ref={current ? selectionButton : undefined}
                            aria-current={current || undefined}
                            aria-label={displayValues.title}
                            disabled={isNavigating || !destinationUrl}
                            onClick={() => openByKey(linkKey)}
                        >
                            <span className="guide-services-mark" aria-hidden="true" style={{ background: displayValues.sphereColor ?? undefined }}>
                                {current && <Check size={17} strokeWidth={3} />}
                            </span>
                            <span>
                                {detail > 0 ? (
                                    <>{displayValues.title.slice(0, detail)}<span className="guide-services-detail">{displayValues.title.slice(detail)}</span></>
                                ) : displayValues.title}
                            </span>
                            <ArrowUpRight aria-hidden="true" size={20} />
                        </button>
                    </li>
                );
            })}
        </ol>
    );
}
