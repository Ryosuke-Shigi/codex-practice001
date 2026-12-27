import { ChevronRight } from 'lucide-react';
import type { CSSProperties } from 'react';

import type { FixedPresentationProps } from '@/Components/LinksLauncher/types';

import '../../../css/lumilab/ordered-services.css';

/**
 * Config 順で描画し、決定は共通の openByKey に渡す。
 * 復帰時に元の項目へフォーカスを戻せるよう、選択中のボタンだけを共通の参照に接続する。
 */
export default function OrderedServices({ links, selected, selectionButton, openByKey, isNavigating }: FixedPresentationProps) {
    return (
        <ol className="guide-services-list" aria-label="サービスを選ぶ">
            {links.map(({ linkKey, displayValues, destinationUrl }) => {
                const current = linkKey === selected.linkKey;
                const detail = displayValues.title.indexOf('（');
                return (
                    <li key={linkKey} style={{ '--topic': displayValues.sphereColor } as CSSProperties}>
                        <button
                            type="button"
                            ref={current ? selectionButton : undefined}
                            aria-current={current || undefined}
                            aria-label={displayValues.title}
                            disabled={isNavigating || !destinationUrl}
                            onClick={() => openByKey(linkKey)}
                        >
                            <span className="guide-services-mark" aria-hidden="true" />
                            <span>
                                {detail > 0 ? (
                                    <><span className="guide-services-name">{displayValues.title.slice(0, detail)}</span><span className="guide-services-detail">{displayValues.title.slice(detail)}</span></>
                                ) : displayValues.title}
                            </span>
                            <ChevronRight aria-hidden="true" size={20} />
                        </button>
                    </li>
                );
            })}
        </ol>
    );
}
